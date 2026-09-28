import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

/**
 * 版本与 OTA 热更新信息
 *
 * 为什么需要这个文件：
 * app.json 里 version 固定是 1.0.0，runtimeVersion 又用 appVersion 策略，
 * 所以「原生包版本」永远不变 —— 光看版本号无法判断手机上跑的是哪一版代码。
 * 真正每次发版都会变的是 OTA 更新的 id 与发布时间，这里把它们读出来展示，
 * 并提供「主动拉取更新」的能力，让用户在手机上就能自行验证是否为最新。
 */

export interface VersionInfo {
  /** 原生包版本（app.json version），如 1.0.0 */
  appVersion: string;
  /** Android versionCode / iOS build number */
  buildNumber: string;
  /** OTA 运行时版本，需与服务端发布的更新一致才能收到 */
  runtimeVersion: string;
  /** 更新通道，如 preview */
  channel: string | null;
  /** 当前正在运行的 OTA 更新 id（截断为 8 位便于肉眼比对） */
  updateId: string | null;
  /** 人类可读的「这一版代码是什么时候的」 */
  updateLabel: string;
  /** true = 跑的是 APK 内置代码，尚未应用过任何热更新 */
  isEmbedded: boolean;
  /** 当前环境是否支持 OTA（web / Expo Go 下为 false） */
  otaEnabled: boolean;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 格式化为 2026-09-17 14:30（本地时区） */
export function formatDateTime(date: Date): string {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function getVersionInfo(): VersionInfo {
  const expoConfig = Constants.expoConfig;
  const appVersion = expoConfig?.version ?? Constants.nativeAppVersion ?? '未知';
  const buildNumber = Constants.nativeBuildVersion ?? '-';
  const runtimeVersion =
    (typeof expoConfig?.runtimeVersion === 'string' ? expoConfig.runtimeVersion : null) ??
    '-';

  // web 与 Expo Go 下 expo-updates 不可用，读属性可能抛错，整体包一层保护
  let channel: string | null = null;
  let updateId: string | null = null;
  let createdAt: Date | null = null;
  let isEmbedded = true;
  let otaEnabled = false;

  if (Platform.OS !== 'web') {
    try {
      otaEnabled = Updates.isEnabled;
      channel = Updates.channel;
      updateId = Updates.updateId;
      createdAt = Updates.createdAt;
      isEmbedded = Updates.isEmbeddedLaunch;
    } catch {
      otaEnabled = false;
    }
  }

  let updateLabel: string;
  if (!otaEnabled) {
    updateLabel = '开发模式（不走热更新）';
  } else if (isEmbedded) {
    updateLabel = 'APK 内置代码（未应用过热更新）';
  } else if (createdAt) {
    updateLabel = formatDateTime(createdAt);
  } else {
    updateLabel = '已应用热更新';
  }

  return {
    appVersion,
    buildNumber,
    runtimeVersion,
    channel,
    updateId: updateId ? updateId.slice(0, 8) : null,
    updateLabel,
    isEmbedded,
    otaEnabled,
  };
}

export type UpdateCheckStatus = 'up-to-date' | 'reloading' | 'unsupported' | 'error';

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
  message: string;
}

/**
 * 主动检查并立即应用更新。
 *
 * 与 app.json 里 checkAutomatically=ON_LOAD 的区别：
 * ON_LOAD 是「本次启动后台下载，下次冷启动才替换」，需要开关两次 App；
 * 这里下载完直接 reloadAsync()，点一次就进新版，也便于用户自证已更新。
 */
export async function checkAndApplyUpdate(
  onProgress?: (message: string) => void
): Promise<UpdateCheckResult> {
  if (Platform.OS === 'web') {
    return { status: 'unsupported', message: 'Web 端不支持热更新' };
  }

  let enabled = false;
  try {
    enabled = Updates.isEnabled;
  } catch {
    enabled = false;
  }
  if (!enabled) {
    return { status: 'unsupported', message: '当前环境不支持热更新（Expo Go / 开发构建）' };
  }

  try {
    onProgress?.('正在检查更新…');
    const { isAvailable, manifest } = await Updates.checkForUpdateAsync();

    if (!isAvailable) {
      return { status: 'up-to-date', message: '已经是最新版本' };
    }

    const incoming = (manifest as { id?: string } | null)?.id;

    onProgress?.('发现新版本，正在下载…');
    await Updates.fetchUpdateAsync();

    onProgress?.('下载完成，正在重启…');
    await Updates.reloadAsync();

    // reloadAsync 之后进程即重启，下面这行通常执行不到，仅作兜底返回
    return {
      status: 'reloading',
      message: incoming ? `已更新到 ${incoming.slice(0, 8)}` : '已更新到最新版本',
    };
  } catch (e: any) {
    return { status: 'error', message: e?.message ?? '检查更新失败，请确认网络后重试' };
  }
}
