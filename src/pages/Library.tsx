import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { SteamSearchResult } from '../types';
import { useI18n } from '../contexts/I18nContext';
import { useMonitoredAchievements } from '../contexts/MonitoredAchievementsContext';
import { getAllSteamLibraryGames, getHydraLibraryGames, getRetroAchievementsLibraryGames, getXboxLibraryGames, HydraLibraryGame } from '../tauri-api';
import AlphabetScrollbar from '../components/AlphabetScrollbar';
import { LibraryIcon, SteamBrandIcon, WarningIcon, PlatinumIcon, CheckIcon, RetroAchievementsIcon, HydraIcon, XboxIcon } from '../components/Icons';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';
import {
  getSteamBackgroundFallbackUrls,
} from '@/lib/steam-assets';
import { GameCard } from '@/components/GameCard';
import { getRetroAchievementsGameImage } from '@/lib/retro-achievements-assets';
import {
  TitleBarFilterMenu,
  FilterSection,
  FilterCheckboxItem,
  FilterRadioItem,
  FilterSortItem,
} from '@/components/TitleBarFilterMenu';

interface SteamLibraryGame {
  gameId: string;
  name: string;
  achievementsTotal: number;
  achievementsCurrent: number;
  source: string;
  installed?: boolean;
  playtimeForever?: number;
  playtime2weeks?: number;
  rtimeLastPlayed?: number;
  imgIconUrl?: string;
  consoleName?: string | null;
  imageBoxArt?: string | null;
  imageIcon?: string | null;
  serviceConfigId?: string | null;
  isXbox360?: boolean;
  isEventBased?: boolean;
}

type SortKey = 'name' | 'playtime' | 'last_played';
type LibrarySourceFilter = 'all' | 'steam' | 'hydra' | 'retroachievements' | 'xbox';

const formatPlaytime = (minutes: number | undefined): string => {
  if (!minutes || minutes === 0) return '0h';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
};

const formatLastPlayed = (timestamp: number | undefined): string => {
  if (!timestamp || timestamp === 0) return 'Never';
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
  return `${Math.floor(diffDays / 365)} years ago`;
};

