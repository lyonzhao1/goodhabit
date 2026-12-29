import { createIconSet } from '@expo/vector-icons';
import { DINO_GLYPHS } from '../../constants/dinoGlyphs';
import font from '../../../assets/fonts/DinoIcons.ttf';

/**
 * 恐龙 + 海马专属矢量图标字体。
 *
 * 为什么自造字体：Unicode 只有 🦕🦖 两个恐龙 emoji，
 * 用别的动物 emoji 凑数会「名字和形象对不上」。
 * 自造剪影字形后：名字与形象一一对应、全平台渲染一致、
 * 可着色、任意尺寸清晰，且字体是纯 JS 资产，可随 OTA 热更新。
 *
 * 字形由 scripts/build-dino-font.mjs 生成（含预览校验图）。
 */
const DinoIcons = createIconSet(DINO_GLYPHS, 'DinoIcons', font);

export default DinoIcons;