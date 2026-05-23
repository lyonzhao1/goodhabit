# 好习惯 - Good Habit

帮助小朋友养成好习惯的 App。家长设置任务，孩子完成任务赚取星星积分，用积分兑换奖励。

## 核心功能

- **双模式界面**：家长模式管理任务/奖励，儿童模式完成任务/兑换奖励
- **任务打卡**：每个任务每天可完成一次，完成即可获得星星积分
- **积分奖励**：孩子用积分兑换家长设置的奖励（礼物）
- **海洋主题商店**：儿童模式下以海洋动物为主题的趣味商店
- **PIN 码保护**：从儿童模式切换到家长模式需要输入 PIN 码

## 技术栈

- **前端**：React Native + Expo (expo-router)
- **状态管理**：Zustand
- **后端**：Supabase（认证 + 数据库 + RLS 行级安全）
- **动画**：Reanimated + Lottie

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

在 Supabase SQL Editor 中执行 `supabase/schema.sql`，创建表、索引、RLS 策略和 RPC 函数。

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
│   │   ├── common/         # 通用组件（按钮、卡片、头像、积分徽章）
│   │   ├── parent/         # 家长组件（PIN 弹窗）
│   │   └── child/          # 儿童组件（解锁弹窗）
│   ├── constants/          # 主题、默认值、海洋动物数据
│   ├── services/           # Supabase 服务层（认证、任务、积分、奖励）
│   └── store/              # Zustand 状态（认证、儿童、模式切换）
├── supabase/
│   └── schema.sql          # 数据库 Schema（含表、索引、RLS、RPC）
└── assets/                 # 图标和启动图
```

## 数据库设计

| 表 | 说明 |
|---|---|
| profiles | 用户配置（含 PIN 码） |
| children | 孩子信息（关联家长，含积分） |
| tasks | 任务（关联孩子，含积分值） |
| task_completions | 任务完成记录（每任务每天一次） |
| rewards | 奖励/礼物（含积分价格和库存） |
| reward_redemptions | 奖励兑换记录（待确认/已确认/已取消） |
| point_adjustments | 积分手动调整记录 |

所有数据操作通过 Supabase RPC 原子函数（`complete_task`、`adjust_points`、`confirm_redemption`）执行，确保数据一致性。
