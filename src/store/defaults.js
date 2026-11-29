export const SETTINGS_KEYS = [
  'libraries',
  'currentLibraryId',
  'themeBase',
  'themeAccent',
  'autoBackupEnabled',
  'autoBackupIntervalMins',
  'aiProvider',
  'aiApiKey',
  'aiBaseUrl',
  'aiModel',
  'aiStreaming',
  'aiCustomInstructions',
  'aiTemperature',
  'aiTopP',
  'aiTopK',
  'aiUseProxy',
];

export const defaultSettings = () => ({
  libraries: [],
  currentLibraryId: '',
  themeBase: 'auto',
  themeAccent: '#3b82f6',
  autoBackupEnabled: false,
  autoBackupIntervalMins: 60,
  aiProvider: 'openai',
  aiApiKey: '',
  aiBaseUrl: '',
  aiModel: '',
  aiStreaming: true,
  aiCustomInstructions:
    'You are an expert AI prompt engineer. Help me create detailed, high-quality prompts.',
  aiTemperature: 1.0,
  aiTopP: 1.0,
  aiTopK: 0,
  aiUseProxy: true,
});

export const newActivePrompt = () => ({
  title: 'New Prompt',
  positive: '',
  negative: '',
});

// Everything saved per library.
export const emptyLibrary = () => ({
  folders: [],
  categories: [],
  prompts: [],
  trashedPrompts: [],
  trashedCategories: [],
  trashedTags: [],
  selectedFolderId: null,
  selectedPromptId: null,
  activePrompt: newActivePrompt(),
  view: 'folder',
  activeField: 'positive',
  folderSortOrders: {},
  autoDeleteDays: 30,
  tagImageFiles: {},
  recentTags: [],
  booruTagFolder: '',
  booruFiles: [],
});

export const LIBRARY_KEYS = Object.keys(emptyLibrary());

export function seedLibrary() {
  const defaultFolders = [
    {
      id: 'f1',
      name: 'Characters',
      icon: '👤',
      color: null,
      parentId: null,
      createdAt: Date.now() - 200000,
    },
    {
      id: 'f2',
      name: 'Environments',
      icon: '🌄',
      color: null,
      parentId: null,
      createdAt: Date.now() - 100000,
    },
    {
      id: 'f3',
      name: 'Styles',
      icon: '🎨',
      color: null,
      parentId: null,
      createdAt: Date.now() - 50000,
    },
  ];

  const defaultCategories = [
    {
      id: 'c1',
      folderId: 'f1',
      name: 'Hair',
      color: 'cat-blue',
      tags: [
        'long hair',
        'short hair',
        'curly hair',
        'straight hair',
        'braided',
        'wavy',
        'blonde',
        'brunette',
        'redhead',
        'silver hair',
        'black hair',
        'ponytail',
        'messy bun',
        'undercut',
      ],
    },
    {
      id: 'c2',
      folderId: 'f1',
      name: 'Clothing',
      color: 'cat-violet',
      tags: [
        'casual wear',
        'formal attire',
        'armor',
        'robes',
        'jacket',
        'hoodie',
        'dress',
        'suit',
        'uniform',
        'fantasy outfit',
        'leather jacket',
        'cloak',
        'crop top',
        'elegant gown',
      ],
    },
    {
      id: 'c3',
      folderId: 'f1',
      name: 'Expression',
      color: 'cat-rose',
      tags: [
        'smiling',
        'serious',
        'laughing',
        'crying',
        'angry',
        'surprised',
        'pensive',
        'confident',
        'shy',
        'determined',
        'mysterious',
        'joyful',
      ],
    },
    {
      id: 'c4',
      folderId: 'f2',
      name: 'Setting',
      color: 'cat-emerald',
      tags: [
        'forest',
        'cityscape',
        'desert',
        'ocean',
        'mountains',
        'ruins',
        'castle',
        'cyberpunk city',
        'space station',
        'village',
        'underground',
        'tundra',
        'jungle',
        'cave',
      ],
    },
    {
      id: 'c5',
      folderId: 'f2',
      name: 'Lighting',
      color: 'cat-amber',
      tags: [
        'golden hour',
        'blue hour',
        'neon lights',
        'candlelight',
        'moonlight',
        'overcast',
        'harsh sunlight',
        'dramatic shadows',
        'volumetric light',
        'studio lighting',
        'bioluminescent',
        'fog',
      ],
    },
    {
      id: 'c6',
      folderId: 'f3',
      name: 'Art Style',
      color: 'cat-cyan',
      tags: [
        'photorealistic',
        'anime',
        'oil painting',
        'watercolor',
        'digital art',
        'concept art',
        'illustration',
        'cel-shaded',
        'impressionist',
        'surrealism',
        'art nouveau',
        'pencil sketch',
        'low poly',
        'pixel art',
      ],
    },
    {
      id: 'c7',
      folderId: 'f3',
      name: 'Quality',
      color: 'cat-lime',
      tags: [
        'masterpiece',
        'best quality',
        'ultra detailed',
        '8k',
        'high resolution',
        'sharp focus',
        'intricate details',
        'professional',
        'award-winning',
        'cinematic',
      ],
    },
  ];

  const defaultPrompts = [
    {
      id: 'p1',
      folderId: null,
      title: 'Sample Prompt',
      positive: 'masterpiece, best quality, long hair, redhead',
      negative: 'low quality, blurry',
      createdAt: Date.now() - 5000,
    },
  ];

  return {
    ...emptyLibrary(),
    folders: defaultFolders,
    categories: defaultCategories,
    prompts: defaultPrompts,
  };
}

export const pick = (obj, keys) => {
  const out = {};

  for (const key of keys) {
    if (obj?.[key] !== undefined) {
      out[key] = obj[key];
    }
  }

  return out;
};