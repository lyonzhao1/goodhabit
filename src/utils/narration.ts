type Voice = { language: string; name: string; identifier: string; quality: string };

// 语言优先于音色。没有普通话时让系统按 zh-CN 选择，避免强制指定粤语。
export function chooseMandarin(voices: Voice[]) {
  let best = 0;
  let selected: string | undefined;
  for (const v of voices) {
    const locale = v.language.toLowerCase().replace(/_/g, '-');
    if (!/^(zh|cmn)(-(hans|hant))?(-(cn|sg|tw))?$/.test(locale)) continue;
    const score = (locale.endsWith('-cn') ? 10 : 1)
      + (v.quality === 'Enhanced' ? 3 : 0)
      + (/xiaoxiao|xiaoyi|tingting|婷婷|晓晓|晓伊|慧慧|meijia|female|女/i.test(v.name + v.identifier) ? 2 : 0);
    if (score > best) {
      best = score;
      selected = v.identifier;
    }
  }
  return selected;
}

// 只轻调语速和音高，让标点和停顿承担主要的语气变化。
export function delivery(line: string, index: number) {
  const question = line.endsWith('？');
  const quiet = /^(嘘|悄悄|偷偷)/.test(line);
  const surprise = line.endsWith('！') && !quiet;
  const gap = question ? 1650 : quiet ? 900 : surprise ? 550 : 700;
  const rate = quiet ? 0.82 : index === 4 ? 0.86 : surprise ? 0.96 : 0.9;
  const pitch = quiet ? 0.98 : question || surprise ? 1.03 : 1;
  const cap = Math.max(2800, line.length * 380 + 900) + gap;
  return { rate, pitch, gap, cap };
}
