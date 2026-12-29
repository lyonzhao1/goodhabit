-- ============================================================
-- 迁移 010：连续打卡火焰 + 满 7 天加成 + 家长每周小结
--
-- 背景（体验审查发现）：动机链没有「明天」——今天全完成只有一句静态夸奖，
--       第二天一切归零，坚持与不坚持毫无区别；家长也看不到「这周坚持得怎样」。
--
-- 本迁移：
--   1. complete_task 返回 streak（连续打卡天数），并在 streak 恰为 7 的倍数时
--      发放 +20 加成（记入 point_adjustments，理由「连续7天加成」）；
--   2. child_dashboard 返回 streak + 本周小结（本周完成天数 / 本周得星 / 本周兑换次数）。
--
-- 连续定义：以「孩子档案时区」的今天为终点，向前逐天有>=1条完成记录则累加；
--           今天还没打卡时从昨天起算（火焰不因「今天还没打」而熄灭）。
-- 幂等：可重复执行。
-- ============================================================

-- 复用的连续天数计算（以 v_today 为终点）
CREATE OR REPLACE FUNCTION _calc_streak(p_child_id UUID, v_today DATE)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_streak INTEGER := 0;
  v_day DATE := v_today;
BEGIN
  -- 今天没打卡则从昨天起算，火焰不熄灭
  IF NOT EXISTS (
    SELECT 1 FROM task_completions WHERE child_id = p_child_id AND completed_at = v_day
  ) THEN
    v_day := v_day - 1;
  END IF;
  LOOP
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM task_completions WHERE child_id = p_child_id AND completed_at = v_day
    );
    v_streak := v_streak + 1;
    v_day := v_day - 1;
  END LOOP;
  RETURN v_streak;
END;
$$;

REVOKE EXECUTE ON FUNCTION _calc_streak(UUID, DATE) FROM PUBLIC;

-- -----------------------------------------------
-- complete_task：返回 streak + 满 7 天加成
-- -----------------------------------------------
CREATE OR REPLACE FUNCTION complete_task(
  p_task_id UUID,
  p_child_id UUID,
  p_timezone TEXT DEFAULT 'UTC' -- 历史参数，保留签名兼容；不再参与计算（迁移 008）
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
  v_streak INTEGER;
  v_bonus INTEGER := 0;
BEGIN
  SELECT id, timezone, parent_id INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
  END IF;

  v_today := timezone(v_child.timezone, now())::date;

  SELECT id, points INTO v_task
  FROM tasks
  WHERE id = p_task_id AND child_id = p_child_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION '任务不存在';
  END IF;

  IF EXISTS (
    SELECT 1 FROM task_completions
    WHERE task_id = p_task_id AND child_id = p_child_id AND completed_at = v_today
  ) THEN
    RAISE EXCEPTION '今天已经打过卡啦';
  END IF;

  INSERT INTO task_completions (task_id, child_id, points, completed_at)
  VALUES (p_task_id, p_child_id, v_task.points, v_today);

  UPDATE children
  SET current_points = current_points + v_task.points,
      total_points = total_points + v_task.points,
      updated_at = NOW()
  WHERE id = p_child_id;

  -- 连续打卡火焰；满 7 的倍数发 +20 加成（坚持有回报）
  v_streak := _calc_streak(p_child_id, v_today);
  IF v_streak > 0 AND v_streak % 7 = 0 THEN
    v_bonus := 20;
    UPDATE children
    SET current_points = current_points + v_bonus,
        total_points = total_points + v_bonus,
        updated_at = NOW()
    WHERE id = p_child_id;
    INSERT INTO point_adjustments (child_id, parent_id, points, reason)
    VALUES (p_child_id, v_child.parent_id, v_bonus, '连续7天加成');
  END IF;

  RETURN json_build_object(
    'success', true, 'points', v_task.points, 'date', v_today,
    'streak', v_streak, 'bonus', v_bonus
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) TO authenticated;

-- -----------------------------------------------
-- child_dashboard：附带 streak + 本周小结
-- -----------------------------------------------
CREATE OR REPLACE FUNCTION child_dashboard(
  p_child_id UUID,
  p_timezone TEXT DEFAULT 'UTC',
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
  v_week_start DATE;
  v_result JSON;
BEGIN
  SELECT * INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
  END IF;

  v_today := timezone(v_child.timezone, now())::date;
  v_week_start := date_trunc('week', v_today)::date; -- 周一为一周起点

  SELECT json_build_object(
    'child', row_to_json(v_child),
    'tasks', COALESCE(
      (SELECT json_agg(t ORDER BY t.sort_order)
       FROM tasks t WHERE t.child_id = p_child_id AND t.is_active = true),
      '[]'::json
    ),
    'completed_today', COALESCE(
      (SELECT json_agg(tc.task_id) FROM task_completions tc
       WHERE tc.child_id = p_child_id AND tc.completed_at = v_today),
      '[]'::json
    ),
    'streak', _calc_streak(p_child_id, v_today),
    'week', json_build_object(
      'days', (SELECT COUNT(DISTINCT completed_at) FROM task_completions
               WHERE child_id = p_child_id AND completed_at >= v_week_start AND completed_at <= v_today),
      'stars', (SELECT COALESCE(SUM(points), 0) FROM task_completions
                WHERE child_id = p_child_id AND completed_at >= v_week_start AND completed_at <= v_today),
      'redemptions', (SELECT COUNT(*) FROM reward_redemptions
                      WHERE child_id = p_child_id AND status = 'confirmed'
                        AND redeemed_at >= v_week_start::timestamptz)
    )
  ) INTO v_result;

  IF p_include_shop THEN
    v_result := v_result || json_build_object(
      'rewards', COALESCE(
        (SELECT json_agg(r ORDER BY r.points_cost) FROM rewards r
         WHERE r.parent_id = auth.uid() AND r.is_active = true),
        '[]'::json
      ),
      'redemptions', COALESCE(
        (SELECT json_agg(x ORDER BY x.redeemed_at DESC) FROM (
           SELECT * FROM reward_redemptions WHERE child_id = p_child_id
           ORDER BY redeemed_at DESC LIMIT 30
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