import React, { useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Sticker from './Sticker';
import { COLORS } from '../../constants/theme';

const pages = [
  {
    title: '先选一件小事', tag: '家长来准备', picture: 'teddy-bear', badge: 'toothbrush', tint: '#FFE7CD',
    text: '登录后，点「添加小朋友」，选个喜欢的头像。在「任务列表」里，从每天刷牙开始吧。',
  },
  {
    title: '做到了，摘颗星', tag: '轮到小朋友', picture: 'star', badge: 'hand-wash', tint: '#CDEFE6',
    text: '家长点「去摘星星」，把手机交给孩子。洗好手、刷好牙，点一下做完的小任务，就能收下星星。',
  },
  {
    title: '星星能换什么？', tag: '一起许个愿', picture: 1, badge: 'book-open-variant', tint: '#DCEFFC',
    text: '家长在「礼物列表」里加个心愿，比如一起读绘本。孩子攒够星星，就能去「星愿池」兑换。',
    note: '累计星星还能解锁动物故事，兑换礼物不会影响图鉴进度。',
  },
];

export default function FirstGuide({ onFinish }: { onFinish: () => void }) {
  const [step, setStep] = useState(0);
  const page = pages[step];
  const last = step === pages.length - 1;
  React.useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step) setStep(step - 1);
      else onFinish();
      return true;
    });
    return () => sub.remove();
  }, [step, onFinish]);

  return (
    <SafeAreaView style={s.screen}>
      <View style={s.wrap}>
        <View style={s.row}>
          <Text style={s.label}>好习惯　{step + 1} / {pages.length}</Text>
          <Pressable accessibilityRole="button" onPress={onFinish} style={s.link}>
            <Text style={s.label}>跳过</Text>
          </Pressable>
        </View>
        <ScrollView key={step} contentContainerStyle={s.page}>
          <View style={[s.art, { backgroundColor: page.tint }]}>
            <Sticker id={page.picture} size={148} />
            <View style={s.badge}><Sticker id={page.badge} size={60} /></View>
          </View>
          <Text style={s.label}>{page.tag}</Text>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.title}>{page.title}</Text>
          <Text style={s.copy}>{page.text}</Text>
          {page.note && <Text style={s.copy}>{page.note}</Text>}
          {step === 1 && <Text style={s.copy}>想回到家长模式，长按右上角「家长」1.5 秒。</Text>}
        </ScrollView>
        <View style={s.dots}>
          {pages.map((p, i) => <View key={p.tag} style={[s.dot, step === i && s.active]} />)}
        </View>
        <View style={s.row}>
          {step > 0 && <Pressable accessibilityRole="button" onPress={() => setStep(step - 1)} style={s.link}>
            <Text style={s.label}>上一步</Text>
          </Pressable>}
          <Pressable accessibilityRole="button" onPress={last ? onFinish : () => setStep(step + 1)}
            style={({ pressed }) => [s.button, pressed && { opacity: 0.8 }]}>
            <Text style={s.action}>{last ? '开始使用' : '下一步'}</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  wrap: { flex: 1, width: '100%', maxWidth: 500, alignSelf: 'center', padding: 22 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 18 },
  link: { minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center' },
  label: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  art: { width: 196, height: 196, borderRadius: 98, alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  badge: { position: 'absolute', bottom: 0, right: -6, backgroundColor: 'white', padding: 7, borderRadius: 40 },
  title: { fontSize: 28, fontWeight: '900', color: COLORS.primaryDark, textAlign: 'center', marginTop: 10 },
  copy: { fontSize: 18, lineHeight: 29, textAlign: 'center', color: COLORS.textPrimary, marginTop: 14 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginVertical: 18 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#C0DAD3' },
  active: { width: 24, backgroundColor: COLORS.primary },
  button: { flex: 1, backgroundColor: COLORS.primary, padding: 17, borderRadius: 20 },
  action: { color: 'white', fontSize: 19, fontWeight: '800', textAlign: 'center' },
});
