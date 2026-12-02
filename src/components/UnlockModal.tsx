import React, { useState, useEffect, useMemo } from 'react';
import { useI18n } from '../contexts/I18nContext';
import {
  getSteamLibraryInfo,
  getAchievementIniLastModified,
  getSteamGames,
  getGameWinePaths,
  getMonitoredDirectories,
  loadSettings,
} from '../tauri-api';
import { SteamSearchResult } from '../types';
import {
  FolderIcon,
  SteamBrandIcon,
  HydraIcon,
  RetroAchievementsIcon,
  XboxIcon,
  CheckIcon,
  SearchIcon,
} from './Icons';
import { useTheme } from '../contexts/ThemeContext';
import { formatDateObj } from '../formatters';
import { useMonitoredAchievements } from '../contexts/MonitoredAchievementsContext';
import { UnlockMode } from './GlobalTimestampManager';
import { cn } from '@/lib/utils';
import { getAppPlatform } from '@/lib/platform';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { getSteamHeaderUrl } from '@/lib/steam-assets';
import { AlertTriangle, XIcon } from 'lucide-react';

interface UnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (path: string) => void;
  game: SteamSearchResult;
  newAchievementCount: number;
  unlockMode?: UnlockMode;
}

const normalizePath = (input: string) => input.replace(/[\\]+/g, '/');

const formatUsersForDisplay = (input: string) =>
  input.replace(/(^|[\\/])users(?=[\\/])/gi, '$1Users');

const isHydraWinePrefixPath = (path: string) =>
  normalizePath(path).includes('/.config/hydralauncher/wine-prefixes/');

const getPathTitle = (input: string, fallback: string) => {
  const normalized = normalizePath(input);
  const parts = normalized.split('/').filter(Boolean);
  return parts[parts.length - 1] || fallback;
};

const getCrackerName = (input: string) => {
  const normalized = normalizePath(input).toLowerCase();
  if (normalized.includes('/codex/')) return 'CODEX';
  if (normalized.includes('/rune/')) return 'RUNE';
  if (normalized.includes('/goldberg steamemu saves/') || normalized.includes('/gse saves/')) return 'Goldberg';
  if (normalized.includes('/online fix/') || normalized.includes('/onlinefix')) return 'OnlineFix';
  if (normalized.includes('/empress/')) return 'EMPRESS';
  if (normalized.includes('/creamapi/')) return 'CreamAPI';
  if (normalized.includes('/smartsteamemu/')) return 'SmartSteamEmu';
  if (normalized.includes('/rld/') || normalized.includes('/reloaded/')) return 'RELOADED';
  if (normalized.includes('/skidrow/')) return 'SKIDROW';
  if (normalized.includes('/ali213/')) return 'ALi213';
  if (normalized.includes('/dodi/')) return 'DODI';
  return null;
};

const getPrefixLabel = (path: string) => {
  const normalized = normalizePath(path);
  const isWinePath = !path.startsWith('steam://') && normalized.includes('/drive_c/');
  if (normalized.includes('/.config/hydralauncher/wine-prefixes/')) return 'Hydra Launcher prefix';
  if (normalized.includes('/.wine/drive_c/')) return 'Wine default prefix';
  if (isWinePath) return 'Wine/Proton prefix';
  if (path.startsWith('steam://')) return 'Steam library';
  if (path.startsWith('retroachievements://')) return 'RetroAchievements';
  if (path.startsWith('xbox://')) return 'Xbox Live';
  return 'Local folder';
};

const getPathPreview = (path: string, steamVdfPath?: string | null) => {
  if (path.startsWith('steam://')) return steamVdfPath || 'libraryfolders.vdf';
  if (path.startsWith('retroachievements://')) return 'RetroAchievements API';
  if (path.startsWith('xbox://')) return 'Xbox Live API';
  const normalized = normalizePath(path);
  const isWinePath = normalized.includes('/drive_c/');
  const displayPath = isWinePath ? (normalized.split('/drive_c/')[1] || path) : path;
  return formatUsersForDisplay(displayPath);
};

