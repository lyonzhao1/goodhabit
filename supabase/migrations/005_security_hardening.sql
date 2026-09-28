-- ============================================================
-- 迁移 005：RPC 鉴权硬化
--
-- 背景（线上库实测确认的问题）：
--   1. 所有 SECURITY DEFINER 函数都被 PostgreSQL 默认授权给 PUBLIC，
--      未登录用户拿着 App 里的 anon key 就能直接调用：
--        POST /rest/v1/rpc/confirm_redemption   -> 返回业务异常而非 permission denied
--      说明它确实被匿名执行到了函数内部。
--   2. 更隐蔽的问题：函数内部用的是
--        IF v_redemption.parent_id != auth.uid() THEN RAISE ...
--      当调用方未登录时 auth.uid() 为 NULL，而 "x != NULL" 的结果是 NULL，
--      并非 true —— 于是这个 IF 分支不执行，鉴权被静默绕过。
--      攻击者只要知道一对 (child_id, parent_id) 就能伪造请求改分。
--      （正确写法是把 auth.uid() 放进 WHERE 条件，或显式判断 IS NULL。）
--   3. 旧版 complete_task 直接把客户端传入的 p_points 记进积分。
--
-- 本迁移：
--   - 删除历史遗留的 complete_task 重载，只保留服务端定分的 (uuid, uuid, text)
--   - 把 confirm_redemption / cancel_redemption / adjust_points 的鉴权
--     改为 NULL 安全写法 + 显式未登录守卫
--   - 统一收回所有敏感 RPC 的 PUBLIC / anon 执行权限
--
-- 前置条件：需先执行 002（本脚本重写的函数引用了 points_reserved 列）
-- 幂等：可重复执行。
-- ============================================================

-- 0. 前置检查：给出明确报错，而不是让函数创建成功后在运行时才炸
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'reward_redemptions' AND column_name = 'points_reserved'
  ) THEN
    RAISE EXCEPTION '缺少 reward_redemptions.points_reserved，请先执行 002_reserve_redemption.sql';
  END IF;
END $$;

-- ========================
-- 1. 清理旧版 complete_task
--    识别方式：正确的版本带 p_timezone 参数，旧版（客户端传 p_points）没有。
--    注意：不要用 pg_get_function_identity_arguments() 做字符串相等判断——
--    实测该函数会连同参数名一起返回（如 "p_task_id uuid, p_child_id uuid, p_timezone text"），
--    不同 PG 版本表现不一致，按类型串比较会漏判。
--    仅在正确版本已存在时才清理旧重载，避免在没跑过 001 的库上把打卡函数删光。
-- ========================
DO $$
DECLARE
  r RECORD;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'complete_task'
      AND pg_get_function_arguments(p.oid) LIKE '%p_timezone%'
  ) THEN
    RAISE NOTICE '未找到带 p_timezone 的 complete_task，跳过旧重载清理（请确认 001 已执行）';
    RETURN;
  END IF;

  FOR r IN
    SELECT p.oid
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'complete_task'
      AND pg_get_function_arguments(p.oid) NOT LIKE '%p_timezone%'
  LOOP
    RAISE NOTICE '正在删除旧版 complete_task(%)', pg_get_function_arguments(r.oid);
    EXECUTE format(
      'DROP FUNCTION public.%I(%s)',
      'complete_task',
      pg_get_function_identity_arguments(r.oid)
    );
  END LOOP;
END $$;

-- ========================
-- 2. confirm_redemption：鉴权改为 NULL 安全写法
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
  -- 显式未登录守卫：不能依赖 "!= auth.uid()"，未登录时该比较返回 NULL 会绕过校验
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION '未登录';
  END IF;

  -- 鉴权直接写进 WHERE：属于当前家长才查得到，查不到即视为无权
  SELECT r.*, c.parent_id
  INTO v_redemption
  FROM reward_redemptions r
  JOIN children c ON c.id = r.child_id
  WHERE r.id = p_redemption_id
    AND c.parent_id = auth.uid()
  FOR UPDATE OF r;

  IF NOT FOUND THEN
    RAISE EXCEPTION '兑换记录不存在或无权操作';
  END IF;

  IF v_redemption.status != 'pending' THEN
    RAISE EXCEPTION '该兑换申请已被处理（状态：%）', v_redemption.status;
  END IF;

  -- 新流程：积分与库存在申请时已预占，确认只是状态流转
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
  SET status = 'confirmed', confirmed_at = NOW()
  WHERE id = p_redemption_id;

  IF v_redemption.reward_id IS NOT NULL THEN
    UPDATE rewards
    SET stock = stock - 1
    WHERE id = v_redemption.reward_id AND stock != -1 AND stock > 0;
  END IF;
