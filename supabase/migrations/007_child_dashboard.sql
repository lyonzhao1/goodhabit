-- ============================================================
-- 迁移 007：儿童端「一次请求取齐全部数据」
--
-- 背景：实测单次 REST 请求往返约 0.8~1.5 秒（服务器在海外）。
--       儿童首页原来要发 3 个请求（任务 / 今日完成 / 孩子积分），
--       星愿池也要 3 个（礼物 / 兑换历史 / 孩子积分）。虽然并行，
--       但每个请求各占一条连接，冷启动时 TLS 握手开销叠加，
--       页面必须干等最慢的那个返回才有内容。
--
-- 本迁移：新增 child_dashboard RPC，把上述数据在一个事务快照里
--       一次返回（首页 3→1，星愿池 3→1）。配合客户端本地缓存
--       「先展示缓存、后台校验」，进页面从「干等 1 秒+」变为「秒开」。
--
-- 安全：与 001~006 同一套规矩——
--   * 鉴权条件写进 WHERE（不用 IF x != auth.uid()，防 NULL 绕过）；
--   * SECURITY DEFINER + SET search_path = public；
--   * REVOKE FROM PUBLIC 再 GRANT TO authenticated。
--
-- 幂等：可重复执行。
-- ============================================================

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
  v_result JSON;
BEGIN
  -- 归属校验写进 WHERE：未登录时 auth.uid() 为 NULL，条件不成立，直接拒绝
  SELECT * INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
  END IF;

  -- 「今天」按客户端时区计算，与 complete_task 的日界线保持一致
  v_today := timezone(p_timezone, now())::date;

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

  -- 星愿池数据按需附带（首页不需要，少查两张表）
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