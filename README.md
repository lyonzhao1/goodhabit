# 好习惯 - Good Habit

帮助小朋友养成好习惯的 App。家长设置任务，孩子完成任务赚取星星积分，用积分兑换奖励，
累计积分解锁「海洋篇 + 恐龙篇」动物图鉴。

## 1.0.2 家庭内测版

从 1.0.1 更新时，请直接安装新版安卓安装包，保留原应用。新版加入了音频播放和相册选图组件，旧安装包无法直接接收本版更新。仍用原账号登录，星星和任务沿用原有记录。

点家长首页的孩子头像就能换头像。可以选相册照片、动物贴纸或名字。照片会裁成 256×256 的小图，照片和贴纸都只在当前设备保存，换设备后需要重新选。

## 核心功能

- **双模式界面**：家长模式管理任务/奖励，儿童模式完成任务/兑换奖励
- **模式切换**：家长首页每张孩子卡片有醒目的「交给 TA 去摘星星」大按钮，一键进入儿童模式；
  退出儿童模式 = **长按右上角按钮 0.7 秒**（带进度填充反馈），一个手势完成且防孩子误触，
  不再需要 PIN 码（家长本身已登录，PIN 属于多余摩擦，已移除）
- **任务打卡**：每个任务每天可完成一次，完成即可获得星星积分；
  打卡为**乐观更新**——点击瞬间卡片完成、星星起飞，服务端确认与动画并行，失败自动回滚
- **积分奖励**：孩子用积分兑换家长设置的礼物，**兑换即时生效**（家长陪同完成，无需二次审批）
- **双积分体系**：累计星星 `total_points` 驱动图鉴解锁（永不减少）；
  可用星星 `current_points` 用于兑换。行为扣分只扣可用星星，保护图鉴进度
- **连续打卡火焰**：连续天数看得见，满 7 天 +20 加成；集齐 38 只后有终局荣誉+千星里程碑
- **兑换闭环**：家长端「兑换记录」可勾「已兑现」、10 分钟内可撤销误兑换
- **家长每周小结**：本周打卡天数/得星/兑换次数，晚饭时能具体地表扬
- **账号安全**：忘记密码邮件找回；删除孩子需手输名字；调整积分单次上限 200
- **适幼**：iPad 原生支持、打卡语音奖励、连续前台 20 分钟用眼休息提醒
- **探险图鉴**：海洋篇 20 位 + 恐龙篇 18 位朋友，共用一条解锁阶梯（0~5550）；
  每只动物有专属配色氛围、会动的形象、科普图鉴和 普通话绘本配音。听完先让孩子猜一猜，点「看答案」再揭晓
- **中班任务模板**：按能力分组（生活自理/学习启蒙/运动健康/家务/情绪社交）一键添加，
  已有任务自动跳过；另有行为扣分模板供家长使用

## 技术栈

- **前端**：React Native + Expo (expo-router)
- **状态管理**：Zustand
- **后端**：Supabase（认证 + 数据库 + RLS 行级安全 + RPC）
- **图标**：@expo/vector-icons（Ionicons + MaterialCommunityIcons）
- **动画**：React Native Reanimated（UI 线程程序化动画，零媒体资源）
- **语音**：expo-audio 播放 38 段离线配音。翻答案和录音无法播放时由 expo-speech 朗读
- **测试**：tsx + node:test（核心逻辑不变量测试，`npm test`）

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env`，填入你的 Supabase 配置：

```bash
cp .env.example .env
```

在 [Supabase 控制台](https://supabase.com/dashboard) → Settings → API 中获取：

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. 初始化数据库

**新项目**：在 Supabase SQL Editor 中执行 `supabase/schema.sql`，创建表、索引、RLS 策略和 RPC 函数。

**已有项目**：按顺序执行 `supabase/migrations/` 下的增量脚本（幂等，可重复执行）。
可以用脚本一次跑完并自动体检：

```bash
# Token 只在命令里，不要写进文件；用完可在同一页面 Revoke
SUPABASE_ACCESS_TOKEN=sbp_xxx node scripts/apply-migrations.mjs

node scripts/apply-migrations.mjs --dry-run   # 只看将执行哪些脚本
node scripts/apply-migrations.mjs --verify    # 只做只读体检，不执行迁移
```

| 脚本 | 内容 |
|---|---|
| `001_phase1_security_fixes.sql` | `complete_task` 防刷分（分值改由服务端读取）+ 时区日界线修复 |
| `002_reserve_redemption.sql` | 兑换改为「申请即预占积分与库存」，新增 `cancel_redemption` |
| `003_task_reward_icon.sql` | `tasks.icon` / `rewards.icon` / `rewards.auto_confirm`（历史字段） |
| `004_server_side_pin.sql` | PIN 校验下沉服务端（bcrypt + 限流）。**PIN 功能后来已整体移除**，此迁移保留兼容历史 |
| `005_security_hardening.sql` | RPC 鉴权硬化：清理旧版函数、修 NULL 绕过、收回 PUBLIC/anon 执行权限 |
| `006_instant_redemption.sql` | 兑换即时生效：`request_redemption` 直接落成 confirmed，历史 pending 收口 |
| `007_child_dashboard.sql` | 儿童端单请求数据面板：首页/星愿池各 3 个请求合并为 1 个 |
| `008_server_timezone.sql` | 打卡日界线改服务端权威（children.timezone），堵改时区刷分 |
| `009_fulfillment_and_undo.sql` | 兑换闭环：家长兑现勾选 mark_fulfilled + 误兑换 10 分钟撤销 undo_redemption |
| `010_streak_and_weekly.sql` | 连续打卡火焰 + 满 7 天 +20 加成 + 家长每周小结 |

> 注意 1：`SECURITY DEFINER` 函数默认对 `PUBLIC` 开放，所以每个 RPC 都要显式
> `REVOKE ... FROM PUBLIC` 再 `GRANT ... TO authenticated`。
> 新增 RPC 时请照做，并且**鉴权条件要写进 `WHERE`，不要写成 `IF x != auth.uid()`**——
> 未登录时 `auth.uid()` 为 NULL，`x != NULL` 的结果是 NULL，`IF` 分支不会执行，校验会被静默绕过。
>
> 注意 2：`profiles.pin_code` 的读取权限已收回（迁移 004），客户端不能 `select('*') FROM profiles`。

### 4. 启动项目

```bash
npm run typecheck   # 类型检查
npm test            # 核心逻辑不变量测试
npx expo start      # 开发预览（i=iOS模拟器 a=Android模拟器 w=浏览器）
```

### 5. 发布到手机（Android OTA 热更新）

```bash
npm run deploy -- "本次改了什么"
```

脚本自动执行：类型检查 → 线上端点联通检查 → 数据库体检/补迁移 → 发布 OTA。
手机上打开 App 两次即生效，无需重装。
**注意**：新增原生模块（如 expo-speech）必须重新构建 APK，OTA 无法新增原生能力。

## 项目结构

```
├── app/                    # 页面路由（expo-router）
│   ├── (auth)/             # 登录、注册
│   ├── (parent)/           # 家长模式：宝贝列表、任务、礼物、设置
│   └── (child)/            # 儿童模式：摘星星、探险图鉴、星愿池
├── src/
│   ├── components/         # 组件（通用 / 家长 / 儿童 + 程序化动画）
│   ├── constants/          # 主题、图标体系、收集物数据、任务模板、解说稿
│   ├── hooks/              # useDailyRefresh（跨天自动刷新）
│   ├── services/           # Supabase 服务层 + 数据面板缓存
│   ├── store/              # Zustand 状态（认证、儿童、模式）
│   └── utils/              # 工具（跨端对话框、版本）
├── supabase/
│   ├── schema.sql          # 数据库 Schema（含表、索引、RLS、RPC）
│   └── migrations/         # 增量迁移脚本（幂等，按序执行）
├── tests/                  # 核心逻辑不变量测试（node:test via tsx）
└── scripts/                # 迁移 / 一键部署脚本
```

## 性能设计（后端慢的对策）

实测单次 REST 往返约 0.8~1.5 秒（服务器在海外），对策有三层：

1. **请求合并**：`child_dashboard` RPC 一次返回「孩子 + 任务 + 今日完成（+ 礼物 + 兑换历史）」，
   儿童首页与星愿池各从 3 个请求降为 1 个
2. **缓存秒开**（stale-while-revalidate）：进页面先渲染 AsyncStorage 里的上次数据（零网络等待），
   后台拉最新覆盖；打卡/兑换成功后同步修补缓存。缓存带日期戳，跨天自动作废
3. **乐观打卡**：点击瞬间标记完成并播放星星飞行动画，服务端确认与动画并行，
   网络延迟被动画完全遮住；失败自动回滚卡片状态，积分永远以服务端为准

另有 GitHub Actions 每 6 小时真实查询数据库保活（免费库防暂停），
以及会话自愈（401 时自动刷新令牌重试，仍失败才引导重新登录）。

## 图标体系

分四层，各取所长：

| 用途 | 方案 | 原因 |
|---|---|---|
| 货币符号 | 文本字形 `★`（`POINTS_MARK`） | 可着色、全平台一致，与收集物「海星」⭐ 明确区分 |
| 功能图标（导航/操作/状态） | Ionicons | 跟随主题色，选中态可靠 |
| 任务 / 礼物 | **MaterialCommunityIcons 矢量 + 类别色** | 全平台渲染一致、线条风格统一；同类任务同色 |
| 收集物（动物/恐龙） | emoji + 徽章化设计（彩色圆盘/光晕） | 孩子熟悉的视觉语言，配合设计呈现 |

任务/礼物图标解析优先级：**家长显式指定 > 关键词矢量匹配（最长关键词优先）> 矢量兜底**。
存储格式：`tasks.icon` / `rewards.icon` 为文本列，`'mci:图标名'` 表示矢量，
其他非空值按 emoji 处理（历史数据与家长手选 emoji 完全兼容）。
图标名集中在 `src/constants/icons.ts`，全部经过字形表校验。

## 数据库设计

| 表 | 说明 |
|---|---|
| profiles | 用户配置（PIN 历史字段，功能已移除） |
| children | 孩子信息（关联家长，含累计/可用积分） |
| tasks | 任务（关联孩子，含积分值与图标） |
| task_completions | 任务完成记录（每任务每天一次） |
| rewards | 奖励/礼物（含积分价格、库存、图标） |
| reward_redemptions | 兑换记录（即时成交；历史 pending/cancelled 保留） |
| point_adjustments | 积分手动调整记录 |

所有涉及积分的写操作都通过 Supabase RPC 原子函数执行：

| RPC | 作用 |
|---|---|
| `complete_task` | 打卡：分值由服务端读取，按客户端时区判重 |
| `adjust_points` | 家长手动加减分（不允许扣成负数） |
| `request_redemption` | 兑换即时成交：行锁防并发 + 校验积分/库存 + 扣分减库存写记录，同一事务 |
| `child_dashboard` | 儿童端单请求数据面板（只读，归属校验写进 WHERE），附带 streak+本周小结 |
| `mark_fulfilled` / `undo_redemption` | 家长兑现勾选 / 误兑换 10 分钟内撤销退星 |
| `confirm_redemption` / `cancel_redemption` | 历史审批流函数，保留兼容（客户端已不再调用） |
| `set_pin` / `verify_pin` / `pin_status` | PIN 历史函数，保留兼容（客户端已不再调用） |