-- ============================================================
-- 迁移 002：兑换流程改为「申请即预占」（积分 + 库存）
-- 目的：
--   1. 修复可超支申请漏洞：旧版 redeemReward 只是往
--      reward_redemptions 插入一条 pending 记录，既不校验也不冻结
--      积分，孩子可以同时提交多个超过余额的申请，把失败留给家长。
--   2. 修复分值信任客户端漏洞：reward_name / points_spent 旧版由
--      客户端传入，篡改客户端即可 1 星换 500 星礼物；新版改为
--      服务端从 rewards 表读取。
--   3. 新增 cancel_redemption RPC：家长拒绝时原子退还积分与库存。
--   4. 确认（confirm_redemption）降级为纯状态流转，不再扣分。
--
-- 兼容性：
--   - 新增 points_reserved 标记列，历史 pending 记录为 false，
--     仍走旧逻辑（确认时才扣分、取消时不退款），不会被重复扣分。
--   - 幂等：可重复执行。
-- ============================================================

-- 1. 标记位：该兑换记录是否已在申请时预占积分与库存
ALTER TABLE reward_redemptions
  ADD COLUMN IF NOT EXISTS points_reserved BOOLEAN NOT NULL DEFAULT false;

-- ========================
-- 2. request_redemption：申请即校验 + 扣分 + 预占库存（原子）
-- ========================
DROP FUNCTION IF EXISTS request_redemption(UUID, UUID);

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
  -- 加行锁：锁住孩子行，避免并发申请同时通过积分校验
  SELECT id, current_points INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
  END IF;

  -- 礼物分值/名称一律以服务端为准，绝不信任客户端传参
  SELECT id, name, points_cost, stock INTO v_reward
  FROM rewards
  WHERE id = p_reward_id AND parent_id = auth.uid() AND is_active = true
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION '礼物不存在或已下架';
  END IF;

  -- 同一个礼物只允许存在一条待确认申请，避免重复提交
  IF EXISTS (
    SELECT 1 FROM reward_redemptions
    WHERE reward_id = p_reward_id
      AND child_id = p_child_id
      AND status = 'pending'
  ) THEN
    RAISE EXCEPTION '这个礼物已经申请过啦，等爸爸妈妈确认一下吧';
  END IF;

  -- 校验积分（此时已持有孩子行锁，读到的是最新值）
  IF v_child.current_points < v_reward.points_cost THEN
    RAISE EXCEPTION '星星不够：当前 % 颗，需要 % 颗', v_child.current_points, v_reward.points_cost;
  END IF;

  -- 校验并预占库存
  IF v_reward.stock != -1 AND v_reward.stock <= 0 THEN
    RAISE EXCEPTION '库存不足：该礼物暂时换不了';
  END IF;

  -- 申请即扣分（家长拒绝时由 cancel_redemption 原路退回）
  UPDATE children
  SET
    current_points = current_points - v_reward.points_cost,
    updated_at = NOW()
  WHERE id = p_child_id;

  -- 预占库存
  IF v_reward.stock != -1 THEN
    UPDATE rewards SET stock = stock - 1 WHERE id = p_reward_id;
  END IF;

  INSERT INTO reward_redemptions (
    reward_id, child_id, reward_name, points_spent, status, points_reserved
  ) VALUES (
    v_reward.id, p_child_id, v_reward.name, v_reward.points_cost, 'pending', true
  )
  RETURNING id INTO v_redemption_id;

  RETURN json_build_object(
    'success', true,
    'redemption_id', v_redemption_id,
    'reward_name', v_reward.name,
    'points_spent', v_reward.points_cost
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION request_redemption(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION request_redemption(UUID, UUID) TO authenticated;

-- ========================
-- 3. confirm_redemption：确认兑换（积分已在申请时预占）
-- ========================
CREATE OR REPLACE FUNCTION confirm_redemption(
  p_redemption_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_redemption RECORD;
  v_child_points INTEGER;
  v_reward_stock INTEGER;
BEGIN
  -- 获取兑换记录（加锁）
  SELECT r.*, c.parent_id
  INTO v_redemption
  FROM reward_redemptions r
  JOIN children c ON c.id = r.child_id
  WHERE r.id = p_redemption_id
  FOR UPDATE OF r;

  IF NOT FOUND THEN
    RAISE EXCEPTION '兑换记录不存在';
  END IF;

  -- 鉴权：验证当前用户是该孩子的家长
  IF v_redemption.parent_id != auth.uid() THEN
    RAISE EXCEPTION '无权限：该孩子不属于当前用户';
  END IF;

  -- 检查状态：只有 pending 状态可以确认
  IF v_redemption.status != 'pending' THEN
    RAISE EXCEPTION '该兑换申请已被处理（状态：%）', v_redemption.status;
  END IF;

  -- 新流程：积分与库存在申请时已预占，确认只是状态流转，不再重复扣减
  IF v_redemption.points_reserved THEN
    UPDATE reward_redemptions
    SET status = 'confirmed', confirmed_at = NOW()
    WHERE id = p_redemption_id;
    RETURN;
  END IF;

  -- ---- 以下为旧数据兼容分支：迁移前提交的 pending 记录才在此扣分 ----
  SELECT current_points INTO v_child_points
  FROM children
  WHERE id = v_redemption.child_id
  FOR UPDATE;

  IF v_child_points < v_redemption.points_spent THEN
    RAISE EXCEPTION '积分不足：当前 % 颗星，需要 % 颗', v_child_points, v_redemption.points_spent;
  END IF;

  IF v_redemption.reward_id IS NOT NULL THEN
    SELECT stock INTO v_reward_stock
    FROM rewards
    WHERE id = v_redemption.reward_id;

    IF v_reward_stock IS NOT NULL AND v_reward_stock != -1 AND v_reward_stock <= 0 THEN
      RAISE EXCEPTION '库存不足：该礼物已无库存';
    END IF;
  END IF;

  UPDATE children
  SET
    current_points = current_points - v_redemption.points_spent,
    updated_at = NOW()
  WHERE id = v_redemption.child_id;

  UPDATE reward_redemptions
  SET
    status = 'confirmed',
    confirmed_at = NOW()
  WHERE id = p_redemption_id;

  IF v_redemption.reward_id IS NOT NULL THEN
    UPDATE rewards
    SET stock = stock - 1
    WHERE id = v_redemption.reward_id AND stock != -1 AND stock > 0;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION confirm_redemption(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION confirm_redemption(UUID) TO authenticated;

-- ========================
-- 4. cancel_redemption：取消/拒绝兑换（退还预占的积分与库存）
-- ========================
DROP FUNCTION IF EXISTS cancel_redemption(UUID);

CREATE OR REPLACE FUNCTION cancel_redemption(
  p_redemption_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_redemption RECORD;
BEGIN
  SELECT r.*, c.parent_id
  INTO v_redemption
  FROM reward_redemptions r
  JOIN children c ON c.id = r.child_id
  WHERE r.id = p_redemption_id
  FOR UPDATE OF r;

  IF NOT FOUND THEN
    RAISE EXCEPTION '兑换记录不存在';
  END IF;

  -- 鉴权：验证当前用户是该孩子的家长
  IF v_redemption.parent_id != auth.uid() THEN
    RAISE EXCEPTION '无权限：该孩子不属于当前用户';
  END IF;

  IF v_redemption.status != 'pending' THEN
    RAISE EXCEPTION '该兑换申请已被处理（状态：%）', v_redemption.status;
  END IF;

  UPDATE reward_redemptions
  SET status = 'cancelled'
  WHERE id = p_redemption_id;

  -- 退还申请时预扣的积分与库存（旧数据未预占，不退还）
  IF v_redemption.points_reserved THEN
    UPDATE children
    SET
      current_points = current_points + v_redemption.points_spent,
      updated_at = NOW()
    WHERE id = v_redemption.child_id;

    IF v_redemption.reward_id IS NOT NULL THEN
      UPDATE rewards
      SET stock = stock + 1
      WHERE id = v_redemption.reward_id AND stock != -1;
    END IF;
  END IF;

  RETURN json_build_object(
    'success', true,
    'refunded', CASE WHEN v_redemption.points_reserved THEN v_redemption.points_spent ELSE 0 END
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION cancel_redemption(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cancel_redemption(UUID) TO authenticated;

-- ============================================================
-- 验证（可选，手动执行）：
--   SELECT proname FROM pg_proc
--   WHERE proname IN ('request_redemption', 'confirm_redemption', 'cancel_redemption');
-- ============================================================
