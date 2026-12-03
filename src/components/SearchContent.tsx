import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { SteamBrandIcon, RetroAchievementsIcon } from './Icons';
import { GameCard } from './GameCard';
import { SteamSearchResult } from '../types';
import { useI18n } from '../contexts/I18nContext';
import { Loader2 } from 'lucide-react';
import { getSteamHeaderUrl } from '@/lib/steam-assets';
import { searchRetroAchievementsGames, searchSteamGames } from '../tauri-api';
import { getRetroAchievementsGameImage } from '@/lib/retro-achievements-assets';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';
import {
  TitleBarFilterMenu,
  FilterSection,
  FilterCheckboxItem,
  FilterRadioItem,
} from '@/components/TitleBarFilterMenu';

type SearchProvider = 'all' | 'steam' | 'retroachievements';

const providerOptions: { value: SearchProvider; label: string; icon: React.ReactNode }[] = [
  { value: 'all', label: 'All Sources', icon: <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg> },
  { value: 'steam', label: 'Steam / Hydra', icon: <SteamBrandIcon className="h-3.5 w-3.5" /> },
  { value: 'retroachievements', label: 'RetroAchievements', icon: <RetroAchievementsIcon className="h-3.5 w-3.5" /> },
];

const nameFilters = ['~Unlicensed~', '~Homebrew~', '~Demo~', '~Hack~', '~Prototype~'] as const;

const platformFilters = [
  'Nintendo', 'Super Nintendo', 'Game Boy', 'Game Boy Advance', 'Game Boy Color',
  'Nintendo 64', 'Nintendo DS', 'GameCube', 'Wii',
  'PlayStation', 'PlayStation 2', 'PSP',
  'Sega Genesis', 'Sega Master System', 'Sega Saturn', 'Sega CD', 'Game Gear',
  'Atari', 'TurboGrafx-16', 'Neo Geo', 'Arcade', 'MSX',
] as const;

const SearchGameCard: React.FC<{ game: SteamSearchResult; onClick: () => void }> = ({ game, onClick }) => {
  const { t } = useI18n();
  const isRetro = game.source === 'retroachievements';
  const imageUrl = isRetro ? getRetroAchievementsGameImage(game) : getSteamHeaderUrl(game.id);
  const sourceLabel = isRetro ? 'RetroAchievements' : 'Steam';
  const SourceIcon = isRetro ? RetroAchievementsIcon : SteamBrandIcon;

  return (
    <GameCard
      title={game.name}
      imageUrl={imageUrl}
      steamLogoId={!isRetro ? String(game.id) : undefined}
      sourceIcon={<SourceIcon className="h-3.5 w-3.5" />}
      sourceLabel={sourceLabel}
      consoleName={game.consoleName}
      totalOnlyMode
      achievementsTotal={game.achievementsTotal ?? 0}
      achievementsTooltip={`${game.achievementsTotal ?? 0} ${t('common.achievements').toLowerCase()}`}
      onClick={onClick}
    />
  );
};

interface SearchContentProps {
  onGameSelect: (game: SteamSearchResult) => void;
  searchQuery: string;
}