const LibraryGameCardInner: React.FC<{
  game: SteamLibraryGame;
  onGameSelect: (game: SteamSearchResult) => void;
}> = ({ game, onGameSelect }) => {
  const { t } = useI18n();
  const gameId = game.gameId;
  const isRetro = game.source === 'retroachievements';
  const isHydra = game.source === 'hydra';
  const isXbox = game.source === 'xbox';

  const fallbackImages = isRetro
    ? [getRetroAchievementsGameImage({ imageUrl: game.imageBoxArt, logoUrl: game.imageIcon })]
    : isXbox
      ? [game.imageBoxArt || '']
      : getSteamBackgroundFallbackUrls(gameId);
  const [imageIndex, setImageIndex] = useState(0);
  const [imageUrl, setImageUrl] = useState(fallbackImages[0]);
  const [isImageLoaded, setIsImageLoaded] = useState(false);
  const [backgroundFailed, setBackgroundFailed] = useState(false);

  useEffect(() => {
    setImageIndex(0);
    setImageUrl(fallbackImages[0]);
    setIsImageLoaded(false);
    setBackgroundFailed(false);
  }, [gameId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isImageLoaded) setIsImageLoaded(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [isImageLoaded]);

  const isCompleted = game.achievementsTotal > 0 && game.achievementsCurrent >= game.achievementsTotal;
  const isInstalled = game.installed === true;
  const progressPercent = game.achievementsTotal > 0 ? Math.round((game.achievementsCurrent / game.achievementsTotal) * 100) : 0;

  const handleImageError = () => {
    if (imageIndex < fallbackImages.length - 1) {
      const nextIndex = imageIndex + 1;
      setImageIndex(nextIndex);
      setImageUrl(fallbackImages[nextIndex]);
    } else {
      setIsImageLoaded(true);
      setBackgroundFailed(true);
    }
  };

  const handleSelect = () => {
    onGameSelect({
      id: parseInt(gameId),
      name: game.name,
      achievementsTotal: game.achievementsTotal,
      source: isXbox ? 'xbox' : isRetro ? 'retroachievements' : isHydra ? 'hydra' : 'steam',
      serviceConfigId: game.serviceConfigId,
      isXbox360: game.isXbox360,
      consoleName: game.consoleName,
      imageUrl: game.imageBoxArt,
      logoUrl: game.imageIcon,
    });
  };

  const SourceIcon = isXbox ? XboxIcon : isRetro ? RetroAchievementsIcon : isHydra ? HydraIcon : SteamBrandIcon;
  const sourceLabel = isXbox ? 'Xbox' : isRetro ? 'RetroAchievements' : isHydra ? 'Hydra' : 'Steam';

  const xboxWarningLabel = isXbox
    ? game.isXbox360
      ? t('gamesPage.xbox360ReadOnly')
      : game.isEventBased
        ? t('gamesPage.xboxEventBasedReadOnly')
        : undefined
    : undefined;

  return (
    <GameCard
      title={game.name}
      imageUrl={imageUrl}
      isImageLoaded={isImageLoaded}
      backgroundFailed={backgroundFailed}
      onImageLoad={() => setIsImageLoaded(true)}
      onImageError={handleImageError}
      steamLogoId={!isRetro && !isXbox ? gameId : undefined}
      sourceIcon={<SourceIcon className="h-3.5 w-3.5" />}
      sourceLabel={sourceLabel}
      warningLabel={xboxWarningLabel}
      consoleName={isRetro ? game.consoleName : undefined}
      isInstalled={!isRetro && !isHydra && !isXbox ? isInstalled : undefined}
      installedLabel={isInstalled ? t('libraryPage.installed') : t('libraryPage.notInstalled')}
      isCompleted={isCompleted}
      completedLabel={t('gamesPage.platinum')}
      metadata={
        !isRetro && (game.playtimeForever || game.rtimeLastPlayed) ? (
          <>
            {game.playtimeForever ? <span className="truncate">{formatPlaytime(game.playtimeForever)}</span> : null}
            {game.rtimeLastPlayed ? <span className="truncate">{formatLastPlayed(game.rtimeLastPlayed)}</span> : null}
          </>
        ) : undefined
      }
      achievementsCurrent={game.achievementsCurrent}
      achievementsTotal={game.achievementsTotal}
      progressPercent={progressPercent}
      onClick={handleSelect}
    />
  );
};

const LibraryGameCard = React.memo(LibraryGameCardInner);

const sourceOptions: { value: LibrarySourceFilter; label: string; icon: React.ReactNode }[] = [
  { value: 'all', label: 'All Sources', icon: <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg> },
  { value: 'steam', label: 'Steam', icon: <SteamBrandIcon className="h-3.5 w-3.5" /> },
  { value: 'hydra', label: 'Hydra', icon: <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg> },
  { value: 'retroachievements', label: 'RetroAchievements', icon: <RetroAchievementsIcon className="h-3.5 w-3.5" /> },
  { value: 'xbox', label: 'Xbox', icon: <XboxIcon className="h-3.5 w-3.5" /> },
];

const LibraryContent: React.FC<{ onGameSelect: (game: SteamSearchResult) => void; searchQuery: string }> = ({ onGameSelect, searchQuery }) => {
  const { t } = useI18n();
  const { games: monitoredGames } = useMonitoredAchievements();
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' });
  const [libraryGames, setLibraryGames] = useState<SteamLibraryGame[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeAlphaChar, setActiveAlphaChar] = useState<string | null>(null);
  const gameRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Filter state
  const [filterOpen, setFilterOpen] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<LibrarySourceFilter>('all');
  const [hideInstalled, setHideInstalled] = useState(false);
  const [hideNotInstalled, setHideNotInstalled] = useState(false);
  const [hideZeroAchievements, setHideZeroAchievements] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hide_zero_achievements') !== 'false';
    } catch {
      return true;
    }
  });
  const toggleHideZeroAchievements = () => {
    setHideZeroAchievements((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('hide_zero_achievements', String(next));
      } catch { /* ignore */ }
      return next;
    });
  };
  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;

    const CACHE_KEY = 'steam_library_cache';

    // Load cache immediately to show something while fetching
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      try {
        setLibraryGames(JSON.parse(cached));
        setIsLoading(false);
      } catch { /* ignore bad cache */ }
    }

    // Fetch each source independently so a slow/failing backend never blocks the others
    setIsLoading(!cached);
    setError(null);

    const sources: {
      steam: SteamLibraryGame[];
      hydra: HydraLibraryGame[];
      retro: any[];
      xbox: any[];
    } = {
      steam: [],
      hydra: [],
      retro: [],
      xbox: [],
    };
    let pendingSources = 4;

    const rebuildMerged = (hasNewItems: boolean) => {
      pendingSources -= 1;

      const steamMap = new Map<string, SteamLibraryGame>();
      const clonedSteam = sources.steam.map((g) => ({ ...g }));
      for (const game of clonedSteam) {
        steamMap.set(game.gameId, game);
      }

      const merged = [...clonedSteam];
      for (const hg of sources.hydra) {
        if (hg.isDeleted) continue;
        if (hg.shop !== 'steam') continue;
        if (!hg.objectId) continue;

        const existingSteam = steamMap.get(hg.objectId);
        if (existingSteam) {
          if (existingSteam.achievementsTotal === 0 && (hg.achievementCount || 0) > 0) {
            existingSteam.achievementsTotal = hg.achievementCount || 0;
          }
          if (existingSteam.achievementsCurrent === 0 && (hg.unlockedAchievementCount || 0) > 0) {
            existingSteam.achievementsCurrent = hg.unlockedAchievementCount || 0;
          }
          continue;
        }

        merged.push({
          gameId: hg.objectId,
          name: hg.title,
          achievementsTotal: hg.achievementCount || 0,
          achievementsCurrent: hg.unlockedAchievementCount || 0,
          source: 'hydra',
          installed: false,
          playtimeForever: hg.playTimeInMilliseconds
            ? Math.floor(hg.playTimeInMilliseconds / 60000)
            : undefined,
          rtimeLastPlayed: hg.lastTimePlayed
            ? Math.floor(new Date(hg.lastTimePlayed).getTime() / 1000)
            : undefined,
          imgIconUrl: hg.iconUrl || undefined,
        });
      }

      for (const rg of sources.retro) {
        merged.push({
          gameId: String(rg.id),
          name: rg.title,
          achievementsTotal: rg.achievementsTotal || 0,
          achievementsCurrent: rg.achievementsCurrent || 0,
          source: 'retroachievements',
          consoleName: rg.consoleName || null,
          imageBoxArt: rg.imageBoxArt || null,
          imageIcon: rg.imageIcon || null,
        });
      }

      for (const xg of sources.xbox) {
        merged.push({
          gameId: xg.titleId,
          name: xg.name,
          achievementsTotal: xg.achievementsTotal || 0,
          achievementsCurrent: xg.achievementsCurrent || 0,
          source: 'xbox',
          rtimeLastPlayed: xg.lastTimePlayed || undefined,
          imageBoxArt: xg.displayImage || null,
          serviceConfigId: xg.serviceConfigId,
          isXbox360: xg.isXbox360,
          isEventBased: xg.isEventBased,
        });
      }

      if (merged.length > 0 || pendingSources <= 0) {
        setLibraryGames(merged);
        if (pendingSources <= 0) {
          console.log(`[Library] Steam: ${sources.steam.length}, Hydra: ${sources.hydra.length}, RetroAchievements: ${sources.retro.length}, Xbox: ${sources.xbox.length} -> Merged: ${merged.length}`);
          localStorage.setItem(CACHE_KEY, JSON.stringify(merged));
        }
      }
      if (hasNewItems || pendingSources <= 0) {
        setIsLoading(false);
      }
    };

    getAllSteamLibraryGames()
      .then((res) => {
        sources.steam = res;
        rebuildMerged(res.length > 0);
      })
      .catch((err) => {
        console.error('[Library] Failed to load Steam library:', err);
        rebuildMerged(false);
      });

    getHydraLibraryGames()
      .then((res) => {
        sources.hydra = res;
        rebuildMerged(res.length > 0);
      })
      .catch((err) => {
        console.error('[Library] Failed to load Hydra library:', err);
        rebuildMerged(false);
      });

    getRetroAchievementsLibraryGames()
      .then((res) => {
        sources.retro = res;
        rebuildMerged(res.length > 0);
      })
      .catch((err) => {
        console.error('[Library] Failed to load RetroAchievements library:', err);
        rebuildMerged(false);
      });

    getXboxLibraryGames()
      .then((res) => {
        sources.xbox = res;
        rebuildMerged(res.length > 0);
      })
      .catch((err) => {
        console.error('[Library] Failed to load Xbox library:', err);
        rebuildMerged(false);
      });
  }, []);

  const enrichedLibraryGames = useMemo(() => {
    if (!monitoredGames.length) return libraryGames;

    const monitoredByGameId = new Map<string, { total: number; unlocked: number }>();
    for (const mg of monitoredGames) {
      const unlocked = mg.achievements.filter((a) => a.achieved).length;
      const total = mg.totalAchievements ?? mg.achievements.length;
      const prev = monitoredByGameId.get(mg.gameId);
      if (!prev || unlocked > prev.unlocked || total > prev.total) {
        monitoredByGameId.set(mg.gameId, {
          total: Math.max(total, prev?.total ?? 0),
          unlocked: Math.max(unlocked, prev?.unlocked ?? 0),
        });
      }
    }

    return libraryGames.map((game) => {
      const monitored = monitoredByGameId.get(game.gameId);
      if (!monitored) return game;

      const nextTotal = game.achievementsTotal > 0 ? game.achievementsTotal : monitored.total;
      const nextCurrent =
        game.achievementsCurrent > 0
          ? game.achievementsCurrent
          : Math.min(monitored.unlocked, nextTotal || monitored.unlocked);

      if (nextTotal === game.achievementsTotal && nextCurrent === game.achievementsCurrent) {
        return game;
      }

      return {
        ...game,
        achievementsTotal: nextTotal,
        achievementsCurrent: nextCurrent,
      };
    });
  }, [libraryGames, monitoredGames]);

  // Source match counts
  const sourceMatchCounts = useMemo(() => {
    const counts: Record<string, number> = { steam: 0, hydra: 0, retroachievements: 0, xbox: 0 };
    for (const game of enrichedLibraryGames) {
      const src = game.source || 'steam';
      if (src in counts) counts[src]++;
    }
    return counts;
  }, [enrichedLibraryGames]);

  const { filteredGames, hiddenCount } = useMemo(() => {
    let hidden = 0;
    const filtered = enrichedLibraryGames.filter(game => {
      const name = (game.name || '').toLowerCase();
      const query = searchQuery.toLowerCase();
      if (query && !name.includes(query) && !game.gameId.includes(query)) return false;

      // Source filter
      const gameSource = game.source || 'steam';
      if (sourceFilter !== 'all' && gameSource !== sourceFilter) return false;

      // Status filters
      const isInstalled = game.installed === true;
      if (hideInstalled && isInstalled) { hidden++; return false; }
      if (hideNotInstalled && !isInstalled) { hidden++; return false; }

      // Zero achievements filter
      if (hideZeroAchievements && (game.achievementsTotal ?? 0) <= 0) { hidden++; return false; }

      return true;
    });

    // Sort
    filtered.sort((a, b) => {
      let valA: any;
      let valB: any;

      switch (sortConfig.key) {
        case 'name':
          valA = (a.name || '').toLowerCase();
          valB = (b.name || '').toLowerCase();
          break;
        case 'playtime':
          valA = a.playtimeForever || 0;
          valB = b.playtimeForever || 0;
          break;
        case 'last_played':
          valA = a.rtimeLastPlayed || 0;
          valB = b.rtimeLastPlayed || 0;
          break;
        default:
          return 0;
      }

      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return { filteredGames: filtered, hiddenCount: hidden };
  }, [enrichedLibraryGames, searchQuery, sortConfig, sourceFilter, hideInstalled, hideNotInstalled, hideZeroAchievements]);


  const getGameLetter = useCallback((game: SteamLibraryGame): string => {
    const first = (game.name || game.gameId || '')[0] || '#';
    if (/[0-9]/.test(first)) return '#';
    return first.toUpperCase();
  }, []);

  const availableChars = useMemo(() => {
    const chars = new Set<string>();
    for (const game of filteredGames) {
      chars.add(getGameLetter(game));
    }
    return chars;
  }, [filteredGames, getGameLetter]);

  const scrollLockRef = useRef(0);

  const scrollToChar = useCallback((char: string) => {
    const target = char === '0-9' ? '#' : char;
    for (const game of filteredGames) {
      if (getGameLetter(game) === target) {
        const el = gameRefs.current.get(game.gameId)
          || scrollRef.current?.querySelector(`[data-alpha-ref="${game.gameId}"]`);
        if (el) {
          scrollLockRef.current = Date.now() + 800;
          setActiveAlphaChar(char);
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
    }
  }, [filteredGames, getGameLetter]);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || filteredGames.length === 0) return;

    let ticking = false;
    let lastScrollTop = container.scrollTop;
    const onScroll = () => {
      if (Date.now() < scrollLockRef.current) return;
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const scrollTop = container.scrollTop;
        const goingDown = scrollTop >= lastScrollTop;
        lastScrollTop = scrollTop;
        const targetY = goingDown ? scrollTop + container.clientHeight : scrollTop;

        // Binary search in O(log N) using offsetTop instead of scanning every card with getBoundingClientRect.
        let lo = 0;
        let hi = filteredGames.length - 1;
        let bestIdx = 0;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const el = gameRefs.current.get(filteredGames[mid].gameId);
          if (!el) {
            lo = mid + 1;
            continue;
          }
          const top = el.offsetTop;
          if (goingDown) {
            if (top <= targetY) {
              bestIdx = mid;
              lo = mid + 1;
            } else {
              hi = mid - 1;
            }
          } else {
            const bottom = top + el.offsetHeight;
            if (bottom >= targetY) {
              bestIdx = mid;
              hi = mid - 1;
            } else {
              lo = mid + 1;
            }
          }
        }

        const matchedGame = filteredGames[bestIdx];
        if (matchedGame) {
          const raw = getGameLetter(matchedGame);
          const letter = raw === '#' ? '0-9' : raw;
          setActiveAlphaChar((prev) => (prev === letter ? prev : letter));
        }
      });
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    return () => container.removeEventListener('scroll', onScroll);
  }, [filteredGames, getGameLetter]);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <TitleBarFilterMenu
        title={t('searchPage.searchFilters')}
        open={filterOpen}
        onOpenChange={setFilterOpen}
      >
        <FilterSection label={t('filters.source')} defaultOpen>
          {sourceOptions.map((option) => (
            <FilterRadioItem
              key={option.value}
              name="library-source"
              value={option.value}
              label={option.value === 'all' ? t('filters.allSources') : option.label}
              icon={option.icon}
              checked={sourceFilter === option.value}
              onChange={() => setSourceFilter(option.value)}
              count={option.value !== 'all' ? sourceMatchCounts[option.value] : undefined}
            />
          ))}
        </FilterSection>
        <div className="h-px bg-border mx-1" />
        <FilterSection label={t('filters.status')} defaultOpen>
          <FilterCheckboxItem label={t('libraryPage.installed')} checked={!hideInstalled} onChange={() => setHideInstalled(!hideInstalled)} count={libraryGames.filter(g => g.installed === true).length} />
          <FilterCheckboxItem label={t('libraryPage.notInstalled')} checked={!hideNotInstalled} onChange={() => setHideNotInstalled(!hideNotInstalled)} count={libraryGames.filter(g => g.installed === false).length} />
          <FilterCheckboxItem label={t('filters.hideZeroAchievements')} checked={hideZeroAchievements} onChange={toggleHideZeroAchievements} count={enrichedLibraryGames.filter(g => (g.achievementsTotal ?? 0) <= 0).length} />
        </FilterSection>
        <div className="h-px bg-border mx-1" />
        <FilterSection label={t('filters.sort')} defaultOpen>
          {(['name', 'playtime', 'last_played'] as SortKey[]).map((key) => (
            <FilterSortItem
              key={key}
              label={key === 'name' ? t('filters.sortName') : key === 'playtime' ? t('filters.sortPlaytime') : t('filters.sortLastPlayed')}
              active={sortConfig.key === key}
              direction={sortConfig.direction}
              onClick={() => setSortConfig(current => ({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }))}
            />
          ))}
        </FilterSection>
      </TitleBarFilterMenu>

      <div className="flex-grow flex overflow-hidden pb-4 gap-2">
        <div ref={scrollRef} className="relative flex-1 overflow-y-auto no-scrollbar">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 pt-2 pb-5 overflow-visible">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="aspect-[16/9] rounded-(--radius-card) overflow-hidden">
                <Skeleton className="w-full h-full" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <WarningIcon className="text-yellow-500 text-5xl mb-4" />
            <p className="text-sm text-muted-foreground mb-2">{t('libraryPage.error')}</p>
            <p className="text-xs text-muted-foreground/70 max-w-md">{error}</p>
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <LibraryIcon className="text-muted-foreground/30 text-6xl mb-4" />
            <p className="text-sm text-muted-foreground">{t('libraryPage.noResults')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 pt-2 pb-5 overflow-visible">
            {filteredGames.map(game => (
              <div
                key={game.gameId}
                className="[content-visibility:auto] [contain-intrinsic-size:auto_180px]"
                ref={(el) => {
                  if (el) gameRefs.current.set(game.gameId, el);
                  else gameRefs.current.delete(game.gameId);
                }}
              >
                <LibraryGameCard
                  game={game}
                  onGameSelect={onGameSelect}
                />
              </div>
            ))}
          </div>
        )}
        </div>

        {!isLoading && filteredGames.length > 0 && (
          <div className="flex-shrink-0 h-full pt-2 pb-5">
            <AlphabetScrollbar
              onCharSelect={scrollToChar}
              activeChar={activeAlphaChar}
              availableChars={availableChars}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default LibraryContent;
