import { supabase, Database } from './supabase';

type Task = Database['tasks'];
type TaskCompletion = Database['task_completions'];

// 获取孩子的所有任务
export async function getTasks(childId: string): Promise<Task[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('child_id', childId)
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// 获取今日完成的任务ID列表
export async function getTodayCompletions(childId: string): Promise<string[]> {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const { data, error } = await supabase
    .from('task_completions')
    .select('task_id')
    .eq('child_id', childId)
    .eq('completed_at', today);
  if (error) throw error;
  return (data ?? []).map((c) => c.task_id);
}

// 添加任务
export async function addTask(
  childId: string,
  name: string,
  points: number
): Promise<Task> {
  // 获取当前最大排序值
  const { data: existing } = await supabase
    .from('tasks')
    .select('sort_order')
    .eq('child_id', childId)
    .order('sort_order', { ascending: false })
    .limit(1);

  const sortOrder = existing && existing.length > 0 ? existing[0].sort_order + 1 : 0;

  const { data, error } = await supabase
    .from('tasks')
    .insert({ child_id: childId, name, points, sort_order: sortOrder })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// 修改任务
export async function updateTask(
  id: string,
  updates: { name?: string; points?: number; is_active?: boolean }
): Promise<void> {
  const { error } = await supabase.from('tasks').update(updates).eq('id', id);
  if (error) throw error;
}

// 删除任务
export async function deleteTask(id: string): Promise<void> {
  const { error } = await supabase.from('tasks').delete().eq('id', id);
  if (error) throw error;
}

// 完成任务（调用原子函数，同时记录完成+更新积分）
export async function completeTask(
  taskId: string,
  childId: string,
  points: number
): Promise<void> {
  const { error } = await supabase.rpc('complete_task', {
    p_task_id: taskId,
    p_child_id: childId,
    p_points: points,
  });
  if (error) throw error;
}

// 获取完成历史（按日期分组）
export async function getCompletionHistory(
  childId: string,
  limit = 30
): Promise<(TaskCompletion & { task_name: string })[]> {
  const { data, error } = await supabase
    .from('task_completions')
    .select('*, tasks(name)')
    .eq('child_id', childId)
    .order('completed_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((item: any) => ({
    ...item,
    task_name: item.tasks?.name ?? '已删除的任务',
  }));
}
