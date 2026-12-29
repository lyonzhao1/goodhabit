import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as Updates from 'expo-updates';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * 全局崩溃保护罩：任何渲染期异常不再白屏，
 * 给孩子/家长一个说人话的「出错了」界面和两条恢复路径。
 * 开发构建下 expo 会弹 LogBox，这里兜的是生产构建。
 */
export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('[ErrorBoundary]', error);
  }

  /** 软重试：清掉错误状态重新渲染子树 */
  handleRetry = () => {
    this.setState({ hasError: false });
  };

  /** 硬重启：重新加载 App（OTA 运行时可用） */
  handleReload = () => {
    Updates.reloadAsync().catch(() => {
      this.setState({ hasError: false });
    });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <View style={styles.wrap}>
        <Text style={styles.emoji}>🌙</Text>
        <Text style={styles.title}>哎呀，App 打了个盹</Text>
        <Text style={styles.desc}>不是你的错，星星都好好的。{'\n'}点下面任意一个按钮就能回来。</Text>
        <TouchableOpacity style={styles.btn} onPress={this.handleRetry} accessibilityRole="button">
          <Text style={styles.btnText}>再试一次</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnGhost} onPress={this.handleReload} accessibilityRole="button">
          <Text style={styles.btnGhostText}>重新打开 App</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: SPACING.sm,
  },
  emoji: { fontSize: 56 },
  title: { fontSize: FONTS.h3, fontWeight: '800', color: COLORS.textPrimary },
  desc: {
    fontSize: FONTS.small,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.md,
  },
  btn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    width: '100%',
    alignItems: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: FONTS.body, fontWeight: '800' },
  btnGhost: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: '100%',
    alignItems: 'center',
  },
  btnGhostText: { color: COLORS.textSecondary, fontSize: FONTS.small, fontWeight: '700' },
});