import { ReactNode } from 'react';

export type ApiSource = 'steam' | 'hydra' | 'retroachievements' | 'xbox';
export type SteamAchievementSource = 'steamworks' | 'steamapi';

export type SidebarGameScale = 'sm' | 'md' | 'lg';

export type DateFormat = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export type TimeFormat = '24h' | '12h';
export type GamesViewMode = 'grid' | 'list';

export interface Tab {
  id: string;
  label: string;
  icon: ReactNode;
}

export interface SteamSearchResult {
  id: number;
  name: string;
  achievementsTotal: number;
  source?: ApiSource;
  serviceConfigId?: string | null;
  isXbox360?: boolean;
  consoleName?: string | null;
  imageUrl?: string | null;
  logoUrl?: string | null;
}

declare global {
  interface Window {
    electronAPI?: {
      minimize: () => Promise<void>;
      maximize: () => Promise<void>;
      close: () => Promise<void>;
      onMaximizeChange: (callback: (maximized: boolean) => void) => void;
      onAchievementsUpdate: (callback: (games: any[]) => void) => void;
      requestAchievements: () => void;
      getGameName: (gameId: string) => Promise<string>;
      getGameNames: (gameIds: string[]) => Promise<Record<string, string>>;
      searchSteamGames: (query: string) => Promise<SteamSearchResult[]>;
      getGameAchievements: (gameId: string) => Promise<{ gameId: string; achievements: any[] }>;
      reloadAchievements: (gameId: string, basePath: string) => Promise<{ gameId: string; achievements: any[] }>;
      unlockAchievements: (options: any) => Promise<{ success: boolean }>;
      createAchievementsBackup: (
        outputPath: string,
        selectedGameIds?: string[],
        includeSettings?: boolean,
        steamEntries?: Array<{
          gameId: string;
          achievements: Array<{ name: string; achieved: boolean; unlockTime: number }>;
        }>
      ) => Promise<{ outputPath: string; gamesCount: number; hasSettings: boolean }>;
      previewAchievementsRestore: (backupPath: string) => Promise<any>;
      applyAchievementsRestore: (
        backupPath: string,
        selectedIndices?: number[],
        gameConflictResolutions?: Array<{ index: number; strategy: "backup" | "current" | "cancel" }>,
        restoreSettings?: boolean,
        settingsStrategy?: "backup" | "current" | "merge"
      ) => Promise<any>;
    };
  }
}

export interface Achievement {
  internalName: string;
  displayName: string;
  description: string;
  icon: string;
  iconLocked?: string;
  percent?: number;
  hidden?: boolean;
  unlocked?: boolean;
  unlockTime?: number;
}

export interface Timestamp {
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
  ampm?: 'AM' | 'PM';
}

export interface AchievementStatus {
  completed: boolean;
  timestamp: Timestamp;
}

export interface AchievementEntry {
  name: string;
  achieved: boolean;
  unlockTime: number;
}

export interface GameAchievements {
  gameId: string;
  achievements: AchievementEntry[];
  lastModified: Date | number;
  directory: string;
  source?: 'hydra' | 'steam' | 'both' | 'retroachievements' | 'xbox';
  name?: string;
  imageUrl?: string | null;
  logoUrl?: string | null;
  achievementsCurrent?: number;
  achievementsTotal?: number;
  consoleName?: string | null;
}

export interface Game {
  id: number;
  name: string;
  achievementsCurrent: number;
  achievementsTotal: number;
  source?: 'hydra' | 'steam' | 'retroachievements'; // Source of the game data
}

export interface RetroAchievementsProfile {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  motto?: string | null;
  points: number;
  softcorePoints: number;
}

export interface RetroAchievementsGame {
  id: number;
  title: string;
  consoleId?: number | null;
  consoleName?: string | null;
  imageIcon?: string | null;
  imageBoxArt?: string | null;
  achievementsTotal: number;
  achievementsCurrent: number;
}

export interface RetroAchievementData {
  id: string;
  title: string;
  description: string;
  badgeName?: string | null;
  icon: string;
  iconLocked: string;
  points: number;
  trueRatio: number;
  displayOrder: number;
  unlocked: boolean;
  unlockTime: number;
}

export interface RetroAchievementsRuntimeLogin {
  username: string;
  token: string;
  score: number;
  softcoreScore: number;
  messages: number;
  avatarUrl?: string | null;
}

export interface RetroAchievementsWebSessionLogin {
  cookie: string;
  xsrfToken: string;
  cookieCount: number;
}

export interface RetroAchievementsPatchDataProbe {
  gameId: number;
  achievementCount: number;
  memAddrCount: number;
  triggerLikeCount: number;
  md5LikeCount: number;
  samples: Array<{
    achievementId: string;
    length: number;
    valueClass: string;
    preview: string;
  }>;
}

export interface RetroAchievementsAwardRequest {
  username: string;
  runtimeToken: string;
  achievementId: number;
  hardcore: boolean;
  gameHash?: string | null;
}

export interface RetroAchievementsAwardResponse {
  success: boolean;
  error?: string | null;
  score?: number | null;
  softcoreScore?: number | null;
  achievementId?: number | null;
  achievementsRemaining?: number | null;
}

// Steam Integration Types
export interface SteamGame {
  gameId: string;
  name: string;
  achievementsTotal: number;
  achievementsCurrent: number;
  source: string;
}

export interface SteamAchievementData {
  apiname: string;
  name: string;
  displayName: string;
  description: string;
  achieved: boolean;
  unlockTime: number;
  icon: string;
  iconGray: string;
  percent?: number;
  hidden?: boolean;
}

export interface SteamUserInfo {
  userId: string;
  userName: string;
}


export interface XboxConnectionProfile {
  xuid: string;
  gamertag: string;
  gamerscore: number;
  gamerpicUrl?: string | null;
  accountTier?: string | null;
  available: boolean;
}

export interface XboxGame {
  titleId: string;
  name: string;
  serviceConfigId: string;
  displayImage?: string | null;
  achievementsCurrent: number;
  achievementsTotal: number;
  currentGamerscore: number;
  totalGamerscore: number;
  lastTimePlayed?: number | null;
  devices: string[];
  isXbox360: boolean;
  isEventBased: boolean;
}

export interface XboxAchievement {
  id: string;
  serviceConfigId: string;
  name: string;
  description: string;
  lockedDescription: string;
  icon: string;
  progressState: string;
  achieved: boolean;
  unlockTime?: number | null;
  gamerscore: number;
  rarityPercentage: number;
  rarityCategory: string;
  isSecret: boolean;
  isEventBased: boolean;
  isUnlockable: boolean;
}

export interface XboxUnlockResult {
  unlocked: number;
  skipped: number;
  message: string;
}
