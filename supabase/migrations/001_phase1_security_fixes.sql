-- ============================================================
-- 迁移 001：Phase 1 安全修复
-- 目的：
--   1. 为 profiles 表补充 pin_code 列（与线上库对齐，幂等操作）
--   2. 修复 complete_task 刷分漏洞：旧版直接信任客户端传入的
--      p_points 参数，攻击者可任意伪造加分；新版改为服务端从
--      tasks 表读取 points，客户端无法干预分值
--   3. 修复"今天"日界线问题：旧版使用 CURRENT_DATE（UTC），
--      导致中国用户的日界线变成早上 8 点；新版改为按客户端
--      传入的时区（p_timezone）计算"今天"
-- 注意：CREATE OR REPLACE 不能修改函数的参数列表，
--       必须先 DROP 旧签名 complete_task(UUID, UUID, INTEGER)
--       再创建新签名 complete_task(UUID, UUID, TEXT)
-- ============================================================

-- 1. profiles 表补充 pin_code 列（线上库已存在该列，此处保持幂等）
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pin_code TEXT;

-- 2. 删除旧版 complete_task（参数列表变更，无法直接 CREATE OR REPLACE）
DROP FUNCTION IF EXISTS complete_task(UUID, UUID, INTEGER);

-- 3. 创建新版 complete_task
--    - 分值由服务端从 tasks 表读取，杜绝客户端刷分
--    - "今天"按客户端时区计算，解决 UTC 日界线问题
--    - 显式防重复打卡校验 + UNIQUE 约束双保险
CREATE OR REPLACE FUNCTION complete_task(
  p_task_id UUID,
  p_child_id UUID,
  p_timezone TEXT DEFAULT 'UTC'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER -- 绕过 RLS，由函数内部做鉴权
SET search_path = public -- 防止 search_path 劫持（SECURITY DEFINER 最佳实践）
AS $$
DECLARE
  v_today DATE;
  v_task RECORD;
  v_child RECORD;
BEGIN
  -- 按客户端时区计算"今天"（解决 UTC 导致中国用户日界线变成早上 8 点的问题）
  v_today := timezone(p_timezone, now())::date;

  -- 校验任务：存在、启用中、且属于该孩子
  SELECT id, points INTO v_task
  FROM tasks
  WHERE id = p_task_id AND child_id = p_child_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION '任务不存在';
  END IF;

  -- 校验孩子归属：当前用户必须是该孩子的家长
  SELECT id INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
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

-- 4. 权限收敛：SECURITY DEFINER 函数仅允许登录用户执行
REVOKE EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) TO authenticated;
