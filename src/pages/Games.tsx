import React, { useState, useEffect } from 'react';
import { SteamSearchResult } from '../types';
import { useMonitoredAchievements } from '../contexts/MonitoredAchievementsContext';
import { useI18n } from '../contexts/I18nContext';
import { GameAchievements } from '../types';
import { PlatinumIcon, SteamBrandIcon, HydraIcon, WarningIcon, RetroAchievementsIcon, XboxIcon } from '../components/Icons';
import { getGameAchievements, getRetroAchievementsRecentGames, getXboxLibraryGames } from '../tauri-api';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import {
  getSteamBackgroundFallbackUrls,
} from '@/lib/steam-assets';
import { GameCard } from '@/components/GameCard';
import { getRetroAchievementsGameImage } from '@/lib/retro-achievements-assets';
import { TitleBarFilterMenu, FilterSection, FilterRadioItem, FilterCheckboxItem, FilterSortItem } from '@/components/TitleBarFilterMenu';

const useGameProgress = (game: GameAchievements, isContextLoading: boolean) => {
  const { gameNames } = useMonitoredAchievements();
  const gameId = game.gameId;
  const source = (game as any).source;
  const isSteam = source === 'steam' || source === 'both';
  const isRetroAchievements = source === 'retroachievements';
  const isXbox = source === 'xbox';
  const isHydra = !isSteam && !isRetroAchievements && !isXbox;
  const achievementsCurrent = isSteam || isRetroAchievements || isXbox ? (game as any).achievementsCurrent : game.achievements.filter(a => a.achieved).length;
  const gameName = gameNames[gameId] || (game as any).name || gameId;
  const hasInitialTotal = isSteam || isRetroAchievements || isXbox;
  const [totalAchievements, setTotalAchievements] = useState<number | null>(hasInitialTotal ? (game as any).achievementsTotal : null);
  const [totalFetched, setTotalFetched] = useState(hasInitialTotal);

  useEffect(() => {
    if (hasInitialTotal || totalFetched) return;

    const fetchTotalAchievements = async () => {
      try {
        const gameAchievements = await getGameAchievements(gameId);
        if (gameAchievements && gameAchievements.achievements) {
          setTotalAchievements(gameAchievements.achievements.length);
        }
      } catch (error) {
        setTotalAchievements(game.achievements.length);
      } finally {
        setTotalFetched(true);
      }
    };
    fetchTotalAchievements();
  }, [gameId, hasInitialTotal, totalFetched]);

  const finalTotal = hasInitialTotal
    ? Math.max(Number((game as any).achievementsTotal || 0), totalAchievements ?? 0)
    : (totalAchievements ?? game.achievements.length);
  const isCompleted = finalTotal > 0 && achievementsCurrent >= finalTotal;
  const progressPercent = finalTotal > 0 ? Math.round((achievementsCurrent / finalTotal) * 100) : 0;
  const toSteamSearchResult = (): SteamSearchResult => ({
    id: parseInt(gameId),
    name: gameName,
    achievementsTotal: finalTotal,
    source: isXbox ? 'xbox' : isRetroAchievements ? 'retroachievements' : isHydra ? 'hydra' : 'steam',
    serviceConfigId: (game as any).serviceConfigId,
    isXbox360: (game as any).isXbox360,
    consoleName: (game as any).consoleName,
    imageUrl: (game as any).imageUrl,
    logoUrl: (game as any).logoUrl,
  });

  return {
    gameId,
    source,
    isSteam,
    isRetroAchievements,
    isXbox,
    isHydra,
    achievementsCurrent,
    gameName,
    finalTotal,
    isCompleted,
    progressPercent,
    toSteamSearchResult,
    isReady: !isContextLoading && totalFetched,
  };
};

const MonitoredGameCard: React.FC<{
  game: GameAchievements;
  onGameSelect: (game: SteamSearchResult) => void;
}> = ({ game, onGameSelect }) => {
  const { t } = useI18n();
  const { isLoading } = useMonitoredAchievements();
  const { gameId, isSteam, isRetroAchievements, isXbox, isHydra, achievementsCurrent, gameName, finalTotal, isCompleted, progressPercent, toSteamSearchResult, isReady } = useGameProgress(game, isLoading);

  const fallbackImages = isRetroAchievements
    ? [getRetroAchievementsGameImage(game as any)]
    : isXbox
      ? [(game as any).imageUrl || '']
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

  if (!isReady) {
    return (
      <div className="aspect-[16/9] rounded-(--radius-card) overflow-hidden">
        <Skeleton className="w-full h-full" />
      </div>
    );
  }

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

  const SourceIcon = isXbox ? XboxIcon : isRetroAchievements ? RetroAchievementsIcon : isSteam ? SteamBrandIcon : HydraIcon;
  const sourceLabel = isXbox ? 'Xbox' : isRetroAchievements ? 'RetroAchievements' : isSteam ? 'Steam' : 'Hydra';

  return (
    <GameCard
      title={gameName}
      imageUrl={imageUrl}
      isImageLoaded={isImageLoaded}
      backgroundFailed={backgroundFailed}
      onImageLoad={() => setIsImageLoaded(true)}
      onImageError={handleImageError}
      steamLogoId={!isRetroAchievements && !isXbox ? gameId : undefined}
      sourceIcon={<SourceIcon className="h-3.5 w-3.5" />}
      sourceLabel={sourceLabel}
      isCompleted={isCompleted}
      completedLabel={t('gamesPage.platinum')}
      achievementsCurrent={achievementsCurrent}
      achievementsTotal={finalTotal}
      progressPercent={progressPercent}
      onClick={() => onGameSelect(toSteamSearchResult())}
    />
  );
};

