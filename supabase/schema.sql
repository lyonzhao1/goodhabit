-- ============================================================
-- 好习惯 App 数据库 Schema
-- 适用于 Supabase (PostgreSQL)
-- 包含：表定义、索引、RLS 策略、RPC 原子函数
-- ============================================================

-- ========================
-- 1. 表定义
-- ========================

-- 用户配置表
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  -- bcrypt 哈希（由 set_pin RPC 写入），客户端无读取权限（见文件末尾的列级授权）
  pin_code TEXT,
  -- 服务端 PIN 限流（连续失败 5 次锁定 5 分钟）
  pin_fail_count INTEGER NOT NULL DEFAULT 0,
  pin_locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 兼容已存在的库：补充限流字段（幂等）
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pin_fail_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pin_locked_until TIMESTAMPTZ;

-- 孩子表
CREATE TABLE IF NOT EXISTS children (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  avatar_color TEXT NOT NULL DEFAULT '#4A90D9',
  -- 打卡日界线时区（建孩子时写入一次；服务端权威，防改时区刷分，见迁移 008）
  timezone TEXT NOT NULL DEFAULT 'Asia/Shanghai',
  total_points INTEGER NOT NULL DEFAULT 0,
  current_points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- 安全约束：积分不能为负
  CONSTRAINT children_points_non_negative CHECK (current_points >= 0 AND total_points >= 0)
);

-- 任务表
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 10 CHECK (points > 0),
  -- 家长显式指定的图标（emoji 字形）；为空时客户端按名称推断
  icon TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 兼容已存在的库：补充 icon 列（幂等）
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS icon TEXT;

-- 任务完成记录表
CREATE TABLE IF NOT EXISTS task_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  points INTEGER NOT NULL CHECK (points > 0),
  completed_at DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- 核心约束：每个孩子每个任务每天只能完成一次
  CONSTRAINT unique_daily_completion UNIQUE (task_id, child_id, completed_at)
);

-- 礼物表
CREATE TABLE IF NOT EXISTS rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  points_cost INTEGER NOT NULL CHECK (points_cost > 0),
  stock INTEGER NOT NULL DEFAULT -1, -- -1 表示无限库存
  -- 家长显式指定的图标（emoji 字形）；为空时客户端按名称推断
  icon TEXT,
  -- 开启后孩子申请即生效，跳过"家长确认"这一步（小额礼物免确认）
  auto_confirm BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 兼容已存在的库：补充 icon / auto_confirm 列（幂等）
ALTER TABLE rewards ADD COLUMN IF NOT EXISTS icon TEXT;
ALTER TABLE rewards ADD COLUMN IF NOT EXISTS auto_confirm BOOLEAN NOT NULL DEFAULT false;

-- 礼物兑换记录表
CREATE TABLE IF NOT EXISTS reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reward_id UUID REFERENCES rewards(id) ON DELETE SET NULL,
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  reward_name TEXT NOT NULL, -- 冗余存储，防止礼物被删后记录丢失名称
  points_spent INTEGER NOT NULL CHECK (points_spent > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  -- 是否已在「申请时」预占积分与库存（见 request_redemption）
  -- false 表示迁移前的历史数据，仍走「确认时才扣分」的旧逻辑
  points_reserved BOOLEAN NOT NULL DEFAULT false,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ,
  -- 家长勾选「礼物已给孩子」的时间（迁移 009）
  fulfilled_at TIMESTAMPTZ
);

-- 兼容已存在的库：补充 points_reserved 列（幂等）
ALTER TABLE reward_redemptions ADD COLUMN IF NOT EXISTS points_reserved BOOLEAN NOT NULL DEFAULT false;

-- 积分调整记录表
CREATE TABLE IF NOT EXISTS point_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  parent_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  points INTEGER NOT NULL CHECK (points != 0), -- 正数加分，负数减分
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ========================
-- 2. 索引（提升查询性能）
-- ========================

