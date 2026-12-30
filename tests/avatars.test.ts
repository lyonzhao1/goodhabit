import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CREATURES } from '../src/constants/collectibles';
import { createAvatarStore, squareCrop } from '../src/store/avatarStore';

function local() {
  const values = new Map<string, string>();
  return {
    values,
    async getItem(key: string) { return values.get(key) ?? null; },
    async setItem(key: string, value: string) { values.set(key, value); },
    async removeItem(key: string) { values.delete(key); },
  };
}

const photo = 'data:image/jpeg;base64,/9j/2Q==';

test('38 张贴纸和照片逐个保存后重启可读，兄妹独立，恢复姓名后清除本地图片', async () => {
  const disk = local();
  const store = createAvatarStore(disk);
  await store.getState().save('妹妹', photo);
  for (const { id } of ALL_CREATURES) {
    await store.getState().save('哥哥', id);
    const reopened = createAvatarStore(disk);
    await reopened.getState().load('哥哥');
    await reopened.getState().load('妹妹');
    assert.deepEqual(reopened.getState().choices, { 哥哥: id, 妹妹: photo });
  }
  await store.getState().save('妹妹', null);
  assert.equal(disk.values.size, 1);
  assert.equal(store.getState().choices['妹妹'], null);
  assert.equal(store.getState().choices['哥哥'], ALL_CREATURES.at(-1)!.id);
});

test('旧数据、外部网络地址和过大的图片回退到姓名，写入失败保留原头像', async () => {
  const disk = local();
  const store = createAvatarStore(disk);
  await store.getState().save('小鱼', 1);
  const [key] = disk.values.keys();
  for (const bad of ['[]', '25', 'https://example.com/pic', 'data:image/jpeg;base64,/9j/' + 'a'.repeat(300000)]) {
    disk.values.set(key, bad);
    const reopened = createAvatarStore(disk);
    await reopened.getState().load('小鱼');
    assert.equal(reopened.getState().choices['小鱼'], null);
  }
  disk.setItem = async () => { throw new Error('没有空间'); };
  await assert.rejects(store.getState().save('小鱼', photo));
  assert.equal(store.getState().choices['小鱼'], 1);
});

test('较慢的本地读取不覆盖刚保存的头像', async () => {
  const disk = local();
  let finish!: (value: string) => void;
  disk.getItem = () => new Promise(resolve => { finish = resolve; });
  const store = createAvatarStore(disk);
  const pending = store.getState().load('小鱼');
  await store.getState().save('小鱼', 2);
  finish('1');
  await pending;
  assert.equal(store.getState().choices['小鱼'], 2);
});

test('居中裁切不拉伸，不越界，兼容横图、竖图和奇数尺寸', () => {
  for (const width of [1, 150, 509, 2400]) {
    for (const height of [1, 150, 700, 2401]) {
      const crop = squareCrop(width, height);
      assert.equal(crop.width, Math.min(width, height));
      assert.equal(crop.height, crop.width);
      assert.equal(crop.originX, Math.floor((width - crop.width) / 2));
      assert.equal(crop.originY, Math.floor((height - crop.height) / 2));
    }
  }
});

test('两台设备迁移、照片和贴纸互换，清空后旧设备不能恢复旧图', async () => {
  const rows = new Map<string, string | null>();
  const cloud = {
    async read(id: string) { return rows.get(id); },
    async write(id: string, value: string | null, migrate: boolean) {
      if (!migrate || !rows.has(id)) rows.set(id, value);
    },
  };
  const a = local(), b = local();
  await createAvatarStore(a).getState().save('小鱼', photo);
  await createAvatarStore(b).getState().save('小鱼', 2);
  const first = createAvatarStore(a, cloud).getState();
  const second = createAvatarStore(b, cloud);
  await first.load('小鱼');
  await second.getState().load('小鱼');
  assert.equal(second.getState().choices['小鱼'], photo);
  await second.getState().save('小鱼', 1);
  await first.load('小鱼');
  assert.equal([...a.values.values()][0], '1');
  await first.save('小鱼', null);
  await second.getState().load('小鱼');
  assert.equal(rows.get('小鱼'), null);
  assert.equal(b.values.size, 0);
});

test('断网保留旧头像，云端保存失败不假报成功', async () => {
  const disk = local();
  await createAvatarStore(disk).getState().save('小鱼', 2);
  const fail = async () => { throw Error('离线'); };
  const store = createAvatarStore(disk, { read: fail, write: fail });
  await assert.rejects(store.getState().load('小鱼'));
  await assert.rejects(store.getState().save('小鱼', photo));
  assert.equal(store.getState().choices['小鱼'], 2);
});