type SortKey = 'recent' | 'name' | 'path' | 'progress';

const toEpochMs = (val: Date | number | undefined | null): number => {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'number') return val > 1e12 ? val : val * 1000;
  const parsed = new Date(val as any).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const GamesContent: React.FC<{ onGameSelect: (game: SteamSearchResult) => void; searchQuery: string }> = ({ onGameSelect, searchQuery }) => {
  const { t } = useI18n();
  const { games, gameNames, isLoading: isContextLoading } = useMonitoredAchievements();
  const [platformFilter, setPlatformFilter] = useState<'all' | 'steam' | 'retroachievements' | 'xbox' | 'local'>('all');
  const [retroGames, setRetroGames] = useState<GameAchievements[]>([]);
  const [xboxGames, setXboxGames] = useState<GameAchievements[]>([]);
  const [isRetroGamesLoading, setIsRetroGamesLoading] = useState(true);
  const [hideZeroAchievements, setHideZeroAchievements] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hide_zero_achievements') !== 'false';
    } catch {
      return true;
    }
  });
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({ key: 'recent', direction: 'desc' });

  const toggleHideZeroAchievements = () => {
    setHideZeroAchievements((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('hide_zero_achievements', String(next));
      } catch { /* ignore */ }
      return next;
    });
  };

  const getTotalAchievements = (game: GameAchievements): number =>
    Number((game as any).achievementsTotal ?? (game as any).totalAchievements ?? game.achievements?.length ?? 0);

  const allLoadedGames = React.useMemo(
    () => [...games, ...retroGames, ...xboxGames],
    [games, retroGames, xboxGames],
  );

  const zeroAchievementsCount = React.useMemo(
    () => allLoadedGames.filter((g) => getTotalAchievements(g) <= 0).length,
    [allLoadedGames],
  );

  const filteredAndSortedGames = React.useMemo(() => {
    let result = allLoadedGames.filter(game => {
      const name = (gameNames[game.gameId] || (game as any).name || '').toLowerCase();
      const query = searchQuery.toLowerCase();
      const matchesSearch = name.includes(query) || game.gameId.includes(query);

      const source = (game as any).source;
      const isSteam = source === 'steam' || source === 'both';
      const isRetroAchievements = source === 'retroachievements';
      const isXbox = source === 'xbox';
      const isLocal = source !== 'steam' && source !== 'xbox';
      const matchesPlatform =
        platformFilter === 'all' ||
        (platformFilter === 'steam' && isSteam) ||
        (platformFilter === 'retroachievements' && isRetroAchievements) ||
        (platformFilter === 'xbox' && isXbox) ||
        (platformFilter === 'local' && isLocal && !isRetroAchievements);

      if (hideZeroAchievements && getTotalAchievements(game) <= 0) {
        return false;
      }

      return matchesSearch && matchesPlatform;
    });

    result.sort((a, b) => {
      let valA: any;
      let valB: any;

      switch (sortConfig.key) {
        case 'recent':
          valA = toEpochMs((a as any).rtimeLastPlayed || a.lastModified);
          valB = toEpochMs((b as any).rtimeLastPlayed || b.lastModified);
          break;
        case 'name':
          valA = (gameNames[a.gameId] || (a as any).name || a.gameId).toLowerCase();
          valB = (gameNames[b.gameId] || (b as any).name || b.gameId).toLowerCase();
          break;
        case 'path':
          valA = a.directory.toLowerCase();
          valB = b.directory.toLowerCase();
          break;
        case 'progress':
          const currentA = Number((a as any).achievementsCurrent ?? a.achievements.filter(acc => acc.achieved).length);
          const totalA = Number((a as any).achievementsTotal ?? a.achievements.length) || 1;
          const currentB = Number((b as any).achievementsCurrent ?? b.achievements.filter(acc => acc.achieved).length);
          const totalB = Number((b as any).achievementsTotal ?? b.achievements.length) || 1;
          valA = currentA / totalA;
          valB = currentB / totalB;
          break;
        default:
          return 0;
      }

      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [allLoadedGames, gameNames, searchQuery, sortConfig, platformFilter, hideZeroAchievements]);

  useEffect(() => {
    let cancelled = false;
    setIsRetroGamesLoading(true);
    let pending = 2;
    const markSettled = (hasItems: boolean) => {
      pending -= 1;
      if (!cancelled && (hasItems || pending <= 0)) {
        setIsRetroGamesLoading(false);
      }
    };

    getRetroAchievementsRecentGames()
      .then((raItems) => {
        if (cancelled) return;
        setRetroGames(raItems.map((game) => ({
          gameId: String(game.id),
          name: game.title,
          achievements: [],
          lastModified: Date.now(),
          directory: 'retroachievements://',
          source: 'retroachievements',
          achievementsCurrent: game.achievementsCurrent,
          achievementsTotal: game.achievementsTotal,
          consoleName: game.consoleName,
          imageUrl: game.imageBoxArt,
          logoUrl: game.imageIcon,
        })));
        markSettled(raItems.length > 0);
      })
      .catch((err) => {
        console.error('[Games] Failed to load RetroAchievements recent games:', err);
        markSettled(false);
      });

    getXboxLibraryGames()
      .then((xbItems) => {
        if (cancelled) return;
        setXboxGames(xbItems.slice(0, 50).map((xg) => ({
          gameId: xg.titleId,
          name: xg.name,
          achievements: [],
          lastModified: xg.lastTimePlayed || 0,
          directory: 'xbox://',
          source: 'xbox',
          achievementsCurrent: xg.achievementsCurrent,
          achievementsTotal: xg.achievementsTotal,
          imageUrl: xg.displayImage,
          serviceConfigId: xg.serviceConfigId,
          isXbox360: xg.isXbox360,
        })));
        markSettled(xbItems.length > 0);
      })
      .catch((err) => {
        console.error('[Games] Failed to load Xbox library games:', err);
        markSettled(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const sourceOptions: { value: 'all' | 'steam' | 'retroachievements' | 'xbox' | 'local'; label: string; icon: React.ReactNode }[] = [
    { value: 'all', label: 'All Sources', icon: <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg> },
    { value: 'steam', label: 'Steam', icon: <SteamBrandIcon className="h-3.5 w-3.5" /> },
    { value: 'retroachievements', label: 'RetroAchievements', icon: <RetroAchievementsIcon className="h-3.5 w-3.5" /> },
    { value: 'xbox', label: 'Xbox', icon: <XboxIcon className="h-3.5 w-3.5" /> },
    { value: 'local', label: 'Local / Hydra', icon: <HydraIcon className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <TitleBarFilterMenu title={t('searchPage.searchFilters')}>
        <FilterSection label="Source" defaultOpen>
          {sourceOptions.map((option) => (
            <FilterRadioItem
              key={option.value}
              name="games-source"
              value={option.value}
              label={option.label}
              icon={option.icon}
              checked={platformFilter === option.value}
              onChange={() => setPlatformFilter(option.value)}
            />
          ))}
        </FilterSection>
        <div className="h-px bg-border mx-1" />
        <FilterSection label="Status" defaultOpen>
          <FilterCheckboxItem
            label="No achievements"
            checked={!hideZeroAchievements}
            onChange={toggleHideZeroAchievements}
            count={zeroAchievementsCount}
          />
        </FilterSection>
        <div className="h-px bg-border mx-1" />
        <FilterSection label="Sort" defaultOpen>
          {(['recent', 'name', 'path', 'progress'] as SortKey[]).map((key) => (
            <FilterSortItem
              key={key}
              label={key === 'recent' ? t('sidebar.recentGames') : key === 'name' ? 'Name' : key === 'path' ? 'Path' : 'Progress'}
              active={sortConfig.key === key}
              direction={sortConfig.direction}
              onClick={() => setSortConfig(prev => ({
                key,
                direction: prev.key === key ? (prev.direction === 'asc' ? 'desc' : 'asc') : (key === 'recent' ? 'desc' : 'asc'),
              }))}
            />
          ))}
        </FilterSection>
      </TitleBarFilterMenu>

      <div className="flex-grow overflow-y-auto no-scrollbar pb-10">
        {(isContextLoading || isRetroGamesLoading) ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 pt-2 pb-5 overflow-visible">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[16/9] rounded-(--radius-card) overflow-hidden">
                <Skeleton className="w-full h-full" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 pt-2 pb-5 overflow-visible">
            {filteredAndSortedGames.map(game => (
              <MonitoredGameCard
                key={game.gameId}
                game={game}
                onGameSelect={onGameSelect}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GamesContent;
