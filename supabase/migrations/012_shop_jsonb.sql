-- 修复星愿池合并数据时报错 42883，保留原有权限和返回类型。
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
    v_result := v_result::jsonb || jsonb_build_object(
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
REVOKE EXECUTE ON FUNCTION child_dashboard(UUID, TEXT, BOOLEAN) FROM anon;
