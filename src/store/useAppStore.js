import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { CATEGORY_COLORS } from '../utils/constants.js';
import { deleteTagImageFile } from '../utils/tagImages.js';
import { parseBooruExcel, buildRelationships } from '../utils/booru.js';
import {
  defaultSettings, emptyLibrary, seedLibrary, newActivePrompt,
  LIBRARY_KEYS, SETTINGS_KEYS, pick,
} from './defaults.js';
import { loadSettings, saveSettings, loadLibrary, saveLibrary } from './persistence.js';

// ─── Store (data only — actions live in the `actions` object below) ──────────
export const useAppStore = create(() => ({
  ...defaultSettings(),
  ...emptyLibrary(),
  // runtime-only (never persisted)
  hydrated: false,
  canUndo: false,
  canRedo: false,
  isIndexingBooru: false,
  indexedBooruTags: [],
  tagRelationships: {},
}));

const get = () => useAppStore.getState();

// ─── Undo / redo ─────────────────────────────────────────────────────────────
// Snapshots only cover library *content*. Settings, API keys, the libraries
// list and the booru index are never rewound by undo.
const UNDO_KEYS = [
  'folders', 'categories', 'prompts',
  'trashedPrompts', 'trashedCategories', 'trashedTags',
  'selectedPromptId', 'activePrompt', 'recentTags',
];
const MAX_HISTORY = 50;
let past = [];
let future = [];

const snapshot = (s) => Object.fromEntries(UNDO_KEYS.map((k) => [k, s[k]]));
const flags = () => ({ canUndo: past.length > 0, canRedo: future.length > 0 });
const clearHistory = () => { past = []; future = []; };

function applySnapshot(snap) {
  const cur = get();
  const folderOk = !cur.selectedFolderId || snap.folders.some((f) => f.id === cur.selectedFolderId);
  useAppStore.setState({
    ...snap,
    selectedFolderId: folderOk ? cur.selectedFolderId : null,
    ...flags(),
  });
}

/**
 * Single entry point for state changes.
 * `recipe` is a patch object or (state) => patch | null (null = no-op, nothing recorded).
 */
function mutate(recipe, { undoable = true } = {}) {
  const prev = get();
  const patch = typeof recipe === 'function' ? recipe(prev) : recipe;
  if (!patch) return;
  if (undoable) {
    past = [...past.slice(-(MAX_HISTORY - 1)), snapshot(prev)];
    future = [];
  }
  useAppStore.setState({ ...patch, ...flags() });
}

// Permanent deletes can't be undone (files are gone), so they wipe history.
function irreversible(recipe) {
  clearHistory();
  mutate(recipe, { undoable: false });
  useAppStore.setState(flags());
}

// ─── Autosave ────────────────────────────────────────────────────────────────
const dirty = { settings: false, library: false };
let saveTimer = null;
let suppressLibraryDirty = false; // true while we *load* a library (don't re-save what we just read)

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 500);
}

export async function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const s = get();
  if (!s.hydrated) return;
  const jobs = [];
  if (dirty.settings) {
    dirty.settings = false;
    jobs.push(saveSettings(pick(s, SETTINGS_KEYS)));
  }
  if (dirty.library && s.currentLibraryId) {
    dirty.library = false;
    jobs.push(saveLibrary(s.currentLibraryId, pick(s, LIBRARY_KEYS)));
  }
  await Promise.all(jobs);
}

function markLibraryDirty() {
  dirty.library = true;
  scheduleSave();
}

useAppStore.subscribe((s, prev) => {
  if (!prev.hydrated) return; // ignore the hydration transition itself
  let changed = false;
  if (SETTINGS_KEYS.some((k) => s[k] !== prev[k])) { dirty.settings = true; changed = true; }
  if (!suppressLibraryDirty && LIBRARY_KEYS.some((k) => s[k] !== prev[k])) { dirty.library = true; changed = true; }
  if (changed) scheduleSave();
});

