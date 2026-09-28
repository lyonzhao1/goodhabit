-- ============================================================
-- 迁移 003：任务/礼物图标持久化 + 小额礼物免确认
-- 目的：
--   1. 新增 tasks.icon / rewards.icon：由家长显式指定图标，
--      解决"按名称子串猜图标"导致的错配，以及家长自建任务
--      一律退化成同一个图标的问题。
--      为空时客户端仍会按名称推断（保持向后兼容）。
--   2. 新增 rewards.auto_confirm：开启后孩子申请即生效，
--      跳过"家长点头"这一步（小额礼物免确认），
--      但校验/扣分/预占库存仍在服务端原子执行。
--   3. 更新 request_redemption 支持 auto_confirm。
-- 幂等：可重复执行。
-- ============================================================

-- 1. 图标列（存 emoji 字形，如 '🪥'）
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS icon TEXT;
ALTER TABLE rewards ADD COLUMN IF NOT EXISTS icon TEXT;

-- 2. 免确认开关
ALTER TABLE rewards ADD COLUMN IF NOT EXISTS auto_confirm BOOLEAN NOT NULL DEFAULT false;

-- 3. request_redemption：支持 auto_confirm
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
  v_status TEXT;
BEGIN
  -- 加行锁：锁住孩子行，避免并发申请同时通过积分校验
  SELECT id, current_points INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
  END IF;

  -- 礼物分值/名称/免确认开关一律以服务端为准，绝不信任客户端传参
  SELECT id, name, points_cost, stock, auto_confirm INTO v_reward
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

  -- 免确认的礼物直接落成 confirmed，省掉家长点头这一步
  v_status := CASE WHEN v_reward.auto_confirm THEN 'confirmed' ELSE 'pending' END;

  INSERT INTO reward_redemptions (
    reward_id, child_id, reward_name, points_spent, status, points_reserved, confirmed_at
  ) VALUES (
    v_reward.id, p_child_id, v_reward.name, v_reward.points_cost, v_status, true,
    CASE WHEN v_status = 'confirmed' THEN NOW() ELSE NULL END
  )
  RETURNING id INTO v_redemption_id;

  RETURN json_build_object(
    'success', true,
    'redemption_id', v_redemption_id,
    'reward_name', v_reward.name,
    'points_spent', v_reward.points_cost,
    'status', v_status
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION request_redemption(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION request_redemption(UUID, UUID) TO authenticated;

-- ============================================================
-- 验证（可选，手动执行）：
--   SELECT column_name FROM information_schema.columns
--   WHERE table_name = 'rewards' AND column_name IN ('icon','auto_confirm');
-- ============================================================
