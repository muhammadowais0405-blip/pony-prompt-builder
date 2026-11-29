export const CATEGORY_COLORS = ['cat-blue','cat-violet','cat-emerald','cat-amber','cat-rose','cat-cyan','cat-orange','cat-pink','cat-lime','cat-indigo'];

export const FOLDER_COLOR_OPTIONS = [
  { id: 'default', hex: null,       label: 'Default' },
  { id: 'blue',    hex: '#3b82f6',  label: 'Blue' },
  { id: 'violet',  hex: '#8b5cf6',  label: 'Violet' },
  { id: 'emerald', hex: '#10b981',  label: 'Emerald' },
  { id: 'amber',   hex: '#f59e0b',  label: 'Amber' },
  { id: 'rose',    hex: '#f43f5e',  label: 'Rose' },
  { id: 'cyan',    hex: '#06b6d4',  label: 'Cyan' },
  { id: 'orange',  hex: '#f97316',  label: 'Orange' },
  { id: 'pink',    hex: '#ec4899',  label: 'Pink' },
];

export const FOLDER_ICONS = [
  '📁','📂','🗂','💼','🎨','⚡','🔮','🌟','🎭','🎯',
  '🚀','🌿','🔧','💡','🏆','🎪','🌈','🦋','🔑','🎵',
  '🧩','🎲','🔬','🌍','🏔','🦄','🎬','📸','🖌','✨',
  '👤','🌄','⚙️','📦','🗃','🖼','🌺','💎','🎀','🔐',
];
export const CATEGORY_COLOR_HEX = {
  'cat-blue': '#3b82f6', 'cat-violet': '#8b5cf6', 'cat-emerald': '#10b981',
  'cat-amber': '#f59e0b', 'cat-rose': '#f43f5e', 'cat-cyan': '#06b6d4',
  'cat-orange': '#f97316', 'cat-pink': '#ec4899', 'cat-lime': '#84cc16',
  'cat-indigo': '#6366f1',
};
export const categoryHex = (id) => CATEGORY_COLOR_HEX[id] || '#3b82f6';