CREATE INDEX IF NOT EXISTS idx_children_parent_id ON children(parent_id);
CREATE INDEX IF NOT EXISTS idx_tasks_child_id ON tasks(child_id);
CREATE INDEX IF NOT EXISTS idx_task_completions_child_date ON task_completions(child_id, completed_at);
CREATE INDEX IF NOT EXISTS idx_task_completions_unique_daily ON task_completions(task_id, child_id, completed_at);
CREATE INDEX IF NOT EXISTS idx_rewards_parent_id ON rewards(parent_id);
CREATE INDEX IF NOT EXISTS idx_reward_redemptions_child_id ON reward_redemptions(child_id);
CREATE INDEX IF NOT EXISTS idx_reward_redemptions_status ON reward_redemptions(status);
CREATE INDEX IF NOT EXISTS idx_point_adjustments_child_id ON point_adjustments(child_id);

-- ========================
-- 3. RLS 行级安全策略
-- ========================

-- 启用 RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE children ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE point_adjustments ENABLE ROW LEVEL SECURITY;

-- profiles: 只能访问自己的配置
CREATE POLICY "profiles_select_own" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- children: 家长只能访问自己的孩子
CREATE POLICY "children_select_parent" ON children FOR SELECT USING (auth.uid() = parent_id);
CREATE POLICY "children_insert_parent" ON children FOR INSERT WITH CHECK (auth.uid() = parent_id);
CREATE POLICY "children_update_parent" ON children FOR UPDATE USING (auth.uid() = parent_id);
CREATE POLICY "children_delete_parent" ON children FOR DELETE USING (auth.uid() = parent_id);

-- tasks: 通过 children 表的 parent_id 鉴权
CREATE POLICY "tasks_select" ON tasks FOR SELECT USING (
  EXISTS (SELECT 1 FROM children WHERE children.id = tasks.child_id AND children.parent_id = auth.uid())
);
CREATE POLICY "tasks_insert" ON tasks FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM children WHERE children.id = child_id AND children.parent_id = auth.uid())
);
CREATE POLICY "tasks_update" ON tasks FOR UPDATE USING (
  EXISTS (SELECT 1 FROM children WHERE children.id = tasks.child_id AND children.parent_id = auth.uid())
);
CREATE POLICY "tasks_delete" ON tasks FOR DELETE USING (
  EXISTS (SELECT 1 FROM children WHERE children.id = tasks.child_id AND children.parent_id = auth.uid())
);

-- task_completions: 通过 children 表的 parent_id 鉴权
CREATE POLICY "task_completions_select" ON task_completions FOR SELECT USING (
  EXISTS (SELECT 1 FROM children WHERE children.id = task_completions.child_id AND children.parent_id = auth.uid())
);
-- task_completions 的 INSERT 由 complete_task RPC (SECURITY DEFINER) 执行，不需要额外策略

-- rewards: 家长只能管理自己的礼物
CREATE POLICY "rewards_select" ON rewards FOR SELECT USING (auth.uid() = parent_id);
CREATE POLICY "rewards_insert" ON rewards FOR INSERT WITH CHECK (auth.uid() = parent_id);
CREATE POLICY "rewards_update" ON rewards FOR UPDATE USING (auth.uid() = parent_id);
CREATE POLICY "rewards_delete" ON rewards FOR DELETE USING (auth.uid() = parent_id);

-- reward_redemptions: 通过 children 表的 parent_id 鉴权
CREATE POLICY "redemptions_select" ON reward_redemptions FOR SELECT USING (
  EXISTS (SELECT 1 FROM children WHERE children.id = reward_redemptions.child_id AND children.parent_id = auth.uid())
);
CREATE POLICY "redemptions_insert" ON reward_redemptions FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM children WHERE children.id = child_id AND children.parent_id = auth.uid())
);
CREATE POLICY "redemptions_update" ON reward_redemptions FOR UPDATE USING (
  EXISTS (SELECT 1 FROM children WHERE children.id = reward_redemptions.child_id AND children.parent_id = auth.uid())
);

