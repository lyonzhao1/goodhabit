/**
 * 把 Supabase/网络的英文技术报错翻译成家长看得懂的人话。
 * 原则：不出现 Supabase/控制台/JWT 等词；告诉用户「下一步做什么」。
 * 未识别的错误给友好兜底，原文只进 console 供排查。
 */
export function humanizeAuthError(raw: unknown): string {
  const msg = raw instanceof Error ? raw.message : String(raw ?? '');
  console.warn('[auth] 原始错误：', msg);

  if (/Invalid login credentials/i.test(msg)) return '邮箱或密码不对，再检查一下吧';
  if (/Email not confirmed/i.test(msg))
    return '这个邮箱还没验证：去收件箱点一下验证链接，再回来登录';
  if (/already registered|already been registered/i.test(msg))
    return '这个邮箱已经注册过啦，直接登录就好';
  if (/Unable to validate email|invalid email/i.test(msg))
    return '邮箱格式好像不对，检查一下有没有打错';
  if (/at least 6|password.*short|weak password/i.test(msg))
    return '密码太短啦，至少 6 位，混点数字更安全';
  if (/Too many requests|rate limit/i.test(msg))
    return '操作有点频繁，等一分钟再试';
  if (/fetch failed|Failed to fetch|NetworkError|Network request failed|UnknownHostException/i.test(msg))
    return '网络没连上：检查一下 WiFi 或流量，再点重试';
  if (/timeout|timed out/i.test(msg)) return '网络有点慢，再试一次';
  if (/signups not allowed|signup.*disabled/i.test(msg))
    return '暂时不能注册新账号，请联系管理员';
  return '出了点小问题，再试一次；还不行就检查网络后重启 App';
}