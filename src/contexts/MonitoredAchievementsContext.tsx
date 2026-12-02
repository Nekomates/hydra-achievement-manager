import React, { createContext, useContext, useEffect, useState, useMemo, useRef } from 'react';
import { GameAchievements } from '../types';
import { useTheme } from './ThemeContext';
import {
  onAchievementsUpdate,
  onSteamGamesUpdate,
  isSteamAvailable,
  onAchievementsUpdated,
  syncMonitoredHub,
  onMonitoredLocalUpdated,
  onMonitoredNamesUpdated,
  onMonitoredApiTotalsUpdated,
  onMonitoredSteamUpdated,
  onMonitoredSteamCountsUpdated,
} from '../tauri-api';

interface RecentGame {
  gameId: string;
  name: string;
  directory: string;
  achievementsCurrent: number;
  achievementsTotal: number;
  achievementsTotalFromAPI: number | null;
  lastModified: Date | number;
  source?: string;
}

interface DuplicateGameInfo {
  gameId: string;
  gameName: string;
  directories: Array<{ path: string; name: string; game: GameAchievements }>;
}

interface MonitoredAchievementsContextType {
  games: any[];
  recentGames: RecentGame[];
  duplicateGames: DuplicateGameInfo[];
  gameNames: Record<string, string>;
  isLoading: boolean;
  isDirectorySelectionOpen: boolean;
  selectedDuplicateGame: DuplicateGameInfo | null;
  openDirectorySelection: (gameId: string) => void;
  closeDirectorySelection: () => void;
  selectDirectory: (directoryPath: string, onGameSelected?: (game: GameAchievements) => void) => void;
  manuallyUpdateGame: (
    gameId: string,
    achievements: { name: string, completed: boolean }[],
    updateSteamStats?: boolean
  ) => void;
  forceRefresh: () => Promise<void>;
}

const MonitoredAchievementsContext = createContext<MonitoredAchievementsContextType>({
  games: [],
  recentGames: [],
  duplicateGames: [],
  gameNames: {},
  isLoading: true,
  isDirectorySelectionOpen: false,
  selectedDuplicateGame: null,
  openDirectorySelection: () => { },
  closeDirectorySelection: () => { },
  selectDirectory: () => { },
  manuallyUpdateGame: () => { },
  forceRefresh: async () => { },
});

export const useMonitoredAchievements = () => useContext(MonitoredAchievementsContext);