END;
$$;

-- ========================
-- 3. cancel_redemption：同上
-- ========================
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
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION '未登录';
  END IF;

  SELECT r.*, c.parent_id
  INTO v_redemption
  FROM reward_redemptions r
  JOIN children c ON c.id = r.child_id
  WHERE r.id = p_redemption_id
    AND c.parent_id = auth.uid()
  FOR UPDATE OF r;

  IF NOT FOUND THEN
    RAISE EXCEPTION '兑换记录不存在或无权操作';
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

-- ========================
-- 4. adjust_points：鉴权一律以 auth.uid() 为准
--    保留 p_parent_id 参数仅为兼容现有客户端调用，不再用于鉴权
-- ========================
CREATE OR REPLACE FUNCTION adjust_points(
  p_child_id UUID,
  p_parent_id UUID,
  p_points INTEGER,
  p_reason TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_points INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION '未登录';
  END IF;

  -- 归属校验用 auth.uid()，不信任客户端传入的 p_parent_id
  IF NOT EXISTS (
    SELECT 1 FROM children
    WHERE id = p_child_id AND parent_id = auth.uid()
  ) THEN
    RAISE EXCEPTION '无权限：该孩子不属于当前用户';
  END IF;

  IF p_points = 0 THEN
    RAISE EXCEPTION '积分调整数量不能为零';
  END IF;

  -- 加行锁防止并发
  SELECT current_points INTO v_current_points
  FROM children
  WHERE id = p_child_id
  FOR UPDATE;

  IF p_points < 0 AND (v_current_points + p_points) < 0 THEN
    RAISE EXCEPTION '积分不足：当前 % 颗星，无法扣除 % 颗', v_current_points, ABS(p_points);
  END IF;

  INSERT INTO point_adjustments (child_id, parent_id, points, reason)
  VALUES (p_child_id, auth.uid(), p_points, p_reason);

  UPDATE children
  SET
    current_points = current_points + p_points,
    -- 加分时同时增加 total_points，减分时不减少 total_points
    total_points = CASE
      WHEN p_points > 0 THEN total_points + p_points
      ELSE total_points
    END,
    updated_at = NOW()
  WHERE id = p_child_id;
END;
$$;

-- ========================
-- 5. 统一收权：所有敏感 RPC 只允许 authenticated 执行
--    （SECURITY DEFINER 函数默认对 PUBLIC 开放，必须显式收回）
-- ========================
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'complete_task',
        'adjust_points',
        'request_redemption',
        'confirm_redemption',
        'cancel_redemption',
        'set_pin',
        'verify_pin',
        'pin_status'
      )
  LOOP
    EXECUTE format(
      'REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM PUBLIC, anon',
      (SELECT proname FROM pg_proc WHERE oid = r.oid),
      pg_get_function_identity_arguments(r.oid)
    );
    EXECUTE format(
      'GRANT EXECUTE ON FUNCTION public.%I(%s) TO authenticated',
      (SELECT proname FROM pg_proc WHERE oid = r.oid),
      pg_get_function_identity_arguments(r.oid)
    );
    RAISE NOTICE '已收权：%(%)', (SELECT proname FROM pg_proc WHERE oid = r.oid),
      pg_get_function_identity_arguments(r.oid);
  END LOOP;
END $$;

-- ============================================================
-- 验证（可选，手动执行）：
--   -- 1) 旧版 complete_task 应已不存在，只剩一个：
--   SELECT p.oid::regprocedure
--   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--   WHERE n.nspname = 'public' AND p.proname = 'complete_task';
--
--   -- 2) anon 不应再有这些函数的执行权限（期望均为 false）：
--   SELECT has_function_privilege('anon', 'public.confirm_redemption(uuid)', 'EXECUTE'),
--          has_function_privilege('anon', 'public.adjust_points(uuid, uuid, integer, text)', 'EXECUTE'),
--          has_function_privilege('anon', 'public.complete_task(uuid, uuid, text)', 'EXECUTE');
-- ============================================================
