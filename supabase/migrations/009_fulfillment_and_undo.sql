-- ============================================================
-- 迁移 009：兑换闭环 —— 家长兑现勾选 + 误兑换撤销门
--
-- 背景（体验审查发现）：
--   1. 孩子兑换后说「去找爸爸妈妈领取」，但家长端没有任何接收端，
--      兑了什么/何时/是否兑现全凭孩子口述 → 新增 fulfilled_at + mark_fulfilled；
--   2. 孩子误点兑换（不识字只看到彩色大按钮）星星永久消失 →
--      新增 undo_redemption：确认后 10 分钟内、未兑现的兑换可原子撤销退款。
--
-- 安全：与既有 RPC 同一套规矩（鉴权写进 WHERE + 显式未登录守卫 +
--       SECURITY DEFINER + search_path=public + REVOKE/GRANT）。
-- 幂等：可重复执行。
-- ============================================================

ALTER TABLE reward_redemptions
  ADD COLUMN IF NOT EXISTS fulfilled_at TIMESTAMPTZ;

-- -----------------------------------------------
-- mark_fulfilled：家长勾选「礼物已给孩子」
-- -----------------------------------------------
CREATE OR REPLACE FUNCTION mark_fulfilled(p_redemption_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION '未登录';
  END IF;

  UPDATE reward_redemptions r
  SET fulfilled_at = NOW()
  FROM children c
  WHERE r.id = p_redemption_id
    AND c.id = r.child_id
    AND c.parent_id = auth.uid()
    AND r.status = 'confirmed'
    AND r.fulfilled_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION '记录不存在、无权操作或已处理';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION mark_fulfilled(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mark_fulfilled(UUID) TO authenticated;

-- -----------------------------------------------
-- undo_redemption：误兑换撤销门（10 分钟窗口 + 未兑现）
-- 原子退还积分与库存，状态置 cancelled
-- -----------------------------------------------
CREATE OR REPLACE FUNCTION undo_redemption(p_redemption_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_redemption RECORD;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION '未登录';
  END IF;

  -- 加锁读取：属于当前家长、已确认、未兑现、且在 10 分钟窗口内
  SELECT r.* INTO v_redemption
  FROM reward_redemptions r
  JOIN children c ON c.id = r.child_id
  WHERE r.id = p_redemption_id
    AND c.parent_id = auth.uid()
    AND r.status = 'confirmed'
    AND r.fulfilled_at IS NULL
    AND r.redeemed_at > NOW() - INTERVAL '10 minutes'
  FOR UPDATE OF r;

  IF NOT FOUND THEN
    RAISE EXCEPTION '超过 10 分钟或已兑现，不能撤销';
  END IF;

  -- 退积分
  UPDATE children
  SET current_points = current_points + v_redemption.points_spent,
      updated_at = NOW()
  WHERE id = v_redemption.child_id;

  -- 退库存
  IF v_redemption.reward_id IS NOT NULL THEN
    UPDATE rewards
    SET stock = stock + 1
    WHERE id = v_redemption.reward_id AND stock != -1;
  END IF;

  UPDATE reward_redemptions
  SET status = 'cancelled'
  WHERE id = p_redemption_id;

  RETURN json_build_object('success', true, 'points_refunded', v_redemption.points_spent);
END;
$$;

REVOKE EXECUTE ON FUNCTION undo_redemption(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION undo_redemption(UUID) TO authenticated;