// ─── Library loading helpers ─────────────────────────────────────────────────
function normalizeLibrary(data) {
  const lib = { ...emptyLibrary(), ...pick(data ?? {}, LIBRARY_KEYS) };
  lib.view = 'folder'; // never restore 'trash'/'inbox' (would leave the UI read-only)
  if (lib.selectedFolderId && !lib.folders.some((f) => f.id === lib.selectedFolderId)) {
    lib.selectedFolderId = null;
  }
  return lib;
}

function applyLibrary(id, data, extra = {}) {
  clearHistory();
  suppressLibraryDirty = true;
  try {
    useAppStore.setState({
      ...normalizeLibrary(data),
      indexedBooruTags: [],
      tagRelationships: {},
      ...extra,
      currentLibraryId: id,
      canUndo: false,
      canRedo: false,
    });
  } finally {
    suppressLibraryDirty = false;
  }
  if (get().booruTagFolder) actions.syncBooruTags();
}

function enterLibrary(id, name, path, data) {
  const libs = get().libraries;
  const libraries = libs.some((l) => l.id === id)
    ? libs
    : [...libs, { id, name, path, createdAt: Date.now() }];
  applyLibrary(id, data, { libraries });
  markLibraryDirty(); // make sure the (possibly brand-new) library file gets written
}

let hydrating = null;
export function hydrate() {
  return (hydrating ??= doHydrate());
}

async function doHydrate() {
  const saved = await loadSettings();
  const base = { ...defaultSettings(), ...pick(saved ?? {}, SETTINGS_KEYS) };
  let libraries = Array.isArray(base.libraries) ? base.libraries : [];
  let lib;
  let firstRun = false;

  if (!libraries.length) {
    firstRun = true;
    libraries = [{ id: 'default', name: 'Default', createdAt: Date.now() }];
    base.currentLibraryId = 'default';
    lib = seedLibrary();
  } else {
    if (!libraries.some((l) => l.id === base.currentLibraryId)) base.currentLibraryId = libraries[0].id;
    lib = (await loadLibrary(base.currentLibraryId)) ?? emptyLibrary();
  }

  suppressLibraryDirty = true;
  try {
    useAppStore.setState({ ...base, libraries, ...normalizeLibrary(lib), hydrated: true });
  } finally {
    suppressLibraryDirty = false;
  }
  if (firstRun) {
    dirty.settings = true;
    dirty.library = true;
    scheduleSave();
  }
  if (get().booruTagFolder) actions.syncBooruTags();
}

// ─── Small helpers ───────────────────────────────────────────────────────────
const splitTags = (str) => (str || '').split(',').map((t) => t.trim()).filter(Boolean);

function descendantIds(folders, rootId) {
  const ids = new Set([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of folders) {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) { ids.add(f.id); changed = true; }
    }
  }
  return ids;
}

function withAppendedTags(s, tags, field) {
  const target = field || s.activeField;
  const current = (s.activePrompt[target] || '').trim();
  const seen = new Set(splitTags(current).map((t) => t.toLowerCase()));
  const added = [];
  for (const raw of tags) {
    const tag = (raw || '').trim();
    if (!tag || seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    added.push(tag);
  }
  if (!added.length) return null;
  let recent = s.recentTags || [];
  for (const tag of added) {
    recent = [tag, ...recent.filter((t) => t.toLowerCase() !== tag.toLowerCase())];
  }
  const joined = added.join(', ');
  return {
    activePrompt: { ...s.activePrompt, [target]: current ? `${current}, ${joined}` : joined },
    recentTags: recent.slice(0, 20),
  };
}

let syncToken = 0;

// ─── Actions (stable object — safe in hook deps) ─────────────────────────────
export const actions = {
  // ── Navigation / active prompt ──
  selectView: (view, folderId) => mutate((s) => ({
    view,
    selectedFolderId: folderId || null,
    selectedPromptId: null,
    activePrompt: (s.selectedPromptId || (!s.activePrompt.positive && !s.activePrompt.negative))
      ? newActivePrompt()
      : s.activePrompt,
  }), { undoable: false }),

  selectPrompt: (id) => mutate((s) => {
    const p = [...s.prompts, ...s.trashedPrompts].find((x) => x.id === id);
    if (!p) return null;
    return {
      selectedPromptId: id,
      activePrompt: { title: p.title, positive: p.positive || '', negative: p.negative || '' },
    };
  }, { undoable: false }),

  newPrompt: () => mutate({ selectedPromptId: null, activePrompt: newActivePrompt() }),

  // positive/negative edits are undoable; title keystrokes are not
  updateActive: (field, value) => mutate(
    (s) => (s.activePrompt[field] === value ? null : { activePrompt: { ...s.activePrompt, [field]: value } }),
    { undoable: field !== 'title' },
  ),

  setActiveField: (field) => mutate((s) => (s.activeField === field ? null : { activeField: field }), { undoable: false }),

  appendTag: (tag, field) => mutate((s) => withAppendedTags(s, [tag], field)),
  appendTags: (tags, field) => mutate((s) => withAppendedTags(s, tags, field)), // one undo step for many tags

  removeTagFromPrompt: (field, index) => mutate((s) => {
    const tags = splitTags(s.activePrompt[field]).filter((_, i) => i !== index);
    return { activePrompt: { ...s.activePrompt, [field]: tags.join(', ') } };
  }),

  // ── Prompts + prompt trash ──
  savePrompt: () => mutate((s) => {
    const { activePrompt, selectedPromptId, selectedFolderId } = s;
    if (!activePrompt.positive.trim() && !activePrompt.negative.trim()) return null;
    if (selectedPromptId) {
      return {
        prompts: s.prompts.map((p) => (p.id === selectedPromptId ? { ...p, ...activePrompt, updatedAt: Date.now() } : p)),
      };
    }
    const p = { id: uuidv4(), folderId: selectedFolderId || null, ...activePrompt, createdAt: Date.now() };
    return { prompts: [p, ...s.prompts], selectedPromptId: p.id };
  }),

  deletePrompt: (id) => mutate((s) => {
    const p = s.prompts.find((x) => x.id === id);
    if (!p) return null;
    const wasSelected = s.selectedPromptId === id;
    return {
      prompts: s.prompts.filter((x) => x.id !== id),
      trashedPrompts: [{ ...p, deletedAt: Date.now() }, ...s.trashedPrompts],
      selectedPromptId: wasSelected ? null : s.selectedPromptId,
      activePrompt: wasSelected ? newActivePrompt() : s.activePrompt,
    };
  }),

  restorePrompt: (id) => mutate((s) => {
    const p = s.trashedPrompts.find((x) => x.id === id);
    if (!p) return null;
    const { deletedAt, ...rest } = p;
    return {
      trashedPrompts: s.trashedPrompts.filter((x) => x.id !== id),
      prompts: [{ ...rest, restoredAt: Date.now() }, ...s.prompts],
    };
  }),

  permDelete: (id) => irreversible((s) => ({
    trashedPrompts: s.trashedPrompts.filter((p) => p.id !== id),
    selectedPromptId: s.selectedPromptId === id ? null : s.selectedPromptId,
  })),

  emptyTrash: () => irreversible({ trashedPrompts: [], trashedCategories: [], trashedTags: [] }),

  autoDeleteTrash: () => mutate((s) => {
    const cutoff = Date.now() - s.autoDeleteDays * 86400000;
    const keep = (x) => (x.deletedAt || 0) > cutoff;
    const tp = s.trashedPrompts.filter(keep);
    const tc = s.trashedCategories.filter(keep);
    const tt = s.trashedTags.filter(keep);
    if (tp.length === s.trashedPrompts.length && tc.length === s.trashedCategories.length && tt.length === s.trashedTags.length) return null;
    return { trashedPrompts: tp, trashedCategories: tc, trashedTags: tt };
  }, { undoable: false }),

  setAutoDeleteDays: (days) => mutate({ autoDeleteDays: days }, { undoable: false }),

  // ── Folders ──
  addFolder: (name, icon, color, parentId) => mutate((s) => ({
    folders: [...s.folders, {
      id: uuidv4(), name, icon: icon || '📁', color: color || null,
      parentId: parentId || null, createdAt: Date.now(),
    }],
  })),

  updateFolder: (id, updates) => mutate((s) => ({
    folders: s.folders.map((f) => (f.id === id ? { ...f, ...updates } : f)),
  })),

  reorderFolders: (folders) => mutate({ folders }),

  setFolderSort: (scopeKey, by, dir) => mutate((s) => ({
    folderSortOrders: { ...s.folderSortOrders, [scopeKey]: { by, dir: dir || 'asc' } },
  }), { undoable: false }),

  deleteFolder: (id) => mutate((s) => {
    const doomed = descendantIds(s.folders, id);
    const now = Date.now();
    const gonePrompts = s.prompts.filter((p) => doomed.has(p.folderId));
    const goneCats = s.categories.filter((c) => doomed.has(c.folderId));
    return {
      folders: s.folders.filter((f) => !doomed.has(f.id)),
      categories: s.categories.filter((c) => !doomed.has(c.folderId)),
      prompts: s.prompts.filter((p) => !doomed.has(p.folderId)),
      trashedPrompts: [...gonePrompts.map((p) => ({ ...p, deletedAt: now })), ...s.trashedPrompts],
      trashedCategories: [...goneCats.map((c) => ({ ...c, deletedAt: now })), ...s.trashedCategories],
      selectedFolderId: doomed.has(s.selectedFolderId) ? null : s.selectedFolderId,
    };
  }),

  // ── Categories ──
  addCategory: (folderId, name, color) => mutate((s) => ({
    categories: [{
      id: uuidv4(), folderId, name,
      color: color || CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)],
      tags: [],
    }, ...s.categories],
  })),

  updateCategory: (id, updates) => mutate((s) => ({
    categories: s.categories.map((c) => (c.id === id ? { ...c, ...updates } : c)),
  })),

  reorderCategories: (categories) => mutate({ categories }),

  deleteCategory: (id) => mutate((s) => {
    const cat = s.categories.find((c) => c.id === id);
    if (!cat) return null;
    return {
      categories: s.categories.filter((c) => c.id !== id),
      trashedCategories: [{ ...cat, deletedAt: Date.now() }, ...s.trashedCategories],
    };
  }),

  restoreCategory: (id) => mutate((s) => {
    const cat = s.trashedCategories.find((c) => c.id === id);
    if (!cat) return null;
    const { deletedAt, ...rest } = cat;
    return {
      trashedCategories: s.trashedCategories.filter((c) => c.id !== id),
      categories: [...s.categories, { ...rest, restoredAt: Date.now() }],
    };
  }),

  permDeleteCategory: (id) => {
    const s = get();
    if (!s.trashedCategories.some((c) => c.id === id)) return;
    const prefix = `${id}::`;
    Object.entries(s.tagImageFiles).forEach(([k, fname]) => {
      if (k.startsWith(prefix)) deleteTagImageFile(fname);
    });
    irreversible((st) => ({
      trashedCategories: st.trashedCategories.filter((c) => c.id !== id),
      tagImageFiles: Object.fromEntries(Object.entries(st.tagImageFiles).filter(([k]) => !k.startsWith(prefix))),
    }));
  },

  // ── Tags ──
  addTag: (categoryId, tag) => mutate((s) => {
    const cat = s.categories.find((c) => c.id === categoryId);
    if (!cat || cat.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return null;
    return { categories: s.categories.map((c) => (c.id === categoryId ? { ...c, tags: [...c.tags, tag] } : c)) };
  }),

  removeTag: (categoryId, tag) => actions.removeTagsBulk(categoryId, [tag]),

  removeTagsBulk: (categoryId, tags) => mutate((s) => {
    const cat = s.categories.find((c) => c.id === categoryId);
    if (!cat) return null;
    const now = Date.now();
    const drop = new Set(tags);
    return {
      categories: s.categories.map((c) => (c.id === categoryId ? { ...c, tags: c.tags.filter((t) => !drop.has(t)) } : c)),
      trashedTags: [
        ...tags.map((tag, i) => ({
          id: `${categoryId}::${tag}::${now + i}`,
          tag, categoryId, categoryName: cat.name, categoryColor: cat.color, deletedAt: now,
        })),
        ...s.trashedTags,
      ],
    };
  }),

  restoreTag: (id) => mutate((s) => {
    const tt = s.trashedTags.find((t) => t.id === id);
    if (!tt) return null;
    const cat = s.categories.find((c) => c.id === tt.categoryId);
    const exists = cat?.tags.some((t) => t.toLowerCase() === tt.tag.toLowerCase());
    return {
      trashedTags: s.trashedTags.filter((t) => t.id !== id),
      categories: s.categories.map((c) => (c.id === tt.categoryId && !exists ? { ...c, tags: [...c.tags, tt.tag] } : c)),
    };
  }),

  permDeleteTag: (id) => {
    const s = get();
    const tt = s.trashedTags.find((t) => t.id === id);
    if (!tt) return;
    const key = `${tt.categoryId}::${tt.tag}`;
    if (s.tagImageFiles[key]) deleteTagImageFile(s.tagImageFiles[key]);
    irreversible((st) => {
      const files = { ...st.tagImageFiles };
      delete files[key];
      return { tagImageFiles: files, trashedTags: st.trashedTags.filter((t) => t.id !== id) };
    });
  },

  setTagImage: (categoryId, tag, filename) => {
    const key = `${categoryId}::${tag}`;
    const old = get().tagImageFiles[key];
    if (old && old !== filename) deleteTagImageFile(old);
    mutate((s) => {
      const files = { ...s.tagImageFiles };
      if (filename) files[key] = filename; else delete files[key];
      return { tagImageFiles: files };
    }, { undoable: false });
  },

  // ── Booru database ──
  setBooruFolder: async (path) => {
    if (!window.__TAURI__) return;
    const { invoke } = await import('@tauri-apps/api/core');
    const paths = await invoke('list_excel_files', { path });
    const files = paths.map((p) => ({ path: p, name: p.split(/[\\/]/).pop(), enabled: true }));
    mutate({ booruTagFolder: path, booruFiles: files }, { undoable: false });
    await actions.syncBooruTags();
  },

  reorderBooruFiles: (files) => mutate({ booruFiles: files }, { undoable: false }),

  syncBooruTags: async () => {
    const { booruTagFolder, booruFiles } = get();
    if (!booruTagFolder || !window.__TAURI__) return;
    const token = ++syncToken;
    useAppStore.setState({ isIndexingBooru: true });
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      let allTags = [];
      const enabled = booruFiles.filter((f) => f.enabled);
      for (let i = 0; i < enabled.length; i++) {
        const p = enabled[i].path.toLowerCase();
        const isJson = p.endsWith('.json');
        const isText = p.endsWith('.csv') || p.endsWith('.txt');
        const data = await invoke('read_file_binary', { path: enabled[i].path });
        if (token !== syncToken) return; // a newer sync superseded this one
        allTags = allTags.concat(parseBooruExcel(new Uint8Array(data), i, isJson, isText));
      }
      const relationships = buildRelationships(allTags);
      if (token !== syncToken) return;
      useAppStore.setState({ indexedBooruTags: allTags, tagRelationships: relationships, isIndexingBooru: false });
    } catch (e) {
      console.error('Booru sync failed', e);
      if (token === syncToken) useAppStore.setState({ isIndexingBooru: false });
    }
  },

  // ── Settings ──
  setBackupSettings: (enabled, mins) => mutate((s) => ({
    autoBackupEnabled: enabled,
    autoBackupIntervalMins: mins ?? s.autoBackupIntervalMins,
  }), { undoable: false }),
  setThemeBase: (theme) => mutate({ themeBase: theme }, { undoable: false }),
  setThemeAccent: (accent) => mutate({ themeAccent: accent }, { undoable: false }),
  setAiSettings: (settings) => mutate(pick(settings, SETTINGS_KEYS), { undoable: false }),

  // ── Backup restore ──
  restoreAll: (d) => {
    clearHistory();
    mutate((s) => ({
      folders: d.folders ?? s.folders,
      categories: d.categories ?? s.categories,
      prompts: d.prompts ?? s.prompts,
      trashedPrompts: d.trashedPrompts ?? [],
      trashedCategories: d.trashedCategories ?? [],
      trashedTags: d.trashedTags ?? [],
      tagImageFiles: d.tagImageFiles ?? {},
      selectedFolderId: null,
      selectedPromptId: null,
    }), { undoable: false });
    useAppStore.setState(flags());
  },

  // ── Libraries ──
  createLibrary: async (name) => {
    let id = uuidv4();
    let path = null;
    if (window.__TAURI__) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const picked = await invoke('pick_folder', { title: 'Select a directory for the new library' });
        if (!picked) return; // cancelled
        id = path = picked;
      } catch (e) {
        console.error('[store] Failed to pick folder', e);
      }
    }
    if (get().libraries.some((l) => l.id === id)) return actions.switchLibrary(id);
    await flushSave();
    enterLibrary(id, name, path, emptyLibrary());
  },

  openLibrary: async () => {
    if (!window.__TAURI__) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const picked = await invoke('pick_folder', { title: 'Select an existing library directory' });
      if (!picked) return;
      const exists = await invoke('check_library_exists', { path: picked });
      const name = picked.split(/[/\\]/).pop() || 'Library';
      if (!exists) {
        if (!confirm('No library data found. Create a new library here?')) return;
        await flushSave();
        enterLibrary(picked, name, picked, emptyLibrary());
        return;
      }
      const data = JSON.parse(await invoke('read_library_data', { path: picked }));
      await flushSave();
      enterLibrary(picked, name, picked, data);
    } catch (e) {
      console.error('[store] Failed to open library', e);
    }
  },

  switchLibrary: async (id) => {
    if (id === get().currentLibraryId) return;
    await flushSave(); // don't lose the last 500ms of edits
    const data = await loadLibrary(id);
    if (!data) { console.warn('[store] could not load library', id); return; }
    applyLibrary(id, data);
  },

  deleteLibrary: async (id) => {
    const { libraries, currentLibraryId } = get();
    if (libraries.length <= 1) return;
    const remaining = libraries.filter((l) => l.id !== id);
    if (id !== currentLibraryId) {
      mutate({ libraries: remaining }, { undoable: false });
      return;
    }
    await flushSave();
    const nextId = remaining[0].id;
    const data = await loadLibrary(nextId);
    if (!data) return;
    applyLibrary(nextId, data, { libraries: remaining });
  },

  // ── History ──
  undo: () => {
    if (!past.length) return;
    const cur = get();
    const prev = past[past.length - 1];
    past = past.slice(0, -1);
    future = [snapshot(cur), ...future].slice(0, MAX_HISTORY);
    applySnapshot(prev);
  },

  redo: () => {
    if (!future.length) return;
    const cur = get();
    const next = future[0];
    future = future.slice(1);
    past = [...past, snapshot(cur)].slice(-MAX_HISTORY);
    applySnapshot(next);
  },
};