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
    auto_confirm?: boolean;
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

// 申请兑换礼物（儿童操作）
// 说明：通过 request_redemption RPC 原子执行「校验积分/库存 → 立即扣分 → 预占库存」，
//      因此家长确认时不会再出现「积分不足」，也不会出现超支申请。
//      礼物名称与分值由服务端从 rewards 表读取，客户端无法篡改。
export async function redeemReward(
  rewardId: string,
  childId: string
): Promise<{
  redemptionId: string;
  rewardName: string;
  pointsSpent: number;
  // confirmed 表示该礼物开启了"免确认"，申请即生效
  status: 'pending' | 'confirmed';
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
    status: data?.status === 'confirmed' ? 'confirmed' : 'pending',
  };
}

// 获取待确认的兑换申请（家长查看）
// !inner join 确保只返回有对应 children 的记录，RLS 策略保证数据安全
export async function getPendingRedemptions(parentId: string): Promise<
  (Redemption & { child_name: string })[]
> {
  const { data, error } = await supabase
    .from('reward_redemptions')
    .select('*, children!inner(name, parent_id)')
    .eq('status', 'pending')
    .order('redeemed_at', { ascending: true });
  if (error) throw error;

  // 客户端过滤：只保留属于当前家长的孩子
  return (data ?? [])
    .filter((item: any) => item.children?.parent_id === parentId)
    .map((item: any) => ({
      ...item,
      child_name: item.children?.name ?? '未知孩子',
    }));
}

// 确认兑换（家长操作）
// 说明：积分与库存在申请时已由 request_redemption 预占，此处仅做状态流转
export async function confirmRedemption(redemptionId: string): Promise<void> {
  const { error } = await supabase.rpc('confirm_redemption', {
    p_redemption_id: redemptionId,
  });
  if (error) throw error;
}

// 取消/拒绝兑换（家长操作，原子退还预占的积分与库存）
// 鉴权在 cancel_redemption RPC 内通过 auth.uid() 完成，无需客户端传 parentId
export async function cancelRedemption(redemptionId: string): Promise<number> {
  const { data, error } = await supabase.rpc('cancel_redemption', {
    p_redemption_id: redemptionId,
  });
  if (error) throw error;
  return (data?.refunded as number) ?? 0;
}

// 获取兑换历史（孩子的）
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
