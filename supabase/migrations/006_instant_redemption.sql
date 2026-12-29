-- ============================================================
-- 迁移 006：兑换不再需要家长确认
--
-- 背景：兑换动作本身就是家长陪同孩子一起完成的，不存在
--       "孩子先申请、家长事后审批"的场景。原来的 pending 流程会让
--       孩子看到"等爸爸妈妈同意"，还会给家长产生一批待办。
--
-- 本迁移：
--   1. request_redemption 直接落成 confirmed：校验积分/库存、扣分、
--      减库存、写记录在同一事务内完成，兑换即生效；
--   2. 历史 pending 记录收口为 confirmed（积分与库存申请时已预占，
--      这里只做状态流转，不会重复扣减）；
--   3. rewards.auto_confirm 列保留但不再参与逻辑（兼容旧客户端与历史数据）。
--
-- 幂等：可重复执行。
-- ============================================================

CREATE OR REPLACE FUNCTION request_redemption(
  p_reward_id UUID,
  p_child_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER -- 绕过 RLS，由函数内部做鉴权
SET search_path = public -- 防止 search_path 劫持（SECURITY DEFINER 最佳实践）
AS $$
DECLARE
  v_reward RECORD;
  v_child RECORD;
  v_redemption_id UUID;
BEGIN
  -- 加行锁：锁住孩子行，避免并发兑换同时通过积分校验
  SELECT id, current_points INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
  END IF;

  -- 礼物分值/名称/库存一律以服务端为准，绝不信任客户端传参
  SELECT id, name, points_cost, stock INTO v_reward
  FROM rewards
  WHERE id = p_reward_id AND parent_id = auth.uid() AND is_active = true
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION '礼物不存在或已下架';
  END IF;

  -- 校验积分（此时已持有孩子行锁，读到的是最新值）
  IF v_child.current_points < v_reward.points_cost THEN
    RAISE EXCEPTION '星星不够：当前 % 颗，需要 % 颗', v_child.current_points, v_reward.points_cost;
  END IF;

  -- 校验库存
  IF v_reward.stock != -1 AND v_reward.stock <= 0 THEN
    RAISE EXCEPTION '库存不足：该礼物暂时换不了';
  END IF;

  -- 兑换即成交：立即扣分（不再有后续审批，因此也不会退款）
  UPDATE children
  SET
    current_points = current_points - v_reward.points_cost,
    updated_at = NOW()
  WHERE id = p_child_id;

  -- 扣减库存
  IF v_reward.stock != -1 THEN
    UPDATE rewards SET stock = stock - 1 WHERE id = p_reward_id;
  END IF;

  -- 直接落成 confirmed：兑换当场生效
  INSERT INTO reward_redemptions (
    reward_id, child_id, reward_name, points_spent, status, points_reserved, confirmed_at
  ) VALUES (
    v_reward.id, p_child_id, v_reward.name, v_reward.points_cost, 'confirmed', true, NOW()
  )
  RETURNING id INTO v_redemption_id;

  RETURN json_build_object(
    'success', true,
    'redemption_id', v_redemption_id,
    'reward_name', v_reward.name,
    'points_spent', v_reward.points_cost,
    'status', 'confirmed'
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION request_redemption(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION request_redemption(UUID, UUID) TO authenticated;

-- 历史 pending 收口：申请时已预占积分与库存，这里只做状态流转
UPDATE reward_redemptions
SET status = 'confirmed', confirmed_at = COALESCE(confirmed_at, NOW())
WHERE status = 'pending';
