import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Vibration,
} from 'react-native';
import { verifyPin } from '../../services/authService';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';

interface PinModalProps {
  visible: boolean;
  userId: string;
  title?: string;
  subtitle?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

const PIN_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

export default function PinModal({
  visible,
  userId,
  title = '请输入 PIN 码',
  subtitle = '',
  onSuccess,
  onCancel,
}: PinModalProps) {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function handleKey(key: string) {
    if (loading) return;
    setError('');

    if (key === '⌫') {
      setPin((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '') return;

    const newPin = pin + key;
    setPin(newPin);

    // 满4位自动验证
    if (newPin.length === 4) {
      checkPin(newPin);
    }
  }

  async function checkPin(enteredPin: string) {
    setLoading(true);
    try {
      const correct = await verifyPin(userId, enteredPin);
      if (correct) {
        setPin('');
        onSuccess();
      } else {
        Vibration.vibrate(400);
        setError('PIN 码错误，请重试');
        setPin('');
      }
    } catch (e) {
      setError('验证失败，请重试');
      setPin('');
    } finally {
      setLoading(false);
    }
  }

  function handleCancel() {
    setPin('');
    setError('');
    onCancel();
  }

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

          {/* 圆点指示 */}
          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[styles.dot, pin.length > i && styles.dotFilled]}
              />
            ))}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {/* 数字键盘 */}
          <View style={styles.keypad}>
            {PIN_KEYS.map((key, idx) => (
              <TouchableOpacity
                key={idx}
                style={[styles.key, key === '' && styles.keyEmpty]}
                onPress={() => handleKey(key)}
                disabled={key === '' || loading}
                activeOpacity={0.7}
              >
                <Text style={[styles.keyText, key === '⌫' && styles.keyBackspace]}>
                  {key}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={handleCancel} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>取消</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xxl,
    alignItems: 'center',
  },
  title: {
    fontSize: FONTS.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: FONTS.small,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginVertical: SPACING.lg,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.primary,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: COLORS.primary,
  },
  error: {
    color: COLORS.danger,
    fontSize: FONTS.small,
    marginBottom: SPACING.sm,
  },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 280,
    gap: 12,
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  key: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyEmpty: {
    backgroundColor: 'transparent',
  },
  keyText: {
    fontSize: 28,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  keyBackspace: {
    fontSize: 22,
    color: COLORS.textSecondary,
  },
  cancelBtn: {
    marginTop: SPACING.sm,
    padding: SPACING.sm,
  },
  cancelText: {
    color: COLORS.danger,
    fontSize: FONTS.regular,
    fontWeight: '600',
  },
});