export const SearchContent: React.FC<SearchContentProps> = ({ onGameSelect, searchQuery }) => {
  const query = searchQuery;
  const [provider, setProvider] = useState<SearchProvider>('all');
  const [results, setResults] = useState<SteamSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [hideZeroAchievements, setHideZeroAchievements] = useState(true);
  const [hideFilters, setHideFilters] = useState<Record<string, boolean>>({
    '~Unlicensed~': true,
    '~Homebrew~': true,
    '~Demo~': true,
    '~Hack~': true,
    '~Prototype~': true,
  });
  const [platformFiltersState, setPlatformFiltersState] = useState<Record<string, boolean>>(
    Object.fromEntries(platformFilters.map(p => [p, true]))
  );
  const { t } = useI18n();

  const toggleNameFilter = useCallback((key: string) => {
    setHideFilters(prev => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const togglePlatformFilter = useCallback((key: string) => {
    setPlatformFiltersState(prev => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const deactivatedPlatforms = useMemo(() =>
    Object.entries(platformFiltersState).filter(([, v]) => !v).map(([k]) => k.toLowerCase()),
    [platformFiltersState]
  );

  const platformMatchCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const platform of platformFilters) {
      const lower = platform.toLowerCase();
      counts[platform] = results.filter(g =>
        g.consoleName?.toLowerCase().includes(lower)
      ).length;
    }
    return counts;
  }, [results]);

  const { filteredResults, hiddenCount } = useMemo(() => {
    const hidden = results.filter((game) => {
      if (hideZeroAchievements && (game.achievementsTotal ?? 0) <= 0) return true;
      const name = game.name.toLowerCase();
      for (const tag of nameFilters) {
        if (hideFilters[tag] && name.includes(tag.toLowerCase())) return true;
      }
      if (game.consoleName && deactivatedPlatforms.length > 0) {
        const consoleLower = game.consoleName.toLowerCase();
        const matchesDeactivated = deactivatedPlatforms.some(p => consoleLower.includes(p));
        if (matchesDeactivated) return true;
      }
      return false;
    });
    return { filteredResults: results.filter(g => !hidden.includes(g)), hiddenCount: hidden.length };
  }, [results, hideZeroAchievements, hideFilters, deactivatedPlatforms]);


  const runSearch = useCallback(async () => {
    if (!query.trim()) return;

    setIsLoading(true);
    setError(null);
    setHasSearched(true);
    setResults([]);

    if (typeof window !== 'undefined' && window.electronAPI) {
      try {
        const searchPromises: Promise<SteamSearchResult[]>[] = [];

        if (provider === 'all' || provider === 'steam') {
          searchPromises.push(
            searchSteamGames(query.trim()).then(async (games) => {
              await Promise.all(games.map(async (game) => {
                try {
                  const ach = await window.electronAPI.getGameAchievements(game.id.toString());
                  game.achievementsTotal = ach.achievements.length;
                } catch (e) {
                  console.warn(`Failed to get achievements for ${game.id}:`, e);
                }
              }));
              return games;
            })
          );
        }

        if (provider === 'all' || provider === 'retroachievements') {
          searchPromises.push(searchRetroAchievementsGames(query.trim()));
        }

        const allResults = await Promise.all(searchPromises);
        setResults(allResults.flat());
      } catch (err) {
        setError(t('searchPage.error'));
        console.error('Search error:', err);
      }
    } else {
      console.warn('Electron API not available; using direct fetch (may fail due to CORS)');
      try {
        const url = `${import.meta.env.VITE_STEAM_STORE_API_URL || 'https://store.steampowered.com/api'}/storesearch/?term=${encodeURIComponent(query.trim())}&l=english&cc=us&snr=1_4_4__12`;
        await fetch(url, { mode: 'no-cors' });
        setError('Search not fully supported in browser dev mode. Run in Electron for full functionality.');
      } catch (err) {
        setError(t('searchPage.error'));
        console.error(err);
      }
    }

    setIsLoading(false);
  }, [query, provider, t]);

  // Debounced auto-search driven by the global titlebar query.
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setHasSearched(false);
      setError(null);
      return;
    }
    const timer = setTimeout(() => {
      runSearch();
    }, 400);
    return () => clearTimeout(timer);
  }, [query, runSearch]);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <TitleBarFilterMenu
        title={t('searchPage.searchFilters')}
        open={filterOpen}
        onOpenChange={setFilterOpen}
        leading={isLoading ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : undefined}
        footer={
          hiddenCount > 0 ? (
            <div className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
              <span className="text-foreground">{hiddenCount}</span> {t('filters.gamesHidden')}
            </div>
          ) : undefined
        }
      >
        <FilterSection label={t('filters.source')} defaultOpen>
          {providerOptions.map(option => (
            <FilterRadioItem
              key={option.value}
              name="search-provider"
              value={option.value}
              label={option.label}
              icon={option.icon}
              checked={provider === option.value}
              onChange={() => {
                setProvider(option.value);
                setFilterOpen(false);
              }}
            />
          ))}
        </FilterSection>
        <div className="h-px bg-border mx-1" />
        <FilterSection label={t('filters.exclusions')} defaultOpen>
          <FilterCheckboxItem label={t('filters.hideZeroAchievements')} checked={hideZeroAchievements} onChange={() => setHideZeroAchievements(!hideZeroAchievements)} />
          {nameFilters.map(tag => (
            <FilterCheckboxItem key={tag} label={tag} checked={hideFilters[tag]} onChange={() => toggleNameFilter(tag)} />
          ))}
        </FilterSection>
        <div className="h-px bg-border mx-1" />
        <FilterSection label={t('filters.platform')}>
          {platformFilters.map(platform => (
            <FilterCheckboxItem
              key={platform}
              label={platform}
              checked={!!platformFiltersState[platform]}
              onChange={() => togglePlatformFilter(platform)}
              count={platformMatchCounts[platform]}
            />
          ))}
        </FilterSection>
      </TitleBarFilterMenu>

      <div className="flex-grow overflow-y-auto no-scrollbar pb-10 custom-scrollbar">
        {filteredResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 pt-2 pb-5 overflow-visible">
            {filteredResults.map(game => <SearchGameCard key={`${game.source || 'steam'}-${game.id}`} game={game} onClick={() => onGameSelect(game)} />)}
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center justify-center p-12 bg-red-500/5 border border-red-500/10 rounded-md">
            <p className="text-sm text-red-400 tracking-widest">{error}</p>
          </div>
        )}

        {!isLoading && !error && hasSearched && filteredResults.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 border rounded-md bg-muted/30 border-border">
            <p className="text-[11px] tracking-wide opacity-70 text-muted-foreground">
              {t('searchPage.noResults', { query })}
            </p>
          </div>
        )}

        {!isLoading && !error && !hasSearched && (
          <></>
        )}
      </div>
    </div>
  );
};

export default SearchContent;
