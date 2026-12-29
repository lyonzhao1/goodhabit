-- ============================================================
-- 迁移 008：打卡日界线改由服务端权威时区决定
--
-- 背景（安全审查发现）：complete_task 的「今天」原来由客户端传入的
--       p_timezone 计算，而唯一约束按 (task, child, completed_at) 去重。
--       改设备时区（或直接用不同 p_timezone 调 RPC）就能在同一真实日
--       内重复打卡刷分，「防刷分」设计存在漏洞。
--
-- 本迁移：
--   1. children 增加 timezone 列（建孩子时由客户端写入一次，默认 Asia/Shanghai）；
--   2. complete_task / child_dashboard 的「今天」一律读孩子档案里的时区，
--       不再信任请求参数（p_timezone 保留签名兼容旧客户端，但不再参与计算）。
--
-- 幂等：可重复执行。
-- ============================================================

ALTER TABLE children
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Shanghai';

-- -----------------------------------------------
-- complete_task：日界线改用孩子档案时区
-- -----------------------------------------------
CREATE OR REPLACE FUNCTION complete_task(
  p_task_id UUID,
  p_child_id UUID,
  p_timezone TEXT DEFAULT 'UTC' -- 历史参数，保留签名兼容；不再参与计算
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE;
  v_task RECORD;
  v_child RECORD;
BEGIN
  -- 校验孩子归属：当前用户必须是该孩子的家长（鉴权写进 WHERE）
  SELECT id, timezone INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
  END IF;

  -- 「今天」按孩子档案的固定时区计算：客户端改时区无法重复打卡
  v_today := timezone(v_child.timezone, now())::date;

  -- 校验任务：存在、启用中、且属于该孩子
  SELECT id, points INTO v_task
  FROM tasks
  WHERE id = p_task_id AND child_id = p_child_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION '任务不存在';
  END IF;

  -- 防重复打卡：同一任务同一孩子同一天只能完成一次
  IF EXISTS (
    SELECT 1 FROM task_completions
    WHERE task_id = p_task_id AND child_id = p_child_id AND completed_at = v_today
  ) THEN
    RAISE EXCEPTION '今天已经打过卡啦';
  END IF;

  -- 插入完成记录（分值必须用任务表里的 v_task.points，绝不信任客户端传参）
  INSERT INTO task_completions (task_id, child_id, points, completed_at)
  VALUES (p_task_id, p_child_id, v_task.points, v_today);

  -- 原子更新积分
  UPDATE children
  SET
    current_points = current_points + v_task.points,
    total_points = total_points + v_task.points,
    updated_at = NOW()
  WHERE id = p_child_id;

  RETURN json_build_object('success', true, 'points', v_task.points, 'date', v_today);
END;
$$;

REVOKE EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) TO authenticated;

-- -----------------------------------------------
-- child_dashboard：今日完成列表与 complete_task 用同一日界线
-- -----------------------------------------------
CREATE OR REPLACE FUNCTION child_dashboard(
  p_child_id UUID,
  p_timezone TEXT DEFAULT 'UTC', -- 历史参数，保留签名兼容；不再参与计算
  p_include_shop BOOLEAN DEFAULT false
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_child RECORD;
  v_today DATE;
  v_result JSON;
BEGIN
  SELECT * INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
  END IF;

  v_today := timezone(v_child.timezone, now())::date;

  SELECT json_build_object(
    'child', row_to_json(v_child),
    'tasks', COALESCE(
      (SELECT json_agg(t ORDER BY t.sort_order)
       FROM tasks t
       WHERE t.child_id = p_child_id AND t.is_active = true),
      '[]'::json
    ),
    'completed_today', COALESCE(
      (SELECT json_agg(tc.task_id)
       FROM task_completions tc
       WHERE tc.child_id = p_child_id AND tc.completed_at = v_today),
      '[]'::json
    )
  ) INTO v_result;

  IF p_include_shop THEN
    v_result := v_result || json_build_object(
      'rewards', COALESCE(
        (SELECT json_agg(r ORDER BY r.points_cost)
         FROM rewards r
         WHERE r.parent_id = auth.uid() AND r.is_active = true),
        '[]'::json
      ),
      'redemptions', COALESCE(
        (SELECT json_agg(x ORDER BY x.redeemed_at DESC)
         FROM (
           SELECT * FROM reward_redemptions
           WHERE child_id = p_child_id
           ORDER BY redeemed_at DESC
           LIMIT 30
         ) x),
        '[]'::json
      )
    );
  END IF;

  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION child_dashboard(UUID, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION child_dashboard(UUID, TEXT, BOOLEAN) TO authenticated;