import { create } from 'zustand';
import { ALL_CREATURES } from '../constants/collectibles';

// null 表示姓名，数字是贴纸编号，字符串只允许本地 JPEG 缩略图。
export type AvatarChoice = null | number | string;

interface AvatarState {
  choices: Record<string, AvatarChoice | undefined>;
  load: (id: string) => Promise<void>;
  save: (id: string, choice: AvatarChoice) => Promise<void>;
}

interface LocalStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

function decode(raw: string | null): AvatarChoice {
  if (!raw || raw.length > 256 * 1024) return null;
  if (/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(raw)) return raw;
  return ALL_CREATURES.find(c => String(c.id) === raw)?.id ?? null;
}

// 按孩子的唯一编号保存，头像与服务端资料分开，避免把照片传到云端。
export function createAvatarStore(storage: LocalStorage) {
  const key = (id: string) => 'goodhabit-avatar:' + id;
  return create<AvatarState>((set, get) => ({
    choices: {},
    async load(id) {
      if (get().choices[id] !== undefined) return;
      const choice = decode(await storage.getItem(key(id)));
      if (get().choices[id] === undefined) {
        set(s => ({ choices: { ...s.choices, [id]: choice } }));
      }
    },
    async save(id, choice) {
      if (choice === null) {
        await storage.removeItem(key(id));
      } else {
        const raw = String(choice);
        if (decode(raw) !== choice) throw new Error('头像格式不支持');
        await storage.setItem(key(id), raw);
      }
      set(s => ({ choices: { ...s.choices, [id]: choice } }));
    },
  }));
}

export function squareCrop(width: number, height: number) {
  const side = Math.min(width, height);
  return {
    width: side, height: side,
    originX: Math.floor((width - side) / 2),
    originY: Math.floor((height - side) / 2),
  };
}
