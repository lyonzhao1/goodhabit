# 好习惯 · Good Habit

给幼儿园家庭用的习惯打卡应用。家长和孩子共用一台设备，家长设定任务和心愿，孩子完成任务后摘星星、兑换礼物，逐步认识 20 位海洋伙伴和 18 位史前伙伴。

**安卓使用内部安装包，苹果端采用 PWA（渐进式网页应用）。** 安卓已发布家庭内测版。苹果端用 Safari 打开[好习惯网页版](https://lyonzhao1.github.io/goodhabit/)。维护者可先读[项目记忆](PROJECT_MEMORY.md)，了解设计取舍、线上故障和验证方法。

## 上手体验

1. 家长使用邮箱注册或登录，点「添加小朋友」。可选姓名、动物贴纸或相册照片作为头像。
2. 在「任务列表」设置例如刷牙、收拾玩具等任务。在「礼物列表」约定可以兑换的心愿，例如一起读绘本。
3. 回到「宝贝列表」，点「去摘星星」交给孩子。每项任务每天打卡一次。长按右上角「家长」**1.5 秒**返回家长模式。
4. 孩子在「探险图鉴」里听故事、猜答案，在「星愿池」兑换心愿。家长可在兑换记录中标记兑现，误兑换可在 10 分钟内撤销。

首次引导按本机安装记录判断。首次展示就会记住，看完、跳过或中途退出后都不再展示。已有登录或使用记录的家庭升级时会跳过。清除应用数据或更换浏览器存储环境后可能重新出现。

## 从零运行

使用 Node.js 22、npm 和 Git。项目基于 Expo SDK 56、React Native、Expo Router、TypeScript、Zustand 和 Supabase。当前绘本版位于 `design/picture-book` 分支，需要仓库读取权限。

```bash
git clone --branch design/picture-book https://github.com/lyonzhao1/goodhabit.git
cd goodhabit
npm ci
npm run typecheck
npm test
```

类型检查和自动化测试不需要连接真实家庭的数据库。首次启动前，按下面的步骤接入独立开发环境。

### 1. 连接自己的 Supabase 项目

在 Supabase 创建测试项目，启用邮箱密码登录。复制环境变量模板，已有 `.env` 时直接编辑。

```bash
cp -n .env.example .env
```

| 变量 | 用途 |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | 测试项目的完整地址，例如 `https://项目编号.supabase.co` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | 同一项目的客户端 anon key |
| `SUPABASE_ACCESS_TOKEN` | 仅管理脚本需要。通过进程环境或本机 `.env.deploy` 提供 |

**注意项目隔离。** [客户端配置](src/services/supabase.ts)在缺少环境变量时会读取 [app.json](app.json) 的原项目配置。两个公开变量都要填写，修改后重启开发服务。管理令牌和 service role 密钥不能写入客户端、截图或提交记录。派生项目还要替换或关闭[定时保活任务](.github/workflows/keep-supabase-alive.yml)，其中单独配置了原项目地址和公开凭据。

### 2. 初始化或升级数据库

- **空项目**在 Supabase SQL Editor 执行一次 [schema.sql](supabase/schema.sql)。脚本依赖 Supabase Auth、数据库角色和 pgcrypto。当前快照包含星愿池修复。
- **已有项目**先备份并核对已执行的迁移，再按编号补齐[缺失脚本](supabase/migrations)。不要在已有数据的库上重复初始化。下例只适用于已经完成 001 至 011 的项目。

```bash
npm run db:migrate -- --dry-run
npm run db:check
npm run db:migrate -- --only 012
npm run db:check
```

预览脚本列表也需要有效格式的项目 URL。其余三条需要管理令牌。脚本按文件选取迁移，不会自动替你确认哪些已经执行。结构检查后还要用测试账号走一次星愿池，验证查询能返回礼物和兑换历史。

找回密码需配置允许的回跳地址和恢复邮件模板。[重置页](app/(auth)/reset-password.tsx)读取 `token_hash` 和 `type=recovery`，原生示例为 `goodhabit://reset-password?token_hash={{ .TokenHash }}&type=recovery`。Web 部署使用实际 HTTPS 域名和相同路径、参数。

### 3. 启动与验证

```bash
npm run web
# 或启动 Expo 开发服务
npm start
# 本地已有 Android SDK 和设备或模拟器时
npm run android
```

首次测试用虚构家庭资料。建议创建两个孩子、一项 10 星任务和一个 10 星礼物。第一个孩子打卡后兑换，检查可用星星归零、累计星星仍为 10，另一个孩子没有变化。再检查撤销、重复打卡、切换家长模式和重启恢复。

## 苹果端采用 PWA

iPhone 和 iPad 复用现有 Web 页面与 Supabase 账号体系。当前交付路线是通过 Safari 安装到主屏幕，无需为这条路线制作 IPA 或走 TestFlight。

用 Safari 打开[好习惯](https://lyonzhao1.github.io/goodhabit/)，点「共享」→「添加到主屏幕」，如有「作为网页 App 打开」选项则开启，再点「添加」。建议先添加，再从桌面打开并登录。[苹果官方操作说明](https://support.apple.com/zh-cn/guide/iphone/iph42ab2f3a7/ios)

网站由 GitHub Pages 从 `gh-pages` 分支根目录发布。首次从旧 Expo 网址迁移时，重新添加主屏幕图标并用原账号登录。新域名无法读取旧域名的本地数据。若头像仅存在旧 Expo 站点，需要在新版重选。

在仓库根目录执行以下命令更新网站。专用临时目录仅用于发布，避免覆盖开发文件。保留 `.nojekyll` 以便加载 `_expo` 目录。

```bash
set -e
npm run build:web -- --pages
git fetch origin gh-pages
site=$(mktemp -d)
git worktree add --detach "$site" origin/gh-pages
rsync -a --delete --exclude=.git web-build/ "$site/"
git -C "$site" add -A
git -C "$site" commit -m "更新好习惯网页版"
git -C "$site" push origin HEAD:gh-pages
git worktree remove "$site"
```

原站保留作备用。直接执行 `npm run build:web` 生成根目录版本，不能混用两个站点的产物。

- 每次发布检查首页、登录和重置密码页能直接刷新，并检查主屏幕图标和应用清单。安卓热更新不会更新网站。
- 网站只主动缓存静态资源，离线时显示提示。打卡、兑换和播放故事需要联网。照片和首次引导记录保存在设备上，Safari 和主屏幕可能各自保存一份。
- 真机回归覆盖首次引导、登录保持、照片裁剪、长按返回、底部安全区以及音频播放、暂停与重播。

## 开发入口

| 改动 | 先看这里 |
| --- | --- |
| 启动、登录、一次性引导 | [根布局](app/_layout.tsx)、[绘本引导](src/components/common/FirstGuide.tsx)、[认证服务](src/services/authService.ts) |
| 家长和孩子首页 | [家长页](app/(parent)/index.tsx)、[儿童页](app/(child)/index.tsx)、[儿童导航](app/(child)/_layout.tsx) |
| 照片和贴纸 | [头像选择](src/components/common/AvatarPicker.tsx)、[头像存储](src/store/avatarStore.ts)、[贴纸映射](src/components/common/Sticker.tsx) |
| 星愿池与积分 | [星愿池](app/(child)/shop.tsx)、[面板加载](src/services/dashboardService.ts)、[礼物和兑换](src/services/rewardService.ts) |
| 图鉴与故事 | [收集规则](src/constants/collectibles.ts)、[文案和答案](src/constants/introScripts.ts)、[音频和字幕时间](src/constants/recordings.ts)、[播放器](src/components/child/IntroMovie.tsx) |
| 测试与发布 | [测试目录](tests)、[自动检查](.github/workflows/ci.yml)、[构建配置](eas.json)、[发布脚本](scripts/deploy.mjs) |

### 数据约定

- `profiles` 和 `children` 对应家长、孩子。服务端按孩子所属家长校验访问权限。儿童模式的长按操作只防误触。
- `tasks` 和 `task_completions` 记录任务与打卡。服务端按孩子档案时区判定日期。连续打卡、每周小结见[迁移 010](supabase/migrations/010_streak_and_weekly.sql)。
- `children.total_points` 驱动图鉴解锁，`current_points` 用于兑换。打卡走 `complete_task`，调分走 `adjust_points`，调整记录在 `point_adjustments`。
- `rewards` 和 `reward_redemptions` 记录库存和兑换。使用 `request_redemption` 同时校验并扣减积分、库存。兑现和撤销分别走 `mark_fulfilled`、`undo_redemption`。禁止用界面缓存直接改余额。
- 头像底色随孩子档案保存。贴纸编号或 256×256 JPEG 缩略图保存在 Supabase 的私有头像表中，按家庭隔离。请先应用[迁移 013](supabase/migrations/013_child_avatars.sql)。先在保留头像的设备上打开新版，进入孩子页面即可补传。云端已有记录时以云端为准。另一台设备重新进入该页即可刷新。恢复姓名保留空值，防止旧设备补传。删除档案时级联清除云端记录，并清理操作设备上的缓存。
- 首页读取 `child_dashboard`。星愿池先读取基础面板，再并行查询有效礼物和最近 30 条兑换记录。两种缓存分开，当天有效。旧客户端仍会请求合并结果，需保留[迁移 012](supabase/migrations/012_shop_jsonb.sql)的兼容性。

### 增加一位动物伙伴

1. 在海洋或恐龙数据中分配唯一编号，检查两篇共用的积分阶梯。现有编号为 1–20 和 101–118。
2. 放入 `assets/friends/<编号>.png` 并在贴纸映射中静态注册。图标优先使用匹配贴纸，保留矢量和历史图标的兼容显示。
3. 编写五句短文和答案，突出一个能看见或模仿的特点。按编号加入 `assets/stories/<编号>.mp3` 和四个字幕切换时间。检查 `INTRO_EDITION` 与 `RECORDING_EDITION`。版本不一致时播放器会改用设备朗读。
4. 同步更新数量、阈值和测试预期。实听动物名和多音字，验证字幕、停顿、揭晓答案、重播和切换时旧音频停止。翻答案由设备朗读。

## 安卓内部发布

当前家庭版使用 `preview` 渠道，应用版本 1.0.2，内置引导的安卓安装包编号为 3。版本以 [app.json](app.json) 为准。派生项目需先绑定自己的 EAS 项目，核对包名、项目 ID、更新地址和构建环境，避免发布到原家庭渠道。

```bash
npm run typecheck
npm test
npx eas-cli whoami
npx eas-cli project:info
```

确认目标后，根据改动选择一条发布路径。

```bash
# 仅更新兼容的安卓代码和资源
npx eas-cli update --branch preview --platform android --environment preview --message "本次更新说明"

# 需要新的安卓安装包
npx eas-cli build --profile preview --platform android
```

新增原生组件时，按 `appVersion` 策略调整运行时版本，递增安卓 `versionCode` 并重新构建。需要首次启动就可用的功能也应随安装包交付。热更新通常在后台下载，下一次冷启动生效。核对分支、渠道、运行时版本和实际设备界面，不能只看发布成功提示。

仓库另有 `npm run deploy -- "说明"`。它可能在数据库检查失败时执行迁移，且默认没有限定安卓平台。使用前阅读脚本并确认目标环境。不要把它当作本地预览命令。

## 排障速查

| 表现 | 检查顺序 |
| --- | --- |
| 只有星愿池失败 | 记下时间，查 Supabase 的 Postgres 和 API Gateway 日志，检查旧版合并查询、礼物和兑换历史。具体案例见[项目记忆](PROJECT_MEMORY.md)。 |
| 手机仍显示旧提示 | 核对安装包、更新渠道与运行时，区分已发布、已下载、已生效。不要先卸载，卸载可能清除本机头像。 |
| 语音突然换成系统声 | 查文稿和录音版本、资源路径、播放失败和设备朗读回退。答案本来就用系统声。 |
| 新装测试看不到引导 | 用隔离的浏览器资料或新模拟器，检查引导、上次登录邮箱和模式记录。不要清空真实家庭设备。 |

代码许可见 [LICENSE](LICENSE)。
