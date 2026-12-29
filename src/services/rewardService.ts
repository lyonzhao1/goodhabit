import { supabase, Database } from './supabase';

type Reward = Database['rewards'];
type Redemption = Database['reward_redemptions'];

// 获取礼物列表（家长视角：当前用户的所有礼物）
export async function getRewards(parentId: string): Promise<Reward[]> {
  const { data, error } = await supabase
    .from('rewards')
    .select('*')
    .eq('parent_id', parentId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

// 获取礼物列表（儿童视角：家长设置的所有激活礼物）
export async function getActiveRewardsForChild(parentId: string): Promise<Reward[]> {
  const { data, error } = await supabase
    .from('rewards')
    .select('*')
    .eq('parent_id', parentId)
    .eq('is_active', true)
    .order('points_cost', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// 添加礼物
export async function addReward(
  parentId: string,
  name: string,
  pointsCost: number,
  stock: number = -1,
  icon?: string | null
): Promise<Reward> {
  const { data, error } = await supabase
    .from('rewards')
    .insert({ parent_id: parentId, name, points_cost: pointsCost, stock, icon: icon ?? null })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// 修改礼物
export async function updateReward(
  id: string,
  updates: {
    name?: string;
    points_cost?: number;
    stock?: number;
    is_active?: boolean;
    icon?: string | null;
  }
): Promise<void> {
  const { error } = await supabase.from('rewards').update(updates).eq('id', id);
  if (error) throw error;
}

// 删除礼物
export async function deleteReward(id: string): Promise<void> {
  const { error } = await supabase.from('rewards').delete().eq('id', id);
  if (error) throw error;
}

// 兑换礼物（儿童操作）
// 说明：兑换动作由家长陪同孩子一起完成，不需要二次审批。
//      通过 request_redemption RPC 原子执行「校验积分/库存 → 立即扣分 →
//      扣减库存 → 写入 confirmed 记录」，兑换当场生效。
//      礼物名称与分值由服务端从 rewards 表读取，客户端无法篡改。
export async function redeemReward(
  rewardId: string,
  childId: string
): Promise<{
  redemptionId: string;
  rewardName: string;
  pointsSpent: number;
  status: 'confirmed';
}> {
  const { data, error } = await supabase.rpc('request_redemption', {
    p_reward_id: rewardId,
    p_child_id: childId,
  });
  if (error) throw error;
  return {
    redemptionId: data?.redemption_id,
    rewardName: data?.reward_name,
    pointsSpent: data?.points_spent,
    status: 'confirmed',
  };
}

// 家长勾选「礼物已给孩子」（兑换闭环的接收端）
export async function markFulfilled(redemptionId: string): Promise<void> {
  const { error } = await supabase.rpc('mark_fulfilled', {
    p_redemption_id: redemptionId,
  });
  if (error) throw error;
}

// 误兑换撤销：确认后 10 分钟内且未兑现才可撤，原子退积分+库存
export async function undoRedemption(
  redemptionId: string
): Promise<{ pointsRefunded: number }> {
  const { data, error } = await supabase.rpc('undo_redemption', {
    p_redemption_id: redemptionId,
  });
  if (error) throw error;
  return { pointsRefunded: data?.points_refunded };
}

// 获取兑换历史（孩子的；家长端 RLS 同样可读自己孩子的记录）
export async function getRedemptionHistory(childId: string): Promise<Redemption[]> {
  const { data, error } = await supabase
    .from('reward_redemptions')
    .select('*')
    .eq('child_id', childId)
    .order('redeemed_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data ?? [];
}
