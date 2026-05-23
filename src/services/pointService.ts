import { supabase, Database } from './supabase';

type PointAdjustment = Database['point_adjustments'];

// 手动调整积分（调用原子函数）
export async function adjustPoints(
  childId: string,
  parentId: string,
  points: number,
  reason: string
): Promise<void> {
  const { error } = await supabase.rpc('adjust_points', {
    p_child_id: childId,
    p_parent_id: parentId,
    p_points: points,
    p_reason: reason,
  });
  if (error) throw error;
}

// 获取积分调整历史
export async function getPointAdjustments(childId: string): Promise<PointAdjustment[]> {
  const { data, error } = await supabase
    .from('point_adjustments')
    .select('*')
    .eq('child_id', childId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data ?? [];
}
