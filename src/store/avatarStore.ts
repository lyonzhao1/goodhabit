import { create } from 'zustand';
import { ALL_CREATURES } from '../constants/collectibles';

// null 表示姓名，数字是贴纸编号，字符串只允许 JPEG 缩略图。
export type AvatarChoice = null | number | string;

interface AvatarState {
  choices: Record<string, AvatarChoice | undefined>;
  clearLocal: (id: string) => Promise<void>;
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

export interface AvatarCloud {
  read(id: string): Promise<string | null | undefined>;
  write(id: string, value: string | null, migrate: boolean): Promise<void>;
}

export function createAvatarStore(storage: LocalStorage, cloud?: AvatarCloud) {
  const key = (id: string) => 'goodhabit-avatar:' + id;
  const versions = new Map<string, number>();
  const pending = new Map<string, Promise<void>>();
  const advance = (id: string) => {
    versions.set(id, (versions.get(id) ?? 0) + 1);
    pending.delete(id);
  };
  const cache = (id: string, raw: string | null) =>
    raw === null ? storage.removeItem(key(id)) : storage.setItem(key(id), raw);

  return create<AvatarState>((set, get) => {
    const show = (id: string, choice: AvatarChoice) =>
      set(s => ({ choices: { ...s.choices, [id]: choice } }));

    async function refresh(id: string) {
      const version = versions.get(id);
      const current = () => versions.get(id) === version;
      if (get().choices[id] === undefined) {
        const local = decode(await storage.getItem(key(id)).catch(() => null));
        if (!current()) return;
        show(id, local);
      }
      if (!cloud) return;
      let raw = await cloud.read(id);
      if (!current()) return;
      const local = get().choices[id];
      // 空值代表已恢复姓名。只有从未同步的档案才补传，冲突时读取胜出的记录。
      if (raw === undefined && local != null) {
        await cloud.write(id, String(local), true);
        raw = await cloud.read(id);
      }
      if (!current() || raw === undefined) return;
      const choice = decode(raw);
      if (choice === local) return;
      show(id, choice);
      await cache(id, choice === null ? null : String(choice)).catch(() => undefined);
    }

    return {
      choices: {},
      load(id) {
        const active = pending.get(id);
        if (active) return active;
        const task = refresh(id).finally(() => {
          if (pending.get(id) === task) pending.delete(id);
        });
        pending.set(id, task);
        return task;
      },
      async save(id, choice) {
        const raw = choice === null ? null : String(choice);
        if (decode(raw) !== choice) throw new Error('头像格式不支持');
        advance(id);
        if (cloud) {
          await cloud.write(id, raw, false);
          advance(id);
          show(id, choice);
          await cache(id, raw).catch(() => undefined);
        } else {
          await cache(id, raw);
          show(id, choice);
        }
      },
      async clearLocal(id) {
        advance(id);
        show(id, null);
        await cache(id, null);
      },
    };
  });
}

export function squareCrop(width: number, height: number) {
  const side = Math.min(width, height);
  return {
    width: side, height: side,
    originX: Math.floor((width - side) / 2),
    originY: Math.floor((height - side) / 2),
  };
}