const getDisplayTitleForPath = (path: string, steamVdfPath?: string | null) => {
  if (path.startsWith('steam://')) return 'Steam Library';
  if (path.startsWith('retroachievements://')) return 'RetroAchievements';
  if (path.startsWith('xbox://')) return 'Xbox Live';
  const normalized = normalizePath(path);
  const isWinePath = normalized.includes('/drive_c/');
  const crackerName = getCrackerName(path);
  const prefixLabel = getPrefixLabel(path);
  const preview = getPathPreview(path, steamVdfPath);
  if (isWinePath) {
    return [crackerName, getPathTitle(preview, prefixLabel)].filter(Boolean).join(' · ');
  }
  return getPathTitle(preview, path);
};

const PathRow: React.FC<{
  path: string;
  isSelected: boolean;
  existingAchievementCount: number | null;
  lastModified: Date | null;
  steamVdfPath?: string | null;
  steamVdfLastModified?: Date | null;
  newAchievementCount: number;
  onSelect: () => void;
}> = ({
  path,
  isSelected,
  existingAchievementCount,
  lastModified,
  steamVdfPath,
  steamVdfLastModified,
  newAchievementCount,
  onSelect,
}) => {
  const { t } = useI18n();
  const { dateFormat, timeFormat } = useTheme();
  const isSteam = path.startsWith('steam://');
  const isRetroAchievements = path.startsWith('retroachievements://');
  const isXbox = path.startsWith('xbox://');
  const hasExistingFile = existingAchievementCount !== null && !isSteam && !isRetroAchievements && !isXbox;
  const prefixLabel = getPrefixLabel(path);
  const displayPathFormatted = getPathPreview(path, steamVdfPath);
  const displayTitle = getDisplayTitleForPath(path, steamVdfPath);

  const activeDate = isSteam ? steamVdfLastModified : lastModified;
  const formattedDate = activeDate ? formatDateObj(activeDate, dateFormat, timeFormat) : null;

  return (
    <div
      role="radio"
      aria-checked={isSelected}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        'group flex items-center gap-3 rounded-(--radius-card) px-3.5 py-2.5 transition-colors duration-150 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
        isSelected
          ? 'bg-primary/[0.09] hover:bg-primary/[0.12]'
          : 'bg-card hover:bg-secondary/50'
      )}
    >
      <div
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-150',
          isSelected
            ? 'bg-primary/15 text-primary'
            : 'bg-secondary/70 text-muted-foreground-1 group-hover:text-foreground'
        )}
      >
        {isSteam ? (
          <SteamBrandIcon className="size-4.5" />
        ) : isRetroAchievements ? (
          <RetroAchievementsIcon className="size-4.5" />
        ) : isXbox ? (
          <XboxIcon className="size-4.5" />
        ) : prefixLabel === 'Hydra Launcher prefix' ? (
          <HydraIcon className="size-4.5" />
        ) : (
          <FolderIcon className="size-4.5" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <p className="truncate text-sm font-medium text-foreground">
            {displayTitle}
          </p>
          {formattedDate && (
            <span className="shrink-0 text-[11px] text-muted-foreground-2 tabular-nums">
              {formattedDate}
            </span>
          )}
        </div>
        <p
          className="mt-0.5 truncate text-xs text-muted-foreground-2"
          title={displayPathFormatted}
        >
          {displayPathFormatted}
        </p>
      </div>

      <div
        className={cn(
          'inline-flex h-5 shrink-0 items-center overflow-hidden rounded-md transition-colors duration-150',
          isSelected ? 'bg-secondary/90' : 'bg-secondary/60'
        )}
      >
        <span
          className={cn(
            'inline-flex h-full items-center px-1.5 text-[11px] font-medium tabular-nums whitespace-nowrap',
            hasExistingFile ? 'text-foreground/90' : 'text-muted-foreground-2'
          )}
        >
          {isSteam
            ? 'Steam'
            : isRetroAchievements
              ? 'RA'
              : isXbox
                ? 'Xbox'
                : hasExistingFile
                  ? `${existingAchievementCount} → ${newAchievementCount}`
                  : t('unlockModal.newPath')}
        </span>
        <span
          className={cn(
            'inline-flex size-5 items-center justify-center transition-colors duration-150',
            isSelected
              ? 'bg-primary text-primary-foreground'
              : 'bg-secondary/80 text-transparent group-hover:text-muted-foreground-2/60'
          )}
        >
          <CheckIcon className="size-3" />
        </span>
      </div>
    </div>
  );
};

