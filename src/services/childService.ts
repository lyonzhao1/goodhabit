import { supabase, Database } from './supabase';

type Child = Database['children'];

// 获取当前用户的所有孩子
export async function getChildren(parentId: string): Promise<Child[]> {
  const { data, error } = await supabase
    .from('children')
    .select('*')
    .eq('parent_id', parentId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// 添加孩子
export async function addChild(
  parentId: string,
  name: string,
  avatarColor: string
): Promise<Child> {
  const { data, error } = await supabase
    .from('children')
    .insert({
      parent_id: parentId,
      name,
      avatar_color: avatarColor,
      // 建孩子时固定日界线时区，之后服务端以此判重（防改时区刷分）
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// 修改孩子信息
export async function updateChild(
  id: string,
  updates: { name?: string; avatar_color?: string }
): Promise<void> {
  const { error } = await supabase
    .from('children')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

// 删除孩子（同时级联删除任务、完成记录等）
export async function deleteChild(id: string): Promise<void> {
  const { error } = await supabase.from('children').delete().eq('id', id);
  if (error) throw error;
}

// 获取单个孩子（用于刷新积分）
export async function getChild(id: string): Promise<Child> {
  const { data, error } = await supabase
    .from('children')
    .select('*')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}
