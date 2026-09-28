import { Alert, Platform } from 'react-native';

/**
 * 跨端对话框工具
 *
 * 背景：react-native-web 上 Alert.alert 的多按钮回调不会触发
 * （只有第一个按钮能显示，onPress 不执行），导致 web 端
 * 「删除 / 确认兑换 / 退出登录」等操作点了没反应。
 * 所有页面统一改用这里的方法，web 端自动降级为浏览器原生对话框。
 */

const isWeb = () => Platform.OS === 'web';

function compose(title: string, message?: string): string {
  return message ? `${title}\n\n${message}` : title;
}

/** 单按钮提示（成功 / 错误 / 说明） */
export function notify(title: string, message?: string, onDismiss?: () => void): void {
  if (isWeb()) {
    if (typeof window !== 'undefined') {
      window.alert(compose(title, message));
    }
    onDismiss?.();
    return;
  }
  Alert.alert(title, message, onDismiss ? [{ text: '知道了', onPress: onDismiss }] : undefined);
}

/** 错误提示的便捷封装 */
export function notifyError(message: string, title = '操作失败'): void {
  notify(title, message);
}

/** 二次确认（取消 + 确认两个按钮） */
export function confirmAction(options: {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}): void {
  const {
    title,
    message,
    confirmText = '确定',
    cancelText = '取消',
    destructive = false,
    onConfirm,
    onCancel,
  } = options;

  if (isWeb()) {
    const ok = typeof window !== 'undefined' ? window.confirm(compose(title, message)) : true;
    if (ok) {
      onConfirm();
    } else {
      onCancel?.();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: cancelText, style: 'cancel', onPress: onCancel },
    { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}
