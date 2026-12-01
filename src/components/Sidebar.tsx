import React, { useEffect, useMemo, useState } from 'react';
import { Tab, SteamSearchResult } from '../types';
import { SETTINGS_TAB } from '../constants';
import { useI18n } from '../contexts/I18nContext';
import { useTheme } from '../contexts/ThemeContext';
import { useMonitoredAchievements } from '../contexts/MonitoredAchievementsContext';
import { SteamBrandIcon, WarningIcon, SettingsIcon } from './Icons';
import { getHydraConnectionProfile, getSteamConnectionProfile, getRetroAchievementsConnectionProfile } from '../tauri-api';
import { getSteamLogoFallbackUrls, getSteamLogoUrl } from '@/lib/steam-assets';
import { Button } from '@/components/ui/button';

interface SidebarProps {
  tabs: Tab[];
  activeTab: string;
  setActiveTab: (id: string) => void;
  isCollapsed: boolean;
  width: number;
  onResizeStart: (e: React.MouseEvent) => void;
  onGameSelect: (game: SteamSearchResult) => void;
  selectedGameId?: number | null;
}

const SidebarResizer: React.FC<{ onMouseDown: (e: React.MouseEvent) => void }> = ({ onMouseDown }) => (
  <div
    className="absolute top-0 right-0 h-full w-1 cursor-col-resize group z-50"
    onMouseDown={onMouseDown}
  />
);

