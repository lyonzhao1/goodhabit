import { supabase, Database } from './supabase';

type Task = Database['tasks'];
type TaskCompletion = Database['task_completions'];

// 获取本地今日日期（YYYY-MM-DD，按设备时区，月日补零）
export function getLocalToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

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
  const today = getLocalToday(); // 本地日期 YYYY-MM-DD（设备时区）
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
  points: number,
  icon?: string | null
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
    .insert({ child_id: childId, name, points, icon: icon ?? null, sort_order: sortOrder })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// 修改任务
export async function updateTask(
  id: string,
  updates: { name?: string; points?: number; is_active?: boolean; icon?: string | null }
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
// 分值由服务端从任务表读取，打卡日期由服务端按设备时区计算
export async function completeTask(
  taskId: string,
  childId: string
): Promise<{ success: boolean; points: number; date: string; streak?: number; bonus?: number }> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data, error } = await supabase.rpc('complete_task', {
    p_task_id: taskId,
    p_child_id: childId,
    p_timezone: tz,
  });
  if (error) throw error;
  return data as { success: boolean; points: number; date: string; streak?: number; bonus?: number };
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
