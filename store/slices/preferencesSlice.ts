import { createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface ModuleCard {
  id: string;
  name: string;
  href: string;
  icon: string;
  visible: boolean;
}

export interface ThemeColor {
  id: string;
  label: string;
  primary: string;       // oklch(...) or #hex
  primaryDark: string;   // oklch(...) or #hex
  custom?: boolean;
}

export const THEME_COLORS: ThemeColor[] = [
  // Default. Matches the marketing site's blue.
  { id: 'taskflow', label: 'TaskFlow Blue', primary: 'oklch(0.53 0.2 262)', primaryDark: 'oklch(0.7 0.15 262)' },
  // Was DEFAULT_THEME_ID (the old default); renamed so users still on the old default move to TaskFlow Blue.
  { id: 'graphite', label: 'Graphite', primary: 'oklch(0.45 0.02 240)', primaryDark: 'oklch(0.7 0.012 240)' },
  { id: 'violet', label: 'Violet', primary: 'oklch(0.45 0.31 283)', primaryDark: 'oklch(0.65 0.25 283)' },
  { id: 'blue', label: 'Blue', primary: 'oklch(0.45 0.24 260)', primaryDark: 'oklch(0.65 0.22 260)' },
  { id: 'green', label: 'Green', primary: 'oklch(0.45 0.18 155)', primaryDark: 'oklch(0.65 0.2 155)' },
  { id: 'rose', label: 'Rose', primary: 'oklch(0.5 0.22 10)', primaryDark: 'oklch(0.65 0.22 10)' },
  { id: 'teal', label: 'Teal', primary: 'oklch(0.48 0.15 195)', primaryDark: 'oklch(0.65 0.15 195)' },
  { id: 'slate', label: 'Slate', primary: 'oklch(0.35 0.02 260)', primaryDark: 'oklch(0.6 0.02 260)' },
];

export const DEFAULT_THEME_ID = 'taskflow';

const DEFAULT_MODULE_CARDS: ModuleCard[] = [
  { id: 'tasks', name: 'Tasks', href: '/tasks', icon: 'CheckSquare', visible: true },
  { id: 'calendar', name: 'Calendar', href: '/calendar', icon: 'CalendarDays', visible: true },
  { id: 'notes', name: 'Notes', href: '/notes', icon: 'FileText', visible: true },
  { id: 'reports', name: 'Reports', href: '/reports', icon: 'BarChart3', visible: true },
  { id: 'favorites', name: 'Quick Access', href: '/favorites', icon: 'Star', visible: true },
  { id: 'team', name: 'Team', href: '/team', icon: 'Users', visible: false },
  { id: 'activity', name: 'Activity', href: '/activity-logs', icon: 'Activity', visible: false },
];

function sanitizeThemeColorId(themeColorId: string | undefined, customColors: ThemeColor[]) {
  const validIds = new Set([
    ...THEME_COLORS.map((theme) => theme.id),
    ...customColors.map((theme) => theme.id),
  ]);
  return themeColorId && validIds.has(themeColorId) ? themeColorId : DEFAULT_THEME_ID;
}

function isValidHex(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

export type ColorMode = 'light' | 'dark' | 'system';

export interface TaskPrefs {
  quickSpaceId?: string;
  quickProjectId?: string;
  createSpaceId?: string;
  createProjectId?: string;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

// Kept in the user's account (synced by PreferencesSync), never in browser storage.
export const MAX_AI_CHAT_MESSAGES = 40;

interface PreferencesState {
  moduleCards: ModuleCard[];
  themeColorId: string;
  customThemeColors: ThemeColor[];
  dueSoonEnabled: boolean;
  colorMode: ColorMode;
  sidebarCollapsed: boolean;
  taskPrefs: TaskPrefs;
  aiChat: AiChatMessage[];
}

// Everyone starts from defaults; the signed-in user's saved values arrive from the server.
const initialState: PreferencesState = {
  moduleCards: DEFAULT_MODULE_CARDS,
  themeColorId: DEFAULT_THEME_ID,
  customThemeColors: [],
  dueSoonEnabled: true,
  colorMode: 'light',
  sidebarCollapsed: false,
  taskPrefs: {},
  aiChat: [],
};

const preferencesSlice = createSlice({
  name: 'preferences',
  initialState,
  reducers: {
    renameModuleCard: (state, action: PayloadAction<{ id: string; name: string }>) => {
      const card = state.moduleCards.find((c) => c.id === action.payload.id);
      if (card) {
        card.name = action.payload.name;
      }
    },
    toggleModuleCard: (state, action: PayloadAction<string>) => {
      const card = state.moduleCards.find((c) => c.id === action.payload);
      if (card) {
        card.visible = !card.visible;
      }
    },
    reorderModuleCards: (state, action: PayloadAction<ModuleCard[]>) => {
      state.moduleCards = action.payload;
    },
    resetModuleCards: (state) => {
      state.moduleCards = DEFAULT_MODULE_CARDS;
    },
    setThemeColor: (state, action: PayloadAction<string>) => {
      state.themeColorId = sanitizeThemeColorId(action.payload, state.customThemeColors);
    },
    addCustomThemeColor: (state, action: PayloadAction<{ hex: string; label?: string }>) => {
      const { hex, label } = action.payload;
      if (!isValidHex(hex)) return;
      // Dedup by hex (case-insensitive)
      const normalized = hex.toLowerCase();
      if (state.customThemeColors.some((c) => c.primary.toLowerCase() === normalized)) return;
      const id = `custom-${normalized.slice(1)}`;
      const color: ThemeColor = {
        id,
        label: label?.trim() || hex.toUpperCase(),
        primary: normalized,
        primaryDark: normalized,
        custom: true,
      };
      state.customThemeColors.push(color);
      state.themeColorId = id;
    },
    removeCustomThemeColor: (state, action: PayloadAction<string>) => {
      state.customThemeColors = state.customThemeColors.filter((c) => c.id !== action.payload);
      if (state.themeColorId === action.payload) {
        state.themeColorId = DEFAULT_THEME_ID;
      }
    },
    setDueSoonEnabled: (state, action: PayloadAction<boolean>) => {
      state.dueSoonEnabled = action.payload;
    },
    setColorMode: (state, action: PayloadAction<ColorMode>) => {
      state.colorMode = action.payload;
    },
    setSidebarCollapsed: (state, action: PayloadAction<boolean>) => {
      state.sidebarCollapsed = action.payload;
    },
    setTaskPrefs: (state, action: PayloadAction<Partial<TaskPrefs>>) => {
      state.taskPrefs = { ...state.taskPrefs, ...action.payload };
    },
    setAiChat: (state, action: PayloadAction<AiChatMessage[]>) => {
      state.aiChat = action.payload.slice(-MAX_AI_CHAT_MESSAGES);
    },
    // On sign-out: the next person in this tab must not see the previous user's settings or AI chat.
    resetPreferences: () => initialState,
    hydratePreferences: (state, action: PayloadAction<Partial<PreferencesState>>) => {
      if (action.payload.customThemeColors !== undefined) {
        state.customThemeColors = action.payload.customThemeColors;
      }
      if (action.payload.themeColorId !== undefined) {
        state.themeColorId = action.payload.themeColorId;
      }
      if (action.payload.moduleCards !== undefined) {
        // Merge: keep server order but backfill any defaults that are missing
        const serverIds = new Set(action.payload.moduleCards.map((c) => c.id));
        state.moduleCards = [
          ...action.payload.moduleCards,
          ...DEFAULT_MODULE_CARDS.filter((d) => !serverIds.has(d.id)),
        ];
      }
      if (action.payload.dueSoonEnabled !== undefined) {
        state.dueSoonEnabled = action.payload.dueSoonEnabled;
      }
      if (action.payload.colorMode !== undefined) state.colorMode = action.payload.colorMode;
      if (action.payload.sidebarCollapsed !== undefined) state.sidebarCollapsed = action.payload.sidebarCollapsed;
      if (action.payload.taskPrefs !== undefined) state.taskPrefs = action.payload.taskPrefs;
      if (action.payload.aiChat !== undefined) state.aiChat = action.payload.aiChat.slice(-MAX_AI_CHAT_MESSAGES);
      state.themeColorId = sanitizeThemeColorId(state.themeColorId, state.customThemeColors);
    },
  },
});

export const {
  renameModuleCard,
  toggleModuleCard,
  reorderModuleCards,
  resetModuleCards,
  setThemeColor,
  addCustomThemeColor,
  removeCustomThemeColor,
  setDueSoonEnabled,
  setColorMode,
  setSidebarCollapsed,
  setTaskPrefs,
  setAiChat,
  resetPreferences,
  hydratePreferences,
} = preferencesSlice.actions;

export const selectModuleCards = (state: { preferences: PreferencesState }) =>
  state.preferences.moduleCards;

// Memoized: a new array on every call makes useSelector re-render (and React warn) each time.
export const selectVisibleModuleCards = createSelector(
  (state: { preferences: PreferencesState }) => state.preferences.moduleCards,
  (cards) => cards.filter((c) => c.visible),
);

export const selectThemeColorId = (state: { preferences: PreferencesState }) =>
  state.preferences.themeColorId;

export const selectCustomThemeColors = (state: { preferences: PreferencesState }) =>
  state.preferences.customThemeColors;

export const selectAllThemeColors = createSelector(
  (state: { preferences: PreferencesState }) => state.preferences.customThemeColors,
  (custom) => [...THEME_COLORS, ...custom],
);

export const selectDueSoonEnabled = (state: { preferences: PreferencesState }) =>
  state.preferences.dueSoonEnabled;

export const selectColorMode = (state: { preferences: PreferencesState }) => state.preferences.colorMode;
export const selectSidebarCollapsed = (state: { preferences: PreferencesState }) => state.preferences.sidebarCollapsed;
export const selectTaskPrefs = (state: { preferences: PreferencesState }) => state.preferences.taskPrefs;
export const selectAiChat = (state: { preferences: PreferencesState }) => state.preferences.aiChat;

/** Everything saved to the user's account (the whole slice). */
export const selectSyncablePreferences = (state: { preferences: PreferencesState }) => state.preferences;

export default preferencesSlice.reducer;
