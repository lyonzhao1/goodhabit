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
  stock: number = -1
): Promise<Reward> {
  const { data, error } = await supabase
    .from('rewards')
    .insert({ parent_id: parentId, name, points_cost: pointsCost, stock })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// 修改礼物
export async function updateReward(
  id: string,
  updates: { name?: string; points_cost?: number; stock?: number; is_active?: boolean }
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
// 注意：积分和库存校验在 confirm_redemption RPC 中原子执行
export async function redeemReward(
  rewardId: string,
  childId: string,
  rewardName: string,
  pointsCost: number
): Promise<void> {
  const { error } = await supabase.from('reward_redemptions').insert({
    reward_id: rewardId,
    child_id: childId,
    reward_name: rewardName,
    points_spent: pointsCost,
    status: 'pending',
  });
  if (error) throw error;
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

// 确认兑换（家长操作，原子扣除积分）
export async function confirmRedemption(redemptionId: string): Promise<void> {
  const { error } = await supabase.rpc('confirm_redemption', {
    p_redemption_id: redemptionId,
  });
  if (error) throw error;
}

// 取消兑换（仅限家长操作自己孩子的兑换）
export async function cancelRedemption(redemptionId: string, parentId: string): Promise<void> {
  // 先验证该兑换记录属于当前家长的孩子
  const { data: redemption, error: fetchError } = await supabase
    .from('reward_redemptions')
    .select('child_id, children!inner(parent_id)')
    .eq('id', redemptionId)
    .single();

  if (fetchError) throw fetchError;
  if ((redemption as any)?.children?.parent_id !== parentId) {
    throw new Error('无权限取消该兑换');
  }

  const { error } = await supabase
    .from('reward_redemptions')
    .update({ status: 'cancelled' })
    .eq('id', redemptionId)
    .eq('status', 'pending'); // 只能取消 pending 状态的

  if (error) throw error;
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