export const MonitoredAchievementsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { hideSteamGamesWithoutAchievements } = useTheme();
  const [allGames, setAllGames] = useState<GameAchievements[]>([]);
  const [games, setGames] = useState<GameAchievements[]>([]);
  const [gameNames, setGameNames] = useState<Record<string, string>>({});
  const [gameAchievementsFromAPI, setGameAchievementsFromAPI] = useState<Record<string, number>>({});
  const [duplicateGames, setDuplicateGames] = useState<DuplicateGameInfo[]>([]);
  const [isDirectorySelectionOpen, setIsDirectorySelectionOpen] = useState(false);
  const [selectedDuplicateGame, setSelectedDuplicateGame] = useState<DuplicateGameInfo | null>(null);
  const [steamGames, setSteamGames] = useState<any[]>([]);
  const [steamGameAchievements, setSteamGameAchievements] = useState<Record<string, { current: number, total: number }>>({});
  const [isSteamLoaded, setIsSteamLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [steamIntegrationEnabled, setSteamIntegrationEnabled] = useState(false);
  const [steamAchievementSource, setSteamAchievementSource] = useState<'steamworks' | 'steamapi'>('steamworks');
  const steamUnlistenRef = useRef<(() => void) | null>(null);
  const isRefreshingLocalGamesRef = useRef(false);
  const steamSetupInProgressRef = useRef(false);
  const fetchedGameAchievementsRef = useRef<Set<string>>(new Set());

  const toEpochMs = (val: Date | number | undefined | null): number => {
    if (!val) return 0;
    if (val instanceof Date) return val.getTime();
    if (typeof val === 'number') return val > 1e12 ? val : val * 1000;
    const parsed = new Date(val as any).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  const getLocalAchievementCounts = (game: GameAchievements) => ({
    current: game.achievements.filter((a: any) => a.achieved).length,
    total: game.achievements.length,
  });

  const mergeSteamAndLocalCounts = (
    localCurrent: number,
    localTotal: number,
    steamCurrent?: number,
    steamTotal?: number,
  ) => ({
    current: Math.max(localCurrent, steamCurrent ?? 0),
    total: Math.max(localTotal, steamTotal ?? 0),
  });

  // Detect duplicates and filter unique games
  useEffect(() => {
    const gameMap = new Map<string, GameAchievements[]>();
    allGames.forEach(game => {
      if (!gameMap.has(game.gameId)) {
        gameMap.set(game.gameId, []);
      }
      gameMap.get(game.gameId)!.push(game);
    });

    const uniqueGames: GameAchievements[] = [];
    const duplicates: DuplicateGameInfo[] = [];

    gameMap.forEach((gameEntries, gameId) => {
      if (gameEntries.length === 1) {
        uniqueGames.push(gameEntries[0]);
      } else {
        const gameName = gameNames[gameId] || gameId;
        const dirInfo = gameEntries.map(game => ({
          path: game.directory,
          name: game.directory.split(/[/\\]/).pop() || game.directory,
          game,
        }));
        duplicates.push({
          gameId,
          gameName,
          directories: dirInfo,
        });
        const toTimestamp = (val: Date | number) =>
          typeof val === 'number' ? val : val.getTime();
        const mostRecent = gameEntries.reduce((prev, current) =>
          toTimestamp(prev.lastModified) > toTimestamp(current.lastModified) ? prev : current
        );
        uniqueGames.push(mostRecent);
      }
    });

    console.log('[JS] Processing allGames, unique count:', uniqueGames.length);
    setGames(uniqueGames);
    setDuplicateGames(duplicates);
  }, [allGames, gameNames]);

  const triggerSync = async () => {
    isRefreshingLocalGamesRef.current = true;
    try {
      await syncMonitoredHub();
    } finally {
      isRefreshingLocalGamesRef.current = false;
    }
  };

  useEffect(() => {
    setIsLoading(true);
    const unlisteners: Array<Promise<() => void>> = [
      onAchievementsUpdate((updatedGames: GameAchievements[]) => {
        setAllGames(prev => {
          if (isRefreshingLocalGamesRef.current && updatedGames.length === 0 && prev.length > 0) {
            return prev;
          }
          if (prev.length !== updatedGames.length) return updatedGames;
          for (let i = 0; i < prev.length; i++) {
            if (prev[i].gameId !== updatedGames[i].gameId ||
                prev[i].directory !== updatedGames[i].directory ||
                prev[i].achievements.length !== updatedGames[i].achievements.length) {
              return updatedGames;
            }
          }
          return prev;
        });
      }),
      onMonitoredLocalUpdated((localGames: GameAchievements[]) => {
        setAllGames(localGames);
        setIsLoading(false);
      }),
      onMonitoredNamesUpdated((names) => {
        setGameNames(prev => ({ ...prev, ...names }));
      }),
      onMonitoredApiTotalsUpdated((totals) => {
        setGameAchievementsFromAPI(prev => ({ ...prev, ...totals }));
      }),
      onMonitoredSteamUpdated((updated) => {
        setSteamGames(updated);
        setIsSteamLoaded(true);
      }),
      onSteamGamesUpdate((updated: any[]) => {
        setSteamGames(updated);
        setIsSteamLoaded(true);
      }),
      onMonitoredSteamCountsUpdated((counts) => {
        setSteamGameAchievements(prev => ({ ...prev, ...counts }));
      }),
      onAchievementsUpdated(() => {
        void triggerSync();
      }),
    ];

    void triggerSync();

    return () => {
      for (const p of unlisteners) {
        p.then(u => u()).catch(() => {});
      }
    };
  }, []);

  // Retry Steam auto-connect when integration is enabled but Steam starts after app launch.
  useEffect(() => {
    if (!steamIntegrationEnabled || isSteamLoaded) return;

    const timer = setInterval(async () => {
      if (steamSetupInProgressRef.current) return;
      try {
        steamSetupInProgressRef.current = true;
        const available = await isSteamAvailable();
        if (!available) return;
        await syncMonitoredHub();
      } catch (error) {
        console.error('[Steam Integration] Auto-retry failed:', error);
      } finally {
        steamSetupInProgressRef.current = false;
      }
    }, 5000);

    return () => clearInterval(timer);
  }, [steamIntegrationEnabled, isSteamLoaded]);

  useEffect(() => {
    const loadSteamIntegrationSetting = async () => {
      try {
        if ((window as any).electronAPI) {
          const loadedSettings = await (window as any).electronAPI.loadSettings();
          if (loadedSettings) {
            const hasSteamAccountConfigured = Boolean(
              loadedSettings.steamIntegrationEnabled ||
              loadedSettings.steamId ||
              loadedSettings.steamApiKey ||
              loadedSettings.steamDisclaimerAccepted
            );
            setSteamIntegrationEnabled(hasSteamAccountConfigured);
            if (!hasSteamAccountConfigured) {
              setSteamGames([]);
              setSteamGameAchievements({});
              setIsSteamLoaded(false);
            }
          }
          if (loadedSettings?.steamAchievementSource) {
            const newSource = loadedSettings.steamAchievementSource === 'api' ? 'steamapi' : loadedSettings.steamAchievementSource;
            setSteamAchievementSource(prev => {
              if (prev !== newSource) {
                setSteamGameAchievements({});
                return newSource;
              }
              return prev;
            });
          }
        }
      } catch (error) {
        console.error('Error loading Steam integration setting:', error);
      }
    };

    loadSteamIntegrationSetting();

    const handleSettingsChange = () => {
      loadSteamIntegrationSetting();
      void triggerSync();
    };

    window.addEventListener('settings-saved', handleSettingsChange);
    return () => {
      window.removeEventListener('settings-saved', handleSettingsChange);
    };
  }, []);

  const openDirectorySelection = (gameId: string) => {
    const duplicate = duplicateGames.find(d => d.gameId === gameId);
    if (duplicate) {
      setSelectedDuplicateGame(duplicate);
      setIsDirectorySelectionOpen(true);
    }
  };

  // Update selectedDuplicateGame when duplicateGames changes while modal is open
  useEffect(() => {
    if (isDirectorySelectionOpen && selectedDuplicateGame) {
      const updatedDuplicate = duplicateGames.find(d => d.gameId === selectedDuplicateGame.gameId);
      if (updatedDuplicate) {
        setSelectedDuplicateGame(updatedDuplicate);
      }
    }
  }, [duplicateGames, isDirectorySelectionOpen, selectedDuplicateGame]);

  const closeDirectorySelection = () => {
    setIsDirectorySelectionOpen(false);
    setSelectedDuplicateGame(null);
  };

  const selectDirectory = (directoryPath: string, onGameSelected?: (game: GameAchievements) => void) => {
    if (selectedDuplicateGame) {
      // Filter to keep only the selected directory's game
      const selectedGame = selectedDuplicateGame.directories.find(d => d.path === directoryPath)?.game;
      if (selectedGame) {
        // Remove all versions of this game and add only the selected one
        const filteredGames = games.filter(g => g.gameId !== selectedDuplicateGame.gameId);
        setGames([...filteredGames, selectedGame]);

        // Call the callback to handle navigation
        if (onGameSelected) {
          onGameSelected(selectedGame);
        }
      }
    }
    closeDirectorySelection();
  };

  const manuallyUpdateGame = (
    gameId: string,
    newStatuses: { name: string, completed: boolean }[],
    updateSteamStats: boolean = true
  ) => {
    console.log('[Context] Manually updating game', gameId, newStatuses.length);

    // Update Hydra games
    setAllGames(prev => {
      const gameIndex = prev.findIndex(g => g.gameId === gameId);
      if (gameIndex === -1) return prev; // Not found in allGames

      const updatedGame = { ...prev[gameIndex] };
      updatedGame.achievements = updatedGame.achievements.map(ach => {
        // Try to find status update by internal name or display name
        const status = newStatuses.find(s =>
          s.name.toLowerCase() === (ach.name || '').toLowerCase() ||
          s.name.toLowerCase() === ((ach as any).displayName || '').toLowerCase()
        );

        if (status) {
          return { ...ach, achieved: status.completed };
        }
        return ach;
      });

      const newGames = [...prev];
      newGames[gameIndex] = updatedGame;
      return newGames;
    });

    // Update Steam games stats if applicable
    const steamGame = steamGames.find(g => g.gameId === gameId);
    if (steamGame && updateSteamStats) {
      // Calculate new counts
      // This is tricky because we only have the *updates*, not the full state unless we assume newStatuses covers relevant ones
      // Use the 'steamGameAchievements' to get current total
      const currentStats = steamGameAchievements[gameId] || { current: 0, total: 0 };

      // We can't perfectly update Steam stats without full state, but we can try
      // For now, let's just trigger a re-fetch of steam stats specifically for this game
      // Or if we trust `newStatuses` represents 'unlocked' ones? No, it might be partial.

      // Best we can do is update the local cache if we had full list. 
      // In App.tsx, 'allAchievements' is passed. 

      // If we receive a comprehensive list, we can count.
      const unlockedCount = newStatuses.filter(s => s.completed).length;

      // Only update if we are sure we have the full picture, or just update blindly
      setSteamGameAchievements(prev => ({
        ...prev,
        [gameId]: {
          current: unlockedCount,
          total: currentStats.total > 0 ? currentStats.total : newStatuses.length
        }
      }));
    }
  };

  const mergedGames = useMemo(() => {
    // Cria um mapa dos jogos Hydra existentes
    const hydraIds = new Set(games.map(g => g.gameId));

    // Converte jogos Steam para o formato unificado
    const steamMapped = steamGames.map(sg => {
      const stats = steamGameAchievements[sg.gameId];
      return {
        gameId: sg.gameId,
        name: sg.name,
        achievements: [], // Vazio inicialmente
        lastModified: Number(sg.rtimeLastPlayed || 0),
        rtimeLastPlayed: Number(sg.rtimeLastPlayed || 0),
        playtimeForever: sg.playtimeForever,
        playtime2weeks: sg.playtime2weeks,
        directory: 'steam://',
        source: 'steam',
        achievementsCurrent: stats ? Math.max(stats.current, sg.achievementsCurrent) : sg.achievementsCurrent,
        achievementsTotal: stats ? Math.max(stats.total, sg.achievementsTotal) : sg.achievementsTotal
      };
    });

    // Marca jogos que existem nas duas fontes como "both"
    const steamById = new Map(steamMapped.map((sg) => [sg.gameId, sg]));
    const mergedHydra = games.map((g) => {
      const steam = steamById.get(g.gameId);
      const apiTotal = gameAchievementsFromAPI[g.gameId] || null;
      const localCounts = getLocalAchievementCounts(g);
      if (!steam) {
        return apiTotal
          ? {
              ...g,
              achievementsCurrent: localCounts.current,
              achievementsTotal: Math.max(apiTotal, localCounts.total),
              achievementsTotalFromAPI: apiTotal,
            }
          : g;
      }
      const mergedCounts = mergeSteamAndLocalCounts(
        localCounts.current,
        localCounts.total,
        steam.achievementsCurrent,
        steam.achievementsTotal,
      );
      const latestModified =
        toEpochMs(steam.lastModified) > toEpochMs(g.lastModified)
          ? steam.lastModified
          : g.lastModified;
      return {
        ...g,
        source: 'both',
        lastModified: latestModified,
        rtimeLastPlayed: steam.rtimeLastPlayed,
        achievementsCurrent: mergedCounts.current,
        achievementsTotal: mergedCounts.total,
        steamAchievementsCurrent: steam.achievementsCurrent,
        steamAchievementsTotal: steam.achievementsTotal,
      };
    });

    // Steam-only games (not present in local/Hydra list)
    const uniqueSteam = steamMapped.filter(sg => !hydraIds.has(sg.gameId));

    const combined = [...mergedHydra, ...uniqueSteam];

    // Hide games with no unlockable achievements when the preference is enabled.
    return combined.filter((g: any) => {
      const source = g.source;
      const steamTotal = Number(g.achievementsTotal || 0);
      const localTotal = Array.isArray(g.achievements) ? g.achievements.length : 0;
      const hasAchievements = Math.max(steamTotal, localTotal) > 0;

      if (!hideSteamGamesWithoutAchievements) return true;
      if (source === 'steam') return steamTotal > 0;
      if (source === 'both') return hasAchievements;
      return localTotal > 0;
    });
  }, [games, steamGames, steamGameAchievements, gameAchievementsFromAPI, isSteamLoaded, hideSteamGamesWithoutAchievements]);

  const recentGames = useMemo(() => {
    const sorted = [...mergedGames].sort((a: any, b: any) => {
      return toEpochMs(b.lastModified) - toEpochMs(a.lastModified);
    });

    return sorted.slice(0, 10).map((game: any) => {
      const source = game.source;
      const isSteam = source === 'steam' || source === 'both';
      const localCounts = getLocalAchievementCounts(game);
      const achievementsCurrent = isSteam
        ? Math.max(localCounts.current, Number(game.achievementsCurrent || 0))
        : localCounts.current;
      const achievementsTotal = isSteam
        ? Math.max(localCounts.total, Number(game.achievementsTotal || 0))
        : localCounts.total;

      return {
        gameId: game.gameId,
        name: gameNames[game.gameId] || game.name || game.gameId,
        directory: game.directory || (source === 'steam' ? 'steam://' : ''),
        achievementsCurrent,
        achievementsTotal,
        achievementsTotalFromAPI: gameAchievementsFromAPI[game.gameId] || null,
        lastModified: game.lastModified,
        source,
      };
    });
  }, [mergedGames, gameNames, gameAchievementsFromAPI]);

  return (
    <MonitoredAchievementsContext.Provider value={{
      games: mergedGames,
      recentGames,
      duplicateGames,
      gameNames,
      isLoading,
      isDirectorySelectionOpen,
      selectedDuplicateGame,
      openDirectorySelection,
      closeDirectorySelection,
      selectDirectory,
      manuallyUpdateGame,
      forceRefresh: triggerSync
    }}>
      {children}
    </MonitoredAchievementsContext.Provider>
  );
};
