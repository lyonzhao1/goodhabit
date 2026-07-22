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
  pin_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 孩子表
CREATE TABLE IF NOT EXISTS children (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  avatar_color TEXT NOT NULL DEFAULT '#4A90D9',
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
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 礼物兑换记录表
CREATE TABLE IF NOT EXISTS reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reward_id UUID REFERENCES rewards(id) ON DELETE SET NULL,
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  reward_name TEXT NOT NULL, -- 冗余存储，防止礼物被删后记录丢失名称
  points_spent INTEGER NOT NULL CHECK (points_spent > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ
);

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
-- 防重复：通过 UNIQUE 约束 (task_id, child_id, completed_at) 保证每天只能完成一次
-- -----------------------------------------------
CREATE OR REPLACE FUNCTION complete_task(
  p_task_id UUID,
  p_child_id UUID,
  p_points INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER -- 绕过 RLS，由函数内部做鉴权
SET search_path = '' -- 防御 search_path 注入攻击
AS $$
BEGIN
  -- 鉴权：验证当前用户是该孩子的家长
  IF NOT EXISTS (
    SELECT 1 FROM children
    WHERE id = p_child_id AND parent_id = auth.uid()
  ) THEN
    RAISE EXCEPTION '无权限：该孩子不属于当前用户';
  END IF;

  -- 验证任务属于该孩子
  IF NOT EXISTS (
    SELECT 1 FROM tasks
    WHERE id = p_task_id AND child_id = p_child_id AND is_active = true
  ) THEN
    RAISE EXCEPTION '任务无效：任务不存在、不属于该孩子或已停用';
  END IF;

  -- 插入完成记录（UNIQUE 约束会自动防止同一天重复完成）
  INSERT INTO task_completions (task_id, child_id, points, completed_at)
  VALUES (p_task_id, p_child_id, p_points, CURRENT_DATE);

  -- 原子更新积分
  UPDATE children
  SET
    current_points = current_points + p_points,
    total_points = total_points + p_points,
    updated_at = NOW()
  WHERE id = p_child_id;
END;
$$;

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
SET search_path = '' -- 防御 search_path 注入攻击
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
-- confirm_redemption: 确认礼物兑换（原子操作）
-- 功能：验证条件 + 扣除积分 + 更新状态 + 扣减库存
-- -----------------------------------------------
CREATE OR REPLACE FUNCTION confirm_redemption(
  p_redemption_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = '' -- 防御 search_path 注入攻击
AS $$
DECLARE
  v_redemption RECORD;
  v_child_points INTEGER;
  v_reward_stock INTEGER;
BEGIN
  -- 获取兑换记录（加锁）
  SELECT r.*, c.parent_id, c.current_points
  INTO v_redemption
  FROM reward_redemptions r
  JOIN children c ON c.id = r.child_id
  WHERE r.id = p_redemption_id
  FOR UPDATE OF r;

  -- 检查兑换记录是否存在
  IF v_redemption IS NULL THEN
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

  -- 获取孩子当前积分（加锁）
  SELECT current_points INTO v_child_points
  FROM children
  WHERE id = v_redemption.child_id
  FOR UPDATE;

  -- 检查积分是否足够
  IF v_child_points < v_redemption.points_spent THEN
    RAISE EXCEPTION '积分不足：当前 % 颗星，需要 % 颗', v_child_points, v_redemption.points_spent;
  END IF;

  -- 检查库存（如果礼物还存在且有限库存）
  IF v_redemption.reward_id IS NOT NULL THEN
    SELECT stock INTO v_reward_stock
    FROM rewards
    WHERE id = v_redemption.reward_id;

    IF v_reward_stock IS NOT NULL AND v_reward_stock != -1 AND v_reward_stock <= 0 THEN
      RAISE EXCEPTION '库存不足：该礼物已无库存';
    END IF;
  END IF;

  -- 扣除积分
  UPDATE children
  SET
    current_points = current_points - v_redemption.points_spent,
    updated_at = NOW()
  WHERE id = v_redemption.child_id;

  -- 更新兑换状态
  UPDATE reward_redemptions
  SET
    status = 'confirmed',
    confirmed_at = NOW()
  WHERE id = p_redemption_id;

  -- 扣减库存（如果是有限库存的礼物）
  IF v_redemption.reward_id IS NOT NULL THEN
    UPDATE rewards
    SET stock = stock - 1
    WHERE id = v_redemption.reward_id AND stock != -1 AND stock > 0;
  END IF;
END;
$$;