-- point_adjustments: 家长只能操作自己孩子的积分
CREATE POLICY "adjustments_select" ON point_adjustments FOR SELECT USING (auth.uid() = parent_id);
-- point_adjustments 的 INSERT 由 adjust_points RPC (SECURITY DEFINER) 执行

-- ========================
-- 4. RPC 原子函数
-- ========================

-- -----------------------------------------------
-- complete_task: 完成任务（原子操作）
-- 功能：插入完成记录 + 增加积分（current_points + total_points）
-- 安全：分值由服务端从 tasks 表读取，不信任客户端传参（防刷分）
-- 时区："今天"按客户端传入的 p_timezone 计算（防 UTC 日界线问题）
-- 防重复：显式校验 + UNIQUE 约束 (task_id, child_id, completed_at) 双保险
-- -----------------------------------------------
CREATE OR REPLACE FUNCTION complete_task(
  p_task_id UUID,
  p_child_id UUID,
  p_timezone TEXT DEFAULT 'UTC' -- 历史参数，保留签名兼容；不再参与计算（迁移 008）
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER -- 绕过 RLS，由函数内部做鉴权
-- 与迁移 001/002/003/005 保持一致：函数体内用的是未限定表名（tasks/children）和
-- auth.uid()，search_path 置空会让它们全部解析失败，故固定为 public。
SET search_path = public
AS $$
DECLARE
  v_today DATE;
  v_task RECORD;
  v_child RECORD;
BEGIN
  -- 校验孩子归属：当前用户必须是该孩子的家长（鉴权写进 WHERE）
  SELECT id, timezone INTO v_child
  FROM children
  WHERE id = p_child_id AND parent_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION '孩子档案不存在';
  END IF;

  -- 「今天」按孩子档案的固定时区计算：客户端改时区无法重复打卡
  v_today := timezone(v_child.timezone, now())::date;

  -- 校验任务：存在、启用中、且属于该孩子
  SELECT id, points INTO v_task
  FROM tasks
  WHERE id = p_task_id AND child_id = p_child_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION '任务不存在';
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

-- complete_task 权限收敛：SECURITY DEFINER 函数仅允许登录用户执行
REVOKE EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) TO authenticated;

-- -----------------------------------------------
-- adjust_points: 手动调整积分（原子操作）
-- 功能：记录调整 + 更新积分 + 保证积分不为负
-- -----------------------------------------------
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
  -- 鉴权：验证 parent_id 匹配当前用户且孩子属于该家长
  IF p_parent_id != auth.uid() THEN
    RAISE EXCEPTION '无权限：parent_id 与当前用户不匹配';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM children
    WHERE id = p_child_id AND parent_id = p_parent_id
  ) THEN
    RAISE EXCEPTION '无权限：该孩子不属于当前用户';
  END IF;

  -- 不允许零分调整
  IF p_points = 0 THEN
    RAISE EXCEPTION '积分调整数量不能为零';
  END IF;

  -- 获取当前积分（加行锁防止并发）
  SELECT current_points INTO v_current_points
  FROM children
  WHERE id = p_child_id
  FOR UPDATE;

  -- 减分时检查积分是否足够
  IF p_points < 0 AND (v_current_points + p_points) < 0 THEN
    RAISE EXCEPTION '积分不足：当前 % 颗星，无法扣除 % 颗', v_current_points, ABS(p_points);
  END IF;

  -- 记录调整
  INSERT INTO point_adjustments (child_id, parent_id, points, reason)
  VALUES (p_child_id, p_parent_id, p_points, p_reason);

  -- 原子更新积分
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

-- -----------------------------------------------
-- request_redemption: 兑换礼物（原子操作，兑换即生效）
-- 功能：校验积分/库存 + 立即扣分 + 扣减库存 + 插入 confirmed 记录
-- 安全：分值/名称由服务端从 rewards 表读取，不信任客户端传参
-- 说明：兑换动作由家长陪同孩子完成，不需要二次审批，故直接落成 confirmed
-- -----------------------------------------------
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

-- -----------------------------------------------
-- confirm_redemption: 确认礼物兑换
-- 功能：状态流转 pending → confirmed
-- 说明：积分与库存在 request_redemption 中已预占，此处不重复扣减；
--       points_reserved = false 的历史数据仍走旧逻辑（此处扣分）
-- -----------------------------------------------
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
  -- 显式未登录守卫（与迁移 005 一致：!= auth.uid() 在未登录时为 NULL 会绕过）
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION '未登录';
  END IF;

  -- 获取兑换记录（加锁）；鉴权写进 WHERE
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

  -- 检查状态：只有 pending 状态可以确认
  IF v_redemption.status != 'pending' THEN
    RAISE EXCEPTION '该兑换申请已被处理（状态：%）', v_redemption.status;
  END IF;

  -- 新流程：申请时已预占，确认只是状态流转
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

-- -----------------------------------------------
-- cancel_redemption: 取消/拒绝兑换（原子操作）
-- 功能：状态流转 pending → cancelled + 退还预占的积分与库存
-- -----------------------------------------------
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
  -- 显式未登录守卫（与迁移 005 一致）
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

REVOKE EXECUTE ON FUNCTION cancel_redemption(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cancel_redemption(UUID) TO authenticated;

-- ========================
-- 5. PIN 相关 RPC（服务端 bcrypt 校验 + 服务端限流）
-- 说明：PIN 的哈希绝不下发到客户端，4 位数字离线爆破只需 1 万次尝试
-- ========================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- set_pin: 设置/修改 PIN（bcrypt 哈希 + 清零失败计数）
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

-- verify_pin: 服务端校验（连续失败 5 次锁定 5 分钟）
-- 返回 { ok, locked, remainSeconds, remainAttempts, notSet? }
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
    RETURN json_build_object('ok', false, 'locked', false, 'remainAttempts', 0, 'notSet', true);
  END IF;

  IF v_locked_until IS NOT NULL AND v_locked_until > NOW() THEN
    v_remain_seconds := GREATEST(
      0, CEIL(EXTRACT(EPOCH FROM (v_locked_until - NOW())))::INTEGER
    );
    RETURN json_build_object(
      'ok', false, 'locked', true, 'remainSeconds', v_remain_seconds, 'remainAttempts', 0
    );
  END IF;

  -- 兼容历史数据：旧版是 SHA-256( pin + 固定 salt ) 的 64 位十六进制，验证成功后自动升级
  IF v_code ~ '^[0-9a-f]{64}$' THEN
    v_legacy := true;
    v_ok := (v_code = encode(digest(p_pin || 'goodhabit_salt_2024', 'sha256'), 'hex'));
  ELSE
    v_ok := (v_code = crypt(p_pin, v_code));
  END IF;

  IF v_ok THEN
    UPDATE profiles
    SET
      pin_fail_count = 0,
      pin_locked_until = NULL,
      pin_code = CASE WHEN v_legacy THEN crypt(p_pin, gen_salt('bf', 10)) ELSE pin_code END,
      updated_at = NOW()
    WHERE id = auth.uid();

    RETURN json_build_object('ok', true, 'locked', false, 'remainAttempts', v_max_failures);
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
      'ok', false, 'locked', true,
      'remainSeconds', EXTRACT(EPOCH FROM v_lock_interval)::INTEGER,
      'remainAttempts', 0
    );
  END IF;

  UPDATE profiles SET pin_fail_count = v_fail, updated_at = NOW() WHERE id = auth.uid();

  RETURN json_build_object(
    'ok', false, 'locked', false, 'remainAttempts', v_max_failures - v_fail
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION verify_pin(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION verify_pin(TEXT) TO authenticated;

-- pin_status: 是否已设置 PIN + 当前锁定状态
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
      0, CEIL(EXTRACT(EPOCH FROM (v_locked_until - NOW())))::INTEGER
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
-- 6. 权限：收回 pin_code 的客户端读取权限
--    表级 SELECT 会覆盖列级 REVOKE，故必须先收回表级再按列授予
-- ========================
REVOKE SELECT ON profiles FROM authenticated;
GRANT SELECT (id, email, created_at, updated_at) ON profiles TO authenticated;

REVOKE SELECT ON profiles FROM anon;
GRANT SELECT (id, email, created_at, updated_at) ON profiles TO anon;

-- ========================
-- 7. child_dashboard：儿童端一次请求取齐全部数据（见迁移 007）
--    首页 3 个请求合并为 1 个；p_include_shop=true 时附带星愿池数据
-- ========================
CREATE OR REPLACE FUNCTION child_dashboard(
  p_child_id UUID,
  p_timezone TEXT DEFAULT 'UTC', -- 历史参数，保留签名兼容；不再参与计算（迁移 008）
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

  -- 「今天」按孩子档案时区计算，与 complete_task 的日界线保持一致
  v_today := timezone(v_child.timezone, now())::date;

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
    v_result := v_result::jsonb || jsonb_build_object(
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

-- ========================
-- 8. 兑换闭环（迁移 009）：家长兑现勾选 + 误兑换撤销门
-- ========================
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

  UPDATE children
  SET current_points = current_points + v_redemption.points_spent,
      updated_at = NOW()
  WHERE id = v_redemption.child_id;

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

-- ========================
-- 9. 连续打卡火焰 + 满7天加成 + 每周小结（迁移 010，覆盖上方同名函数）
-- ========================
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
-- ========================
-- 10. 显式收回 anon 执行权（迁移 011）
-- ========================
-- ============================================================
-- 迁移 011：显式收回 anon 对全部业务 RPC 的执行权限
--
-- 背景：Supabase 项目带有「默认权限」，新建函数会自动授予 anon /
--       authenticated 执行权。仅 REVOKE FROM PUBLIC 不够——anon 拿到的
--       是默认权限里的显式授予，必须再 REVOKE FROM anon 才真正收口。
--       体检曾发现 child_dashboard 仍可被 anon 执行，即此原因。
--
-- 幂等：可重复执行。
-- ============================================================

REVOKE EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION complete_task(UUID, UUID, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION adjust_points(UUID, UUID, INTEGER, TEXT) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION adjust_points(UUID, UUID, INTEGER, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION request_redemption(UUID, UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION request_redemption(UUID, UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION confirm_redemption(UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION confirm_redemption(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION cancel_redemption(UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION cancel_redemption(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION child_dashboard(UUID, TEXT, BOOLEAN) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION child_dashboard(UUID, TEXT, BOOLEAN) TO authenticated;

REVOKE EXECUTE ON FUNCTION mark_fulfilled(UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION mark_fulfilled(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION undo_redemption(UUID) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION undo_redemption(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION set_pin(TEXT) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION set_pin(TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION verify_pin(TEXT) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION verify_pin(TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION pin_status() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION pin_status() TO authenticated;

-- 无记录表示尚未迁移，空值表示家长主动恢复姓名。
begin;
create table if not exists public.child_avatars (
  child_id uuid primary key references public.children(id) on delete cascade,
  choice text check (octet_length(choice) <= 262144 and
    (choice ~ '^[0-9]{1,4}$' or choice ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$'))
);
alter table public.child_avatars enable row level security;
revoke all on public.child_avatars from public, anon, authenticated;
grant select, insert, update on public.child_avatars to authenticated;
drop policy if exists own_child_avatar on public.child_avatars;
create policy own_child_avatar on public.child_avatars for all to authenticated
  using (exists (select 1 from public.children c where c.id = child_id and c.parent_id = auth.uid()))
  with check (exists (select 1 from public.children c where c.id = child_id and c.parent_id = auth.uid()));
commit;
