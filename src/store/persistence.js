const inTauri = () => typeof window !== 'undefined' && !!window.__TAURI__;
const isPathId = (id) => id.includes('/') || id.includes('\\');

export async function loadSettings() {
  if (inTauri()) {
    try {
      const { load } = await import('@tauri-apps/plugin-store');
      const store = await load('pony-prompt-settings.json', { autoSave: false });
      const data = await store.get('settings');
      if (data) return data;
    } catch (e) { console.warn('[persist] settings load failed', e); }
  }
  try {
    const str = localStorage.getItem('pp-settings');
    if (str) return JSON.parse(str);
  } catch {}
  return null;
}

export async function saveSettings(data) {
  if (inTauri()) {
    try {
      const { load } = await import('@tauri-apps/plugin-store');
      const store = await load('pony-prompt-settings.json', { autoSave: false });
      await store.set('settings', data);
      await store.save();
      return;
    } catch (e) { console.warn('[persist] settings save failed', e); }
  }
  try { localStorage.setItem('pp-settings', JSON.stringify(data)); } catch {}
}

export async function loadLibrary(id) {
  if (inTauri()) {
    try {
      if (isPathId(id)) {
        const { invoke } = await import('@tauri-apps/api/core');
        const str = await invoke('read_library_data', { path: id });
        if (str) return JSON.parse(str);
      } else {
        const { load } = await import('@tauri-apps/plugin-store');
        const store = await load(`pony-prompt-lib-${id}.json`, { autoSave: false });
        const data = await store.get('state');
        if (data) return data;
      }
    } catch (e) { console.warn('[persist] library load failed', e); }
  }
  try {
    const str = localStorage.getItem(`pp-lib-${id}`);
    if (str) return JSON.parse(str);
  } catch {}
  return null;
}

export async function saveLibrary(id, data) {
  if (inTauri()) {
    try {
      if (isPathId(id)) {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('write_library_data', { path: id, data: JSON.stringify(data) });
        return;
      } else {
        const { load } = await import('@tauri-apps/plugin-store');
        const store = await load(`pony-prompt-lib-${id}.json`, { autoSave: false });
        await store.set('state', data);
        await store.save();
        return;
      }
    } catch (e) { console.warn('[persist] library save failed', e); }
  }
  try { localStorage.setItem(`pp-lib-${id}`, JSON.stringify(data)); } catch {}
}