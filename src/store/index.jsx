import { useEffect, useMemo } from 'react';
import { useAppStore, actions, hydrate, flushSave } from './useAppStore.js';

// Re-exports so existing imports keep working
export { FOLDER_COLOR_OPTIONS, FOLDER_ICONS, CATEGORY_COLORS } from '../utils/constants.js';
export {
  saveTagImageFile, loadTagImageUrl, deleteTagImageFile, makeImageFilename,
} from '../utils/tagImages.js';
export { useAppStore, actions };

/**
 * Backwards-compatible hook. Subscribes to the whole store (same render
 * behaviour as before), but `actions`/`undo`/`redo` are now stable.
 * New code should prefer: useAppStore((s) => s.something)
 */
export function useStore() {
  const state = useAppStore();

  const visiblePrompts = useMemo(() => {
    if (state.view === 'trash') return state.trashedPrompts;
    if (state.view === 'folder' && state.selectedFolderId) {
      return state.prompts.filter((p) => p.folderId === state.selectedFolderId);
    }
    return state.prompts;
  }, [state.view, state.selectedFolderId, state.prompts, state.trashedPrompts]);

  const visibleCategories = useMemo(() => {
    if (state.view === 'folder' && state.selectedFolderId) {
      return state.categories.filter((c) => c.folderId === state.selectedFolderId);
    }
    return state.categories;
  }, [state.view, state.selectedFolderId, state.categories]);

  const totalTrashCount =
    state.trashedPrompts.length + state.trashedCategories.length + state.trashedTags.length;

  return {
    state,
    actions,
    undo: actions.undo,
    redo: actions.redo,
    canUndo: state.canUndo,
    canRedo: state.canRedo,
    visiblePrompts,
    visibleCategories,
    totalTrashCount,
  };
}

/** Hydrates the store and wires app-lifetime services. Renders children once ready. */
export function StoreProvider({ children }) {
  const hydrated = useAppStore((s) => s.hydrated);

  useEffect(() => { hydrate(); }, []);

  // Hourly trash cleanup (after hydration, not before)
  useEffect(() => {
    if (!hydrated) return;
    actions.autoDeleteTrash();
    const iv = setInterval(actions.autoDeleteTrash, 60 * 60 * 1000);
    return () => clearInterval(iv);
  }, [hydrated]);

  // Best-effort flush when the window is hidden / closing
  useEffect(() => {
    const flush = () => { flushSave(); };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Global undo/redo (inputs keep native text undo)
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); actions.undo(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); actions.redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!hydrated) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: '#0d0f12', color: '#666', fontSize: 13,
      }}>
        Loading…
      </div>
    );
  }
  return <>{children}</>;
}