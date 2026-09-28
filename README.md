# 好习惯 - Good Habit

帮助小朋友养成好习惯的 App。家长设置任务，孩子完成任务赚取星星积分，用积分兑换奖励。

## 核心功能

- **双模式界面**：家长模式管理任务/奖励，儿童模式完成任务/兑换奖励
- **任务打卡**：每个任务每天可完成一次，完成即可获得星星积分
- **积分奖励**：孩子用积分兑换家长设置的奖励（礼物）
- **海洋主题商店**：儿童模式下以海洋动物为主题的趣味商店
- **PIN 码保护**：进入儿童模式无需密码；**退出儿童模式需要验证 PIN**，
  防止孩子自行回到家长模式。验证通过后 5 分钟内不重复询问，
  切后台超过 1 分钟或重启 App 会失效。PIN 由服务端校验
  （bcrypt + 连续失败 5 次锁定 5 分钟），客户端不保存任何哈希。

## 技术栈

- **前端**：React Native + Expo (expo-router)
- **状态管理**：Zustand
- **后端**：Supabase（认证 + 数据库 + RLS 行级安全 + RPC）
- **图标**：@expo/vector-icons（Ionicons）
- **动画**：React Native Animated + Reanimated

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
| `003_task_reward_icon.sql` | `tasks.icon` / `rewards.icon` / `rewards.auto_confirm`（免确认） |
| `004_server_side_pin.sql` | PIN 校验下沉服务端（bcrypt + 服务端限流），收回 `pin_code` 读取权限 |
| `005_security_hardening.sql` | RPC 鉴权硬化：清理旧版 `complete_task`、修掉 `!= auth.uid()` 在未登录时的 NULL 绕过、收回 PUBLIC/anon 执行权限 |

> 注意 1：执行 `004` 之后客户端不能再 `select('*') FROM profiles`（`pin_code` 已不可读），
> 只能通过 `set_pin` / `verify_pin` / `pin_status` 三个 RPC 访问。
>
> 注意 2：`SECURITY DEFINER` 函数默认对 `PUBLIC` 开放，所以每个 RPC 都要显式
> `REVOKE ... FROM PUBLIC` 再 `GRANT ... TO authenticated`。`005` 负责统一收口，
> 新增 RPC 时请照做，并且**鉴权条件要写进 `WHERE`，不要写成 `IF x != auth.uid()`**——
> 未登录时 `auth.uid()` 为 NULL，`x != NULL` 的结果是 NULL，`IF` 分支不会执行，校验会被静默绕过。

### 4. 启动项目

```bash
npx expo start
```

- 按 `i` 启动 iOS 模拟器
- 按 `a` 启动 Android 模拟器
- 按 `w` 在浏览器中预览
- 用 Expo Go App 扫码在真机上预览

## 项目结构

```
├── app/                    # 页面路由（expo-router）
│   ├── (auth)/             # 登录、注册
│   ├── (parent)/           # 家长模式：首页、任务管理、奖励商店、设置
│   └── (child)/            # 儿童模式：任务打卡、海洋商店
├── src/
│   ├── components/         # 组件
│   │   ├── common/         # 通用组件（按钮、卡片、头像、图标、图标选择器）
│   │   ├── parent/         # 家长组件（PIN 弹窗）
│   │   └── child/          # 儿童组件（解锁弹窗）
│   ├── constants/          # 主题、图标注册表、默认值、海洋动物数据
│   ├── services/           # Supabase 服务层（认证、任务、积分、奖励）
│   ├── store/              # Zustand 状态（认证、儿童、模式、待确认数量）
│   └── utils/              # 工具（跨端对话框）
├── supabase/
│   ├── schema.sql          # 数据库 Schema（含表、索引、RLS、RPC）
│   └── migrations/         # 增量迁移脚本（已有项目按序执行）
└── assets/                 # 图标和启动图
```

## 图标体系

分三层，避免"所有表意都压在 emoji 上"：

| 用途 | 方案 | 原因 |
|---|---|---|
| 货币符号 | 文本字形 `★`（`POINTS_MARK`） | 可被 `color` 着色、各平台渲染一致，且与收集物「海星」的 ⭐ 明确区分 |
| 功能图标（导航/操作/状态） | `@expo/vector-icons`（Ionicons） | 跟随主题色，选中态可靠，不会在新旧系统上变成方框 |
| 童趣图形（任务/礼物/海洋动物） | 保留 emoji，无匹配时用矢量图标兜底 | 保留手绘温度；卡片同时展示名称与数值，字形降级也不影响理解 |

图标名集中在 `src/constants/icons.ts`（`APP_ICONS` / `TASK_ICONS` / `REWARD_ICONS`），
按「最长关键词优先」匹配名称，避免"整理书包"被更短的"整理"抢先匹配。
家长也可以在创建/编辑任务、礼物时用 `IconPicker` 显式指定图标（存入 `tasks.icon` / `rewards.icon`）。

## 数据库设计

| 表 | 说明 |
|---|---|
| profiles | 用户配置（PIN 的 bcrypt 哈希 + 服务端失败计数/锁定时间） |
| children | 孩子信息（关联家长，含积分） |
| tasks | 任务（关联孩子，含积分值与图标） |
| task_completions | 任务完成记录（每任务每天一次） |
| rewards | 奖励/礼物（含积分价格、库存、图标、免确认开关） |
| reward_redemptions | 奖励兑换记录（待确认/已确认/已取消，含 `points_reserved` 预占标记） |
| point_adjustments | 积分手动调整记录 |

所有涉及积分的写操作都通过 Supabase RPC 原子函数执行，确保数据一致性：

| RPC | 作用 |
|---|---|
| `complete_task` | 打卡：分值由服务端读取，按客户端时区判重 |
| `adjust_points` | 家长手动加减分（不允许扣成负数） |
| `request_redemption` | **申请即预扣积分 + 预占库存**；`auto_confirm` 的礼物直接成交 |
| `confirm_redemption` | 家长确认（仅状态流转，不重复扣分） |
| `cancel_redemption` | 家长拒绝：**原子退还预扣的积分与库存** |
| `set_pin` / `verify_pin` / `pin_status` | PIN 的设置、校验（含限流）与状态查询 |

> 为什么"申请"就要扣分：早期版本只在插入一条 pending 记录、家长确认时才扣分，
> 孩子可以同时提交多个超过余额的申请，失败被推给家长。现在申请即预占，
> 家长点「同意」时不可能再出现"积分不足"。
