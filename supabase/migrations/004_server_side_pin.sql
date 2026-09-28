-- ============================================================
-- 迁移 004：PIN 校验下沉到服务端（bcrypt + 服务端限流）
-- 目的：
--   1. 旧实现把 pin_code（客户端 SHA-256）拉到本地做比对，
--      4 位数字只有 1 万种组合，配合固定 salt 可离线秒破；
--      限流又存在 AsyncStorage，清缓存即可绕过。
--      新版改为服务端 bcrypt 校验 + 服务端失败计数与锁定。
--   2. 收回 pin_code 的客户端 SELECT 权限，彻底断掉离线爆破路径。
--   3. 兼容历史哈希：旧值（64 位十六进制 SHA-256）首次验证成功后
--      自动升级为 bcrypt，用户无需重设 PIN。
--
-- 前置条件：pgcrypto（Supabase 默认已在 extensions schema 启用）
-- 幂等：可重复执行。
-- ============================================================

-- 1. 服务端限流字段
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pin_fail_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pin_locked_until TIMESTAMPTZ;

-- 2. 确保 pgcrypto 可用（Supabase 默认已启用，这里只是兜底）
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ========================
-- 3. set_pin：设置/修改 PIN（bcrypt 哈希 + 清零失败计数）
-- ========================
CREATE OR REPLACE FUNCTION set_pin(p_pin TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION '未登录';
  END IF;

  IF p_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'PIN 码必须是 4 位数字';
  END IF;

  -- UPSERT：兼容历史上没有 profiles 行的情况
  -- （旧实现用 update，命中 0 行时会静默"设置成功"但其实没保存）
  INSERT INTO profiles (id, pin_code, pin_fail_count, pin_locked_until, updated_at)
  VALUES (auth.uid(), crypt(p_pin, gen_salt('bf', 10)), 0, NULL, NOW())
  ON CONFLICT (id) DO UPDATE
  SET
    pin_code = crypt(p_pin, gen_salt('bf', 10)),
    pin_fail_count = 0,
    pin_locked_until = NULL,
    updated_at = NOW();

  RETURN json_build_object('success', true);
END;
$$;

REVOKE EXECUTE ON FUNCTION set_pin(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_pin(TEXT) TO authenticated;

-- ========================
-- 4. verify_pin：服务端校验（连续失败 5 次锁定 5 分钟）
-- 返回：{ ok, locked, remainSeconds, remainAttempts }
-- ========================
CREATE OR REPLACE FUNCTION verify_pin(p_pin TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_code TEXT;
  v_fail INTEGER;
  v_locked_until TIMESTAMPTZ;
  v_ok BOOLEAN := false;
  v_legacy BOOLEAN := false;
  v_remain_seconds INTEGER;
  v_max_failures CONSTANT INTEGER := 5;
  v_lock_interval CONSTANT INTERVAL := INTERVAL '5 minutes';
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION '未登录';
  END IF;

  SELECT pin_code, pin_fail_count, pin_locked_until
  INTO v_code, v_fail, v_locked_until
  FROM profiles
  WHERE id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND OR v_code IS NULL THEN
    -- 没有设置过 PIN：不算失败
    RETURN json_build_object('ok', false, 'locked', false, 'remainAttempts', 0, 'notSet', true);
  END IF;

  -- 锁定中：直接拒绝，且不延长锁定期
  IF v_locked_until IS NOT NULL AND v_locked_until > NOW() THEN
    v_remain_seconds := GREATEST(
      0,
      CEIL(EXTRACT(EPOCH FROM (v_locked_until - NOW())))::INTEGER
    );
    RETURN json_build_object(
      'ok', false, 'locked', true, 'remainSeconds', v_remain_seconds, 'remainAttempts', 0
    );
  END IF;

  -- 兼容历史数据：旧版是客户端 SHA-256( pin + 固定 salt ) 的 64 位十六进制
  IF v_code ~ '^[0-9a-f]{64}$' THEN
    v_legacy := true;
    v_ok := (v_code = encode(digest(p_pin || 'goodhabit_salt_2024', 'sha256'), 'hex'));
  ELSE
    v_ok := (v_code = crypt(p_pin, v_code));
  END IF;

  IF v_ok THEN
    -- 验证通过：清零计数；历史哈希顺手升级为 bcrypt
    UPDATE profiles
    SET
      pin_fail_count = 0,
      pin_locked_until = NULL,
      pin_code = CASE WHEN v_legacy THEN crypt(p_pin, gen_salt('bf', 10)) ELSE pin_code END,
      updated_at = NOW()
    WHERE id = auth.uid();

    RETURN json_build_object(
      'ok', true, 'locked', false, 'remainAttempts', v_max_failures
    );
  END IF;

  v_fail := COALESCE(v_fail, 0) + 1;

  IF v_fail >= v_max_failures THEN
    UPDATE profiles
    SET
      pin_fail_count = v_fail,
      pin_locked_until = NOW() + v_lock_interval,
      updated_at = NOW()
    WHERE id = auth.uid();

    RETURN json_build_object(
      'ok', false,
      'locked', true,
      'remainSeconds', EXTRACT(EPOCH FROM v_lock_interval)::INTEGER,
      'remainAttempts', 0
    );
  END IF;

  UPDATE profiles
  SET pin_fail_count = v_fail, updated_at = NOW()
  WHERE id = auth.uid();

  RETURN json_build_object(
    'ok', false, 'locked', false, 'remainAttempts', v_max_failures - v_fail
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION verify_pin(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION verify_pin(TEXT) TO authenticated;

-- ========================
-- 5. pin_status：查询是否已设置 + 当前锁定状态
-- 返回：{ isSet, locked, remainSeconds, remainAttempts }
-- ========================
CREATE OR REPLACE FUNCTION pin_status()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_code TEXT;
  v_locked_until TIMESTAMPTZ;
  v_fail INTEGER;
  v_remain INTEGER := 0;
  v_max_failures CONSTANT INTEGER := 5;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION '未登录';
  END IF;

  SELECT pin_code, pin_locked_until, pin_fail_count
  INTO v_code, v_locked_until, v_fail
  FROM profiles
  WHERE id = auth.uid();

  IF v_locked_until IS NOT NULL AND v_locked_until > NOW() THEN
    v_remain := GREATEST(
      0,
      CEIL(EXTRACT(EPOCH FROM (v_locked_until - NOW())))::INTEGER
    );
  END IF;

  RETURN json_build_object(
    'isSet', v_code IS NOT NULL,
    'locked', v_remain > 0,
    'remainSeconds', v_remain,
    'remainAttempts', GREATEST(0, v_max_failures - COALESCE(v_fail, 0))
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION pin_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pin_status() TO authenticated;

-- ========================
-- 6. 收回 pin_code 的客户端读取权限
--    注意：表级 SELECT 会覆盖列级 REVOKE，所以必须先收回表级、
--    再按列授予，否则改不动。
--    执行后：客户端不能再 select('*') FROM profiles。
-- ========================
REVOKE SELECT ON profiles FROM authenticated;
GRANT SELECT (id, email, created_at, updated_at) ON profiles TO authenticated;

REVOKE SELECT ON profiles FROM anon;
GRANT SELECT (id, email, created_at, updated_at) ON profiles TO anon;

-- ============================================================
-- 验证（可选，手动执行）：
--   SELECT proname FROM pg_proc WHERE proname IN ('set_pin','verify_pin','pin_status');
--   -- 期望：客户端已无 pin_code 读取权限
--   SELECT has_column_privilege('authenticated', 'profiles', 'pin_code', 'SELECT');
-- ============================================================
