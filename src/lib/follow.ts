// Callers you follow. There are no accounts, so the list lives on this device.
import { createStore, loadJson, saveJson } from './store';

const KEY = 'calledit:following:v1';
const store = createStore<{ loaded: boolean; list: string[] }>({ loaded: false, list: [] });
export const useFollowing = store.use;

let loading: Promise<void> | null = null;
export function loadFollowing(): Promise<void> {
  loading ??= loadJson<string[]>(KEY, []).then((list) => store.set({ loaded: true, list: Array.isArray(list) ? list : [] }));
  return loading;
}

export function toggleFollow(address: string) {
  const list = store.get().list;
  const next = list.includes(address) ? list.filter((a) => a !== address) : [...list, address];
  store.set({ list: next });
  void saveJson(KEY, next);
}