const Sidebar: React.FC<SidebarProps> = ({
  tabs,
  activeTab,
  setActiveTab,
  isCollapsed,
  width,
  onResizeStart,
  onGameSelect,
  selectedGameId
}) => {
  const { t } = useI18n();
  const { sidebarGameScale, sidebarMarquee } = useTheme();
  const { recentGames } = useMonitoredAchievements();

  const scaleStyles = useMemo(() => ({
    sm: { button: 'h-9', image: 'w-6 h-6', name: 'text-xs', count: 'text-[10px]' },
    md: { button: 'h-10', image: 'w-7 h-7', name: 'text-sm', count: 'text-[11px]' },
    lg: { button: 'h-12', image: 'w-8 h-8', name: 'text-sm', count: 'text-[11px]' },
  }), []);

  const gameItemStyle = scaleStyles[sidebarGameScale];
  const iconColumnClass = isCollapsed ? '' : 'w-4';
  const visibleRecentGames = useMemo(() => {
    const toMs = (val: Date | number | undefined | null) => {
      if (!val) return 0;
      if (val instanceof Date) return val.getTime();
      if (typeof val === 'number') return val > 1e12 ? val : val * 1000;
      return new Date(val as any).getTime() || 0;
    };
    return [...recentGames].sort((a, b) => toMs(b.lastModified) - toMs(a.lastModified));
  }, [recentGames]);

  const itemClasses = (isActive: boolean) => `
    flex items-center rounded-md transition-colors duration-100 group relative text-xs font-medium
    ${isCollapsed ? 'h-8 w-8 justify-center' : 'w-full h-8 px-2.5 gap-2.5 justify-start'}
    ${isActive
      ? 'bg-secondary text-foreground'
      : 'text-muted-foreground-1 hover:text-foreground hover:bg-secondary/70'
    }
  `;

  const [profile, setProfile] = useState<{ name: string; imageUrl: string | null } | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    let disposed = false;
    const resolveAvatar = (url: string | null | undefined, baseUrl?: string) => {
      if (!url || url.trim() === '') return null;
      if (url.startsWith('/')) return `${baseUrl ?? ''}${url}`;
      return url;
    };
    const loadProfile = async () => {
      let name = '';
      let image: string | null = null;

      // 1. Hydra
      try {
        const hydra = await getHydraConnectionProfile();
        if (hydra?.displayName?.trim()) {
          name = hydra.displayName.trim();
          image = resolveAvatar(hydra.profileImageUrl);
        }
      } catch (e) {
        console.warn('[Sidebar] Failed to load Hydra profile', e);
      }

      // 2. Steam
      if (!name) {
        try {
          const steam = await getSteamConnectionProfile();
          if (steam?.personaName?.trim()) {
            name = steam.personaName.trim();
            image = resolveAvatar(steam.avatarUrl);
          }
        } catch (e) {
          console.warn('[Sidebar] Failed to load Steam profile', e);
        }
      }

      // 3. RetroAchievements
      if (!name) {
        try {
          const retro = await getRetroAchievementsConnectionProfile();
          const retroName = (retro?.displayName || retro?.username || '').trim();
          if (retroName) {
            name = retroName;
            image = resolveAvatar(retro?.avatarUrl, 'https://media.retroachievements.org');
          }
        } catch (e) {
          console.warn('[Sidebar] Failed to load RetroAchievements profile', e);
        }
      }

      if (!disposed && name) setProfile({ name, imageUrl: image });
    };
    void loadProfile();
    return () => { disposed = true; };
  }, []);

  const hClass = gameItemStyle.button.split(' ')[0]; // extract h-11, h-14 etc
  const wClass = hClass.replace('h-', 'w-');

  const gameItemClasses = (isActive: boolean) => `
    flex items-center transition-colors duration-100 rounded-md group relative box-border
    ${isCollapsed ? `${hClass} ${wClass} aspect-square justify-center` : `w-full self-stretch ${hClass} px-2 gap-2.5`}
    ${isActive
      ? 'bg-secondary text-foreground'
      : 'text-muted-foreground-1 hover:text-foreground hover:bg-secondary/70'
    }
  `;

  return (
    <aside
      style={{ width: `${isCollapsed ? 72 : width}px` }}
      className="relative flex flex-col shrink-0 h-full select-none transition-[width] duration-300 ease-in-out bg-chrome"
    >
      <div className={`flex flex-col h-full w-full p-2 overflow-hidden ${isCollapsed ? 'items-center' : 'items-stretch'}`}>

        {/* Top section: Main Navigation */}
        <div className={`flex-shrink-0 mb-4 w-full flex flex-col ${isCollapsed ? 'items-center' : 'items-start'}`}>
          <nav className={`space-y-1 w-full flex flex-col ${isCollapsed ? 'items-center' : 'items-stretch'}`}>
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  title={isCollapsed ? t(tab.label) : undefined}
                  className={itemClasses(isActive)}
                >
                  <div className={`${iconColumnClass} flex items-center justify-center flex-shrink-0`}>
                    <span
                      className={`flex items-center justify-center transition-colors [&_svg]:size-4 ${isActive ? 'text-foreground' : 'text-muted-foreground-1 group-hover:text-foreground'}`}
                    >
                      {tab.icon}
                    </span>
                  </div>
                  {!isCollapsed && (
                    <span className="text-sm truncate flex items-center gap-2">
                      {t(tab.label)}
                      {tab.id === 'biblioteca' && (
                        <span className="inline-flex items-center rounded-sm border-[0.5px] border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] leading-none font-medium text-amber-400">
                          Beta
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Divider + Recent Games */}
        {!isCollapsed ? (
          <h3 className="mb-2 w-full px-1 text-[11px] font-normal tracking-wide text-sidebar-foreground/50 truncate">
            {t('sidebar.recentGames')}
          </h3>
        ) : (
          <div className="border-t border-sidebar-border w-9 mb-4" />
        )}

        {/* Middle section: Recent Games */}
        <div className="flex-grow overflow-y-auto no-scrollbar w-full">
          <div className={`space-y-1 w-full flex flex-col ${isCollapsed ? 'items-center' : 'items-stretch'}`}>
            {visibleRecentGames.map((game) => {
              const isActive = selectedGameId === parseInt(game.gameId) && activeTab === 'conquistas';
              const isSteamSource = game.source === 'steam' || game.source === 'both';
              const gameNameClasses = `${gameItemStyle.name} ${isActive
                ? 'text-sidebar-accent-foreground'
                : 'text-sidebar-foreground group-hover:text-sidebar-accent-foreground'
                }`;

              const fallbacks = getSteamLogoFallbackUrls(game.gameId);

              return (
                <button
                  key={game.gameId}
                  onClick={() => {
                    if (isActive) return;
                    onGameSelect({
                      id: parseInt(game.gameId),
                      name: game.name,
                      achievementsTotal: game.achievementsTotalFromAPI ?? game.achievementsTotal,
                      source: isSteamSource ? 'steam' : 'hydra'
                    });
                  }}
                  title={isCollapsed ? game.name : undefined}
                  className={`${gameItemClasses(isActive)} ${isCollapsed ? 'rounded-sm overflow-hidden hover:ring-1 hover:ring-sidebar-border hover:bg-sidebar-accent' : ''}`}
                >
                  <div className={`relative flex-shrink-0 ${isCollapsed ? 'w-7 h-7' : gameItemStyle.image}`}>
                    <img
                      src={getSteamLogoUrl(game.gameId)}
                      alt=""
                      className={`w-full h-full object-contain transition-opacity duration-150 ${!isActive ? 'opacity-90 group-hover:opacity-100' : ''}`}
                      style={{ borderRadius: '4px' }}
                      onError={(e) => {
                        const img = e.target as HTMLImageElement;
                        if (!img.dataset.index) img.dataset.index = "0";
                        let index = parseInt(img.dataset.index);
                        if (index < fallbacks.length) {
                          img.src = fallbacks[index];
                          img.dataset.index = String(index + 1);
                        } else {
                          img.style.display = 'none';
                          const container = img.parentElement;
                          if (container) {
                            const warning = container.querySelector('[data-warning-icon]') as HTMLElement;
                            if (warning) warning.style.display = 'flex';
                          }
                        }
                      }}
                    />
                    <WarningIcon
                      data-warning-icon
                      className="w-full h-full text-yellow-500 flex items-center justify-center"
                      style={{ display: 'none', borderRadius: '4px' }}
                    />
                  </div>
                  {!isCollapsed && (
                    <div className="flex-grow min-w-0 flex flex-col items-start justify-center">
                      {sidebarMarquee ? (
                        <div className="relative w-full overflow-hidden h-[1.2em]">
                          <p className={`truncate group-hover:opacity-0 transition-opacity duration-150 text-left flex items-center gap-1.5 ${gameNameClasses}`}>
                            {isSteamSource && <SteamBrandIcon className="w-3.5 h-3.5 shrink-0 opacity-60" />}
                            <span className="truncate">{game.name}</span>
                          </p>
                          <div className="marquee-container absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-left">
                            <div className="marquee-inner flex items-center gap-1.5">
                              <span className={`marquee-content text-left flex items-center gap-1.5 ${gameNameClasses}`}>
                                {isSteamSource && <SteamBrandIcon className="w-3.5 h-3.5 shrink-0 opacity-60" />}
                                <span>{game.name}</span>
                              </span>
                              <span aria-hidden="true" className={`marquee-content text-left flex items-center gap-1.5 ${gameNameClasses}`}>
                                {isSteamSource && <SteamBrandIcon className="w-3.5 h-3.5 shrink-0 opacity-60" />}
                                <span>{game.name}</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className={`truncate w-full text-left flex items-center gap-1.5 ${gameNameClasses}`}>
                          {isSteamSource && <SteamBrandIcon className="w-3.5 h-3.5 shrink-0 opacity-60" />}
                          <span className="truncate">{game.name}</span>
                        </p>
                      )}
                      <p className={`${gameItemStyle.count} font-medium transition-colors duration-300 ${isActive ? 'text-sidebar-accent-foreground' : 'text-sidebar-foreground'} ${isActive
                        ? ''
                        : 'opacity-60 group-hover:opacity-100'
                        }`}>
                        {game.achievementsCurrent}/{game.achievementsTotalFromAPI ?? game.achievementsTotal}
                      </p>
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Bottom section: User badge + Settings */}
        <div className="flex-shrink-0 mt-2 pt-2 border-t-[0.5px] border-border-1 w-full">
          {isCollapsed ? (
            <button
              onClick={() => setActiveTab(SETTINGS_TAB.id)}
              title={t(SETTINGS_TAB.label)}
              className="h-9 w-9 mx-auto flex items-center justify-center rounded-full overflow-hidden transition-colors hover:bg-sidebar-accent"
              aria-label={t(SETTINGS_TAB.label)}
            >
              {profile?.imageUrl && !avatarError ? (
                <img
                  src={profile.imageUrl}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-sidebar-accent text-sm text-sidebar-foreground">
                  {profile?.name?.charAt(0).toUpperCase() ?? ''}
                </span>
              )}
            </button>
          ) : (
            <div className="flex w-full items-center gap-2 px-1 py-0.5">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="relative h-7 w-7 flex-shrink-0 overflow-hidden rounded-full bg-sidebar-background/60">
                  {profile?.imageUrl && !avatarError ? (
                    <img
                      src={profile.imageUrl}
                      alt=""
                      className="w-full h-full object-cover"
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-xs text-sidebar-foreground">
                      {profile?.name?.charAt(0).toUpperCase() ?? ''}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-sidebar-accent-foreground">
                  {profile?.name ?? ''}
                </span>
              </div>
              <Button
                type="button"
                variant={activeTab === SETTINGS_TAB.id ? 'secondary' : 'ghost'}
                size="icon-sm"
                onClick={() => setActiveTab(SETTINGS_TAB.id)}
                title={t(SETTINGS_TAB.label)}
                aria-label={t(SETTINGS_TAB.label)}
                className="shrink-0"
              >
                <SettingsIcon className="size-4" />
              </Button>
            </div>
          )}
        </div>
      </div>

      <SidebarResizer onMouseDown={onResizeStart} />
    </aside>
  );
};

export default Sidebar;