type ProviderKey = 'steam' | 'retroachievements' | 'xbox' | 'hydra' | 'global';

interface ProviderGroup {
  key: ProviderKey;
  title: string;
  paths: string[];
  icon: React.ReactNode;
}

const UnlockModal: React.FC<UnlockModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  game,
  newAchievementCount,
}) => {
  const { t } = useI18n();
  const { games: monitoredGames } = useMonitoredAchievements();
  const [selectedPath, setSelectedPath] = useState('');
  const [gameWinePaths, setGameWinePaths] = useState<string[]>([]);
  const [globalPaths, setGlobalPaths] = useState<string[]>([]);
  const [steamVdfPath, setSteamVdfPath] = useState<string | null>(null);
  const [steamVdfLastModified, setSteamVdfLastModified] = useState<Date | null>(null);
  const [iniLastModifiedByPath, setIniLastModifiedByPath] = useState<Record<string, Date | null>>({});
  const [hasSteamPathForCurrentGame, setHasSteamPathForCurrentGame] = useState(false);
  const [hasRetroAchievementsWebSession, setHasRetroAchievementsWebSession] = useState(false);
  const [activeProvider, setActiveProvider] = useState<ProviderKey>('steam');
  const [pathFilter, setPathFilter] = useState('');
  const [headerImageFailed, setHeaderImageFailed] = useState(false);

  const isLinux = getAppPlatform() === 'linux';
  const isRetroAchievementsGame =
    (game as any)?.source === 'retroachievements' ||
    (game as any)?.directory === 'retroachievements://';
  const isXboxGame =
    (game as any)?.source === 'xbox' ||
    (game as any)?.directory === 'xbox://';
  const isIsolatedSource = isRetroAchievementsGame || isXboxGame;

  useEffect(() => {
    if (!isOpen) return;

    if (isXboxGame) {
      setSelectedPath(`xbox://${(game as any)?.serviceConfigId || ''}`);
    } else if (isRetroAchievementsGame) {
      setSelectedPath('retroachievements://');
    } else {
      setSelectedPath('');
    }
    setPathFilter('');
    setIniLastModifiedByPath({});
    setHasSteamPathForCurrentGame(false);
    setHeaderImageFailed(false);
    setGameWinePaths([]);
    setGlobalPaths([]);

    const gameId = game?.id?.toString();
    getMonitoredDirectories()
      .then((dirs: any[]) => {
        const paths = dirs
          .filter((d: any) => d.enabled && !isHydraWinePrefixPath(d.path))
          .map((d: any) => d.path)
          .filter((path: string) => !path.startsWith('steam://'));
        setGlobalPaths(Array.from(new Set(paths)));
      })
      .catch(() => setGlobalPaths([]));

    if (isLinux && gameId) {
      getGameWinePaths(gameId)
        .then((dirs: any[]) => {
          const paths = dirs.filter((d: any) => d.enabled).map((d: any) => d.path);
          setGameWinePaths(paths);
        })
        .catch(() => setGameWinePaths([]));
    }

    getSteamGames()
      .then((steamGames: any[]) => {
        const found =
          Array.isArray(steamGames) &&
          steamGames.some((g: any) => g?.gameId?.toString() === gameId);
        setHasSteamPathForCurrentGame(found);
      })
      .catch(() => setHasSteamPathForCurrentGame(false));

    getSteamLibraryInfo()
      .then((info: any) => {
        setSteamVdfPath(info?.vdfPath ?? null);
        setSteamVdfLastModified(
          info?.lastModified ? new Date(info.lastModified * 1000) : null
        );
      })
      .catch(() => {
        setSteamVdfPath(null);
        setSteamVdfLastModified(null);
      });

    loadSettings()
      .then((settings) => {
        setHasRetroAchievementsWebSession(
          !!String(settings?.retroAchievementsWebCookie || '').trim()
        );
      })
      .catch(() => setHasRetroAchievementsWebSession(false));
  }, [isOpen, game, isLinux]);

  useEffect(() => {
    if (!isOpen || !game) return;

    const localPaths = isLinux ? [...gameWinePaths, ...globalPaths] : globalPaths;
    const allPaths = Array.from(
      new Set([...(hasSteamPathForCurrentGame ? ['steam://'] : []), ...localPaths])
    );

    const iniPaths = allPaths.filter((p) => !p.startsWith('steam://'));
    if (iniPaths.length === 0) return;

    let cancelled = false;
    Promise.all(
      iniPaths.map(async (path) => {
        try {
          const ts = await getAchievementIniLastModified(game.id.toString(), path);
          return [path, ts ? new Date(ts * 1000) : null] as const;
        } catch {
          return [path, null] as const;
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      const map: Record<string, Date | null> = {};
      for (const [path, date] of entries) map[path] = date;
      setIniLastModifiedByPath(map);
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, game, monitoredGames, hasSteamPathForCurrentGame, gameWinePaths, globalPaths, isLinux]);

  const getExistingFileInfo = (path: string) => {
    const gameInPath = monitoredGames.find(
      (g) => g.gameId === game.id.toString() && g.directory === path
    );
    if (gameInPath) {
      return {
        count: gameInPath.achievements.length,
        lastModified: iniLastModifiedByPath[path] ?? gameInPath.lastModified,
      };
    }
    return null;
  };

  const handleConfirm = () => {
    if (selectedPath) {
      onConfirm(selectedPath);
    }
  };

  const steamPaths = !isIsolatedSource && hasSteamPathForCurrentGame ? ['steam://'] : [];
  const retroAchievementsPaths = isRetroAchievementsGame ? ['retroachievements://'] : [];
  const xboxPaths = isXboxGame ? [`xbox://${(game as any)?.serviceConfigId || ''}`] : [];
  const hydraPaths = !isIsolatedSource ? gameWinePaths : [];
  const globalOnlyPaths = !isIsolatedSource ? globalPaths.filter((p) => !hydraPaths.includes(p)) : [];

  const steamArtUrl = (isRetroAchievementsGame || isXboxGame)
    ? ((game as any).imageUrl || (game as any).logoUrl || getSteamHeaderUrl(game.id))
    : getSteamHeaderUrl(game.id);

  const providerGroups = useMemo<ProviderGroup[]>(() => [
    {
      key: 'steam',
      title: 'Steam',
      paths: steamPaths,
      icon: <SteamBrandIcon className="size-4" />,
    },
    {
      key: 'retroachievements',
      title: 'RetroAchievements',
      paths: retroAchievementsPaths,
      icon: <RetroAchievementsIcon className="size-4" />,
    },
    {
      key: 'xbox',
      title: 'Xbox Live',
      paths: xboxPaths,
      icon: <XboxIcon className="size-4" />,
    },
    ...(isLinux
      ? [
          {
            key: 'hydra' as const,
            title: 'Hydra',
            paths: hydraPaths,
            icon: <HydraIcon className="size-4" />,
          },
        ]
      : []),
    {
      key: 'global',
      title: t('unlockModal.globalPaths'),
      paths: globalOnlyPaths,
      icon: <FolderIcon className="size-4" />,
    },
  ], [globalOnlyPaths, hydraPaths, isLinux, retroAchievementsPaths, steamPaths, t, xboxPaths]);

  const availableProviderGroups = useMemo(
    () => providerGroups.filter((group) => group.paths.length > 0),
    [providerGroups]
  );

  useEffect(() => {
    if (!isOpen) return;
    if (!availableProviderGroups.some((group) => group.key === activeProvider)) {
      setActiveProvider(availableProviderGroups[0]?.key || 'global');
    }
  }, [activeProvider, availableProviderGroups, isOpen]);

  const activeProviderGroup =
    availableProviderGroups.find((group) => group.key === activeProvider) ||
    availableProviderGroups[0] ||
    providerGroups[0];

  const { detectedPaths, otherPaths } = useMemo(() => {
    const query = pathFilter.trim().toLowerCase();
    const paths = activeProviderGroup?.paths ?? [];
    const filtered = query
      ? paths.filter((p) => {
          const title = getDisplayTitleForPath(p, steamVdfPath).toLowerCase();
          return title.includes(query) || p.toLowerCase().includes(query);
        })
      : paths;

    const detected: string[] = [];
    const other: string[] = [];

    for (const p of filtered) {
      const isSpecial = p.startsWith('steam://') || p.startsWith('retroachievements://');
      const existing = getExistingFileInfo(p);
      if (isSpecial || existing !== null) {
        detected.push(p);
      } else {
        other.push(p);
      }
    }

    return { detectedPaths: detected, otherPaths: other };
  }, [activeProviderGroup, pathFilter, steamVdfPath, monitoredGames, iniLastModifiedByPath, game.id]);

  useEffect(() => {
    if (!isOpen || selectedPath) return;
    if (detectedPaths.length === 1) {
      setSelectedPath(detectedPaths[0]);
    } else if (detectedPaths.length === 0 && otherPaths.length === 1) {
      setSelectedPath(otherPaths[0]);
    }
  }, [isOpen, selectedPath, detectedPaths, otherPaths]);

  if (!isOpen) return null;

  const showSteamCustomTimestampWarning = selectedPath.startsWith('steam://');
  const showRetroAchievementsCustomTimestampWarning = selectedPath.startsWith('retroachievements://');
  const hasAnyPath = availableProviderGroups.length > 0;
  const showSearch = (activeProviderGroup?.paths.length ?? 0) > 4;

  const renderPathItem = (path: string) => {
    const existingInfo = getExistingFileInfo(path);
    return (
      <PathRow
        key={path}
        path={path}
        isSelected={selectedPath === path}
        existingAchievementCount={existingInfo?.count ?? null}
        lastModified={existingInfo?.lastModified ?? null}
        steamVdfPath={steamVdfPath}
        steamVdfLastModified={steamVdfLastModified}
        newAchievementCount={newAchievementCount}
        onSelect={() => setSelectedPath(path)}
      />
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        showCloseButton={false}
        className="w-[94vw] max-w-[960px] sm:max-w-[960px] h-[580px] max-h-[84vh] flex flex-row gap-0 overflow-hidden p-0 bg-chrome rounded-(--radius-overlay) border-[0.5px] border-border-1 shadow-overlay"
      >
        <DialogTitle className="sr-only">{t('unlockModal.title')}</DialogTitle>

        {/* Left Column: Game + Providers + Actions */}
        <aside className="w-[260px] shrink-0 flex flex-col justify-between p-4 bg-chrome select-none">
          <div className="space-y-4">
            {/* Game Card */}
            <div className="space-y-2.5">
              {!headerImageFailed && steamArtUrl ? (
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-secondary">
                  <img
                    src={steamArtUrl}
                    alt={game.name}
                    onError={() => setHeaderImageFailed(true)}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-2.5 right-2.5 truncate text-xs font-medium text-white drop-shadow-sm">
                    {game.name}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-lg bg-secondary/60 p-2.5">
                  <FolderIcon className="size-4 shrink-0 text-muted-foreground-1" />
                  <span className="truncate text-sm font-medium text-foreground">
                    {game.name}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between px-1 text-xs text-muted-foreground-1">
                <span className="truncate">{t('unlockModal.title')}</span>
                <span className="shrink-0 rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-foreground">
                  {newAchievementCount}
                </span>
              </div>
            </div>

            {/* Providers */}
            {hasAnyPath && (
              <nav className="flex flex-col gap-1">
                {availableProviderGroups.map((group) => {
                  const isActive = group.key === activeProviderGroup.key;
                  return (
                    <button
                      key={group.key}
                      type="button"
                      onClick={() => {
                        setActiveProvider(group.key);
                        setPathFilter('');
                      }}
                      className={cn(
                        'flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors duration-100 cursor-pointer outline-none select-none',
                        isActive
                          ? 'bg-secondary text-foreground'
                          : 'text-muted-foreground-1 hover:bg-secondary/60 hover:text-foreground'
                      )}
                    >
                      <span className="shrink-0">{group.icon}</span>
                      <span className="min-w-0 flex-1 truncate text-left">{group.title}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground-2">
                        {group.paths.length}
                      </span>
                    </button>
                  );
                })}
              </nav>
            )}
          </div>

          {/* Bottom Actions inside Left Column */}
          <div className="space-y-2 pt-3">
            {(showSteamCustomTimestampWarning || showRetroAchievementsCustomTimestampWarning || isXboxGame) && (
              <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 p-2.5 text-[11px] leading-relaxed text-amber-300/90">
                <AlertTriangle className="size-3.5 shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <p>
                    {isXboxGame
                      ? t('unlockModal.xboxUnlockPermanentWarning')
                      : showRetroAchievementsCustomTimestampWarning
                        ? t('unlockModal.retroAchievementsCustomTimestampWarning')
                        : t('unlockModal.steamCustomTimestampWarning')}
                  </p>
                  {showRetroAchievementsCustomTimestampWarning && !hasRetroAchievementsWebSession && (
                    <p className="mt-1 text-amber-300/75">
                      {t('unlockModal.retroAchievementsWebSessionRequiredWarning')}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button
                onClick={handleConfirm}
                disabled={!selectedPath}
                className="flex-1 h-9 text-sm font-medium"
              >
                {t('unlockModal.unlockHere')}
              </Button>
              <DialogClose
                render={
                  <Button
                    variant="secondary"
                    size="icon"
                    className="size-9 shrink-0 text-muted-foreground-1 hover:text-foreground"
                    aria-label={t('unlockModal.cancel')}
                  />
                }
              >
                <XIcon className="size-4" />
              </DialogClose>
            </div>
          </div>
        </aside>

        {/* Right Column: Panel with Paths */}
        <div className="flex-1 min-w-0 m-2 ml-0 rounded-(--radius-panel) bg-panel flex flex-col overflow-hidden">
          {showSearch && (
            <div className="shrink-0 px-4 pt-3.5 pb-2">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground-2" />
                <input
                  type="text"
                  value={pathFilter}
                  onChange={(e) => setPathFilter(e.target.value)}
                  placeholder={t('unlockModal.filterPaths')}
                  className="h-8 w-full rounded-md bg-input/80 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground-2 outline-none hover:bg-input focus:bg-input focus:ring-1 focus:ring-ring/50 transition-colors"
                />
              </div>
            </div>
          )}

          <div className={cn('flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 pb-4 space-y-4', showSearch ? 'pt-1' : 'pt-4')}>
            {!hasAnyPath ? (
              <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2.5 rounded-(--radius-card) bg-card/50 p-8 text-center">
                <FolderIcon className="size-8 text-muted-foreground-2/50" />
                <p className="text-sm text-muted-foreground-2">
                  {t('unlockModal.noPathsFound')}
                </p>
              </div>
            ) : detectedPaths.length === 0 && otherPaths.length === 0 ? (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-center">
                <SearchIcon className="size-7 text-muted-foreground-2/40" />
                <p className="text-xs text-muted-foreground-2">
                  {t('unlockModal.noPathsFound')}
                </p>
              </div>
            ) : (
              <>
                {detectedPaths.length > 0 && (
                  <section className="space-y-1.5">
                    {otherPaths.length > 0 && (
                      <h3 className="px-1 text-xs font-medium text-muted-foreground-1">
                        {t('unlockModal.detectedPaths')}
                      </h3>
                    )}
                    <div className="grid gap-1.5" role="radiogroup">
                      {detectedPaths.map(renderPathItem)}
                    </div>
                  </section>
                )}

                {otherPaths.length > 0 && (
                  <section className="space-y-1.5">
                    {detectedPaths.length > 0 && (
                      <h3 className="px-1 text-xs font-medium text-muted-foreground-2">
                        {t('unlockModal.otherPaths')}
                      </h3>
                    )}
                    <div className="grid gap-1.5" role="radiogroup">
                      {otherPaths.map(renderPathItem)}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default UnlockModal;
