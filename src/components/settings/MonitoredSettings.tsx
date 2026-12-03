import React, { useState, useEffect, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useI18n } from '../../contexts/I18nContext';
import { FolderIcon, SteamBrandIcon, HydraIcon } from '../Icons';
import { ApiSource } from '../../types';
import { getGameNames } from '../../tauri-api';
import { getAppPlatform } from '@/lib/platform';
import { getSteamLogoFallbackUrl } from '@/lib/steam-assets';
import { FolderOpen, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AccordionCard,
  Button,
  SegmentedControl,
  SettingsActionRow,
  SettingsPage,
  SettingsPanel,
  SettingsRow,
  SettingsSection,
  StatusBadge,
  Switch,
} from './shared';

interface DirectoryConfig {
  path: string;
  name: string;
  enabled: boolean;
  is_default: boolean;
  detectionPreset?: DetectionPreset;
}

type DetectionPreset =
  | 'auto'
  | 'codex_ini'
  | 'goldberg_json'
  | 'empress_json'
  | 'online_fix'
  | 'skidrow'
  | 'cream_api'
  | 'smart_steam_emu'
  | 'razor1911';

const createDetectionPresets = (
  t: (key: string) => string,
): Array<{ value: DetectionPreset; label: string; description: string }> => [
  { value: 'auto', label: t('settings.monitored.presets.auto.label'), description: t('settings.monitored.presets.auto.description') },
  { value: 'codex_ini', label: t('settings.monitored.presets.codex_ini.label'), description: t('settings.monitored.presets.codex_ini.description') },
  { value: 'goldberg_json', label: t('settings.monitored.presets.goldberg_json.label'), description: t('settings.monitored.presets.goldberg_json.description') },
  { value: 'empress_json', label: t('settings.monitored.presets.empress_json.label'), description: t('settings.monitored.presets.empress_json.description') },
  { value: 'online_fix', label: t('settings.monitored.presets.online_fix.label'), description: t('settings.monitored.presets.online_fix.description') },
  { value: 'skidrow', label: t('settings.monitored.presets.skidrow.label'), description: t('settings.monitored.presets.skidrow.description') },
  { value: 'cream_api', label: t('settings.monitored.presets.cream_api.label'), description: t('settings.monitored.presets.cream_api.description') },
  { value: 'smart_steam_emu', label: t('settings.monitored.presets.smart_steam_emu.label'), description: t('settings.monitored.presets.smart_steam_emu.description') },
  { value: 'razor1911', label: t('settings.monitored.presets.razor1911.label'), description: t('settings.monitored.presets.razor1911.description') },
];

interface MonitoredSettingsProps {
  selectedApi: ApiSource;
  steamIntegrationEnabled: boolean;
  setSteamIntegrationEnabled: (enabled: boolean) => void;
}

interface DirectoryGroup {
  key: string;
  title: string;
  subtitle: string;
  directories: DirectoryConfig[];
  gameId?: string;
  imageUrl?: string;
  custom: boolean;
}

const MonitoredSettings: React.FC<MonitoredSettingsProps> = ({
  selectedApi,
  steamIntegrationEnabled,
  setSteamIntegrationEnabled,
}) => {
  const { t } = useI18n();
  const DETECTION_PRESETS = useMemo(() => createDetectionPresets(t), [t]);
  const isLinux = getAppPlatform() === 'linux';

  const formatPathForDisplay = (input: string) =>
    input.replace(/(^|[\\/])users(?=[\\/])/gi, '$1Users');

  const [directories, setDirectories] = useState<DirectoryConfig[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [activePathTab, setActivePathTab] = useState<'global' | 'hydra'>('global');
  const [gameNames, setGameNames] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [cacheSize, setCacheSize] = useState<string>('...');
  const [clearingCache, setClearingCache] = useState(false);

  const [steamLibraryVdfPath, setSteamLibraryVdfPath] = useState<string | null>(null);
  const [steamGamesFound, setSteamGamesFound] = useState<number>(0);
  const [isSteamMissing, setIsSteamMissing] = useState(false);

  const [winePrefixPath, setWinePrefixPath] = useState<string>('~/.config/hydralauncher/wine-prefix');
  const [isSavingWinePrefix, setIsSavingWinePrefix] = useState(false);

  const [pendingCustomPath, setPendingCustomPath] = useState<string | null>(null);
  const [pendingDetectionPreset, setPendingDetectionPreset] = useState<DetectionPreset>('auto');

  const getPresetLabel = (preset?: DetectionPreset) =>
    DETECTION_PRESETS.find((item) => item.value === (preset || 'auto'))?.label ||
    t('settings.monitored.presets.auto.label');

  const getGamePrefixId = (path: string) => {
    if (!isLinux) return null;
    const normalized = path.replace(/\\/g, '/');
    return normalized.match(/wine-prefixes\/([^/]+)/)?.[1] ?? null;
  };

  const getDisplayDirectoryPath = (path: string) => {
    const normalized = path.replace(/\\/g, '/');
    if (isLinux && normalized.includes('/drive_c/')) {
      return formatPathForDisplay(normalized.split('/drive_c/')[1]);
    }
    return formatPathForDisplay(path);
  };

  const getDisplayDirectoryName = (name: string) => {
    if (!isLinux) return name;
    return name.replace(/^Wine \([^)]*\) \/ /, '');
  };

  const directoryGroups = useMemo<DirectoryGroup[]>(() => {
    const groups = new Map<string, DirectoryGroup>();

    for (const dir of directories) {
      const gameId = getGamePrefixId(dir.path);
      const key = gameId
        ? `game:${gameId}`
        : dir.is_default
          ? 'default'
          : 'custom';

      if (!groups.has(key)) {
        const defaultTitle = isLinux ? 'Global Wine Paths' : t('settings.paths.defaultPaths');
        const defaultSubtitle = isLinux
          ? 'Shared/legacy Wine prefixes'
          : t('settings.paths.description');

        groups.set(key, {
          key,
          title: gameId
            ? gameNames[gameId] || `AppID ${gameId}`
            : dir.is_default
              ? defaultTitle
              : t('settings.monitored.customDirectoriesTitle'),
          subtitle: gameId
            ? `Steam AppID ${gameId}`
            : dir.is_default
              ? defaultSubtitle
              : t('settings.monitored.customDirectoriesDesc'),
          directories: [],
          gameId: gameId || undefined,
          imageUrl: gameId ? getSteamLogoFallbackUrl(gameId) : undefined,
          custom: !dir.is_default,
        });
      }

      groups.get(key)!.directories.push(dir);
    }

    return Array.from(groups.values()).sort((a, b) => {
      if (a.custom && !b.custom) return -1;
      if (!a.custom && b.custom) return 1;
      if (a.gameId && !b.gameId) return -1;
      if (!a.gameId && b.gameId) return 1;
      return a.title.localeCompare(b.title);
    });
  }, [directories, gameNames, isLinux, t]);

  useEffect(() => {
    if (!isLinux) return;
    const gameIds = Array.from(
      new Set(directories.map((d) => getGamePrefixId(d.path)).filter(Boolean)),
    ) as string[];
    const missing = gameIds.filter((id) => !gameNames[id]);
    if (missing.length === 0) return;

    getGameNames(missing)
      .then((names) => setGameNames((prev) => ({ ...prev, ...names })))
      .catch((error) => console.error('Error loading monitored game names:', error));
  }, [directories, gameNames, isLinux]);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const globalGroups = directoryGroups.filter((group) => !group.gameId);
  const hydraGroups = directoryGroups.filter((group) => group.gameId);
  const visibleGroups = isLinux
    ? activePathTab === 'global'
      ? globalGroups
      : hydraGroups
    : globalGroups;

  const globalPathCount = globalGroups.reduce((total, group) => total + group.directories.length, 0);
  const hydraPathCount = hydraGroups.reduce((total, group) => total + group.directories.length, 0);

  useEffect(() => {
    const loadCacheSize = async () => {
      if ((window as any).electronAPI) {
        try {
          const size = await (window as any).electronAPI.getCacheSize();
          setCacheSize(size);
        } catch (error) {
          console.error('Error loading cache size:', error);
          setCacheSize('Unknown');
        }
      }
    };
    loadCacheSize();
  }, []);

  const handleClearCache = async () => {
    setClearingCache(true);
    try {
      await (window as any).electronAPI.clearCache();
      const newSize = await (window as any).electronAPI.getCacheSize();
      setCacheSize(newSize);
    } catch (error) {
      console.error('Failed to clear cache:', error);
    } finally {
      setClearingCache(false);
    }
  };

  useEffect(() => {
    const loadSteamInfo = async () => {
      try {
        const available = await invoke<boolean>('is_steam_available');
        setIsSteamMissing(!available);

        if (available) {
          const vdfPath = await invoke<string | null>('get_steam_library_path');
          setSteamLibraryVdfPath(vdfPath);

          const steamGames = await invoke<any[]>('get_steam_games');
          setSteamGamesFound(Array.isArray(steamGames) ? steamGames.length : 0);
        } else {
          setSteamLibraryVdfPath(null);
          setSteamGamesFound(0);
        }
      } catch (error) {
        console.error('Error loading Steam info:', error);
        setIsSteamMissing(true);
        setSteamLibraryVdfPath(null);
        setSteamGamesFound(0);
      }
    };

    loadSteamInfo();
  }, [steamIntegrationEnabled]);

  useEffect(() => {
    const loadDirs = async () => {
      if ((window as any).electronAPI) {
        try {
          const dirs = await (window as any).electronAPI.getMonitoredDirectories();
          setDirectories(dirs);
          if (isLinux) {
            const settings = await (window as any).electronAPI.loadSettings();
            const savedPrefix = settings?.winePrefixPath;
            if (typeof savedPrefix === 'string' && savedPrefix.trim()) {
              setWinePrefixPath(savedPrefix);
            }
          }
        } catch (error) {
          console.error('Error loading monitored directories:', error);
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    };
    loadDirs();
  }, [isLinux]);

  const handleSaveWinePrefix = async () => {
    if (!isLinux || !(window as any).electronAPI?.setWinePrefixPath) return;
    const trimmed = winePrefixPath.trim();
    if (!trimmed) return;

    setIsSavingWinePrefix(true);
    try {
      const updatedDirs = await (window as any).electronAPI.setWinePrefixPath(trimmed);
      setDirectories(updatedDirs);
      setWinePrefixPath(trimmed);
    } catch (error) {
      console.error('Error saving Wine prefix path:', error);
    } finally {
      setIsSavingWinePrefix(false);
    }
  };

  const handleAddDirectory = async () => {
    if (!(window as any).electronAPI) return;
    try {
      const selectedPath = await (window as any).electronAPI.pickFolder();
      if (selectedPath) {
        setPendingCustomPath(selectedPath);
        setPendingDetectionPreset('auto');
      }
    } catch (error) {
      console.error('Error picking directory:', error);
    }
  };

  const handleConfirmCustomDirectory = async () => {
    if (!(window as any).electronAPI || !pendingCustomPath) return;
    try {
      const updatedDirs = await (window as any).electronAPI.addMonitoredDirectory(
        pendingCustomPath,
        pendingDetectionPreset,
      );
      setDirectories(updatedDirs);
      setPendingCustomPath(null);
      setPendingDetectionPreset('auto');
    } catch (error) {
      console.error('Error adding directory:', error);
    }
  };

  const handleToggleDirectory = async (path: string) => {
    if (!(window as any).electronAPI) return;
    try {
      const updatedDirs = await (window as any).electronAPI.toggleMonitoredDirectory(path);
      setDirectories(updatedDirs);
    } catch (error) {
      console.error('Error toggling directory:', error);
    }
  };

  const handleRemoveDirectory = async (path: string) => {
    if (!(window as any).electronAPI) return;
    try {
      const updatedDirs = await (window as any).electronAPI.removeMonitoredDirectory(path);
      setDirectories(updatedDirs);
    } catch (error) {
      console.error('Error removing directory:', error);
    }
  };

  const steamRowLabel = steamLibraryVdfPath
    ? formatPathForDisplay(steamLibraryVdfPath)
    : 'steamapps/libraryfolders.vdf';

  const steamSubtitle = isSteamMissing
    ? t('settings.connections.unavailable')
    : selectedApi !== 'steam'
      ? `${steamGamesFound} ${t('settings.monitored.gamesLabel')} · ${t('settings.api.steamApi')}`
      : `${steamGamesFound} ${t('settings.monitored.gamesLabel')}`;

  return (
    <SettingsPage
      title={t('settings.monitored.title')}
      description={t('settings.monitored.description')}
    >
      <SettingsSection>
        <SettingsPanel>
          <SettingsActionRow
            label={t('settings.monitored.appCacheTitle')}
            description={`${t('settings.monitored.appCacheDescription')} · ${t('settings.monitored.currentSize')}: ${cacheSize}`}
            actionLabel={
              clearingCache
                ? t('settings.monitored.clearingCache')
                : t('settings.monitored.clearCache')
            }
            onAction={handleClearCache}
            disabled={clearingCache}
            loading={clearingCache}
            icon={
              <RefreshCw
                className={cn('size-3.5', clearingCache && 'animate-spin')}
              />
            }
          />
        </SettingsPanel>
      </SettingsSection>

      <SettingsSection title={t('settings.monitored.steamLabel')}>
        <SettingsPanel>
          <SettingsRow
            label={steamRowLabel}
            description={steamSubtitle}
          >
            <div className="flex items-center gap-3">
              <SteamBrandIcon className="size-4 text-muted-foreground-1" />
              <Switch
                size="sm"
                checked={steamIntegrationEnabled}
                disabled={selectedApi !== 'steam' || isSteamMissing}
                onCheckedChange={setSteamIntegrationEnabled}
              />
            </div>
          </SettingsRow>
        </SettingsPanel>
      </SettingsSection>

      {isLinux && (
        <SettingsSection title={t('settings.monitored.winePrefixTitle')}>
          <SettingsPanel>
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <input
                value={winePrefixPath}
                onChange={(e) => setWinePrefixPath(e.target.value)}
                placeholder={t('settings.monitored.winePrefixPlaceholder')}
                className="h-8 flex-1 rounded-md border-[0.5px] border-border-2 bg-input px-2.5 text-sm text-foreground placeholder:text-muted-foreground-2 outline-none focus-visible:border-ring"
              />
              <Button
                onClick={handleSaveWinePrefix}
                disabled={isSavingWinePrefix || !winePrefixPath.trim()}
                size="sm"
                variant="outline"
              >
                {isSavingWinePrefix
                  ? t('settings.monitored.savingPrefix')
                  : t('settings.monitored.savePrefix')}
              </Button>
            </div>
          </SettingsPanel>
        </SettingsSection>
      )}

      <SettingsSection
        title={t('settings.paths.tab')}
        action={
          (!isLinux || activePathTab === 'global') && !pendingCustomPath ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleAddDirectory}
              className="gap-1.5"
            >
              <Plus className="size-3.5" />
              {t('settings.monitored.addDirectory')}
            </Button>
          ) : undefined
        }
      >
        {isLinux && (
          <SegmentedControl
            value={activePathTab}
            onChange={(value) => {
              if (value === 'global' || value === 'hydra') setActivePathTab(value);
            }}
            options={[
              {
                value: 'global',
                label: `${t('settings.monitored.globalTab')} (${globalPathCount})`,
              },
              {
                value: 'hydra',
                label: `${t('settings.monitored.hydraLauncherTab')} (${hydraPathCount})`,
              },
            ]}
          />
        )}

        {(!isLinux || activePathTab === 'global') && pendingCustomPath && (
          <SettingsPanel>
            <div className="flex flex-col gap-4 p-4">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-foreground">
                  {t('settings.monitored.customDetectionPreset')}
                </p>
                <p
                  className="truncate text-xs text-muted-foreground-2"
                  title={pendingCustomPath}
                >
                  {formatPathForDisplay(pendingCustomPath)}
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Select
                  value={pendingDetectionPreset}
                  onValueChange={(value) =>
                    setPendingDetectionPreset((value as DetectionPreset) || 'auto')
                  }
                >
                  <SelectTrigger className="w-full sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DETECTION_PRESETS.map((preset) => (
                      <SelectItem key={preset.value} value={preset.value}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPendingCustomPath(null);
                      setPendingDetectionPreset('auto');
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button size="sm" onClick={handleConfirmCustomDirectory}>
                    {t('settings.monitored.addPreset')}
                  </Button>
                </div>
              </div>

              <p className="text-xs text-muted-foreground-2">
                {t('settings.monitored.customDetectionPresetDesc')}
              </p>
            </div>
          </SettingsPanel>
        )}

        {isLoading ? (
          <SettingsPanel>
            <div className="flex h-20 items-center justify-center text-xs text-muted-foreground-2">
              Loading...
            </div>
          </SettingsPanel>
        ) : visibleGroups.length === 0 ? (
          <SettingsPanel>
            <div className="flex flex-col items-center justify-center gap-2 p-8 text-center">
              <FolderIcon className="size-8 text-muted-foreground-2 opacity-40" />
              <p className="text-sm text-muted-foreground-2">
                {isLinux && activePathTab === 'hydra'
                  ? t('settings.monitored.noHydraPrefixes')
                  : t('settings.monitored.noDirectories')}
              </p>
            </div>
          </SettingsPanel>
        ) : (
          visibleGroups.map((group) => {
            const enabledCount = group.directories.filter((d) => d.enabled).length;
            const isExpanded =
              expandedGroups[group.key] ??
              (group.custom || group.directories.length <= 4);

            return (
              <AccordionCard
                key={group.key}
                expanded={isExpanded}
                onToggle={() => toggleGroup(group.key)}
                header={
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {group.imageUrl ? (
                        <div className="h-9 w-16 shrink-0 overflow-hidden rounded border-[0.5px] border-border bg-muted">
                          <img
                            src={group.imageUrl}
                            alt=""
                            className="h-full w-full object-cover"
                            onError={(event) => {
                              event.currentTarget.style.display = 'none';
                            }}
                          />
                        </div>
                      ) : group.gameId ? (
                        <HydraIcon className="size-4 shrink-0 text-muted-foreground-1" />
                      ) : (
                        <FolderOpen className="size-4 shrink-0 text-muted-foreground-1" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-foreground">
                            {group.title}
                          </span>
                          {group.gameId && (
                            <StatusBadge>{t('settings.monitored.gameBadge')}</StatusBadge>
                          )}
                        </div>
                        <p className="truncate text-xs text-muted-foreground-2">
                          {group.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground-2">
                      {enabledCount}/{group.directories.length}
                    </span>
                  </div>
                }
              >
                <div className="-m-4 divide-y-[0.5px] divide-border-1">
                  {group.directories.map((dir) => (
                    <div
                      key={dir.path}
                      className={cn(
                        'group flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-secondary/40',
                        !dir.enabled && 'opacity-55',
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <FolderIcon className="size-3.5 shrink-0 text-muted-foreground-1" />
                          <span className="truncate text-sm font-medium text-foreground">
                            {getDisplayDirectoryName(dir.name)}
                          </span>
                          {!dir.is_default &&
                            (dir.detectionPreset || 'auto') !== 'auto' && (
                              <StatusBadge>{getPresetLabel(dir.detectionPreset)}</StatusBadge>
                            )}
                        </div>
                        <p
                          className="mt-0.5 truncate text-xs text-muted-foreground-2"
                          title={dir.path}
                        >
                          {getDisplayDirectoryPath(dir.path)}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Switch
                          size="sm"
                          checked={dir.enabled}
                          onCheckedChange={() => handleToggleDirectory(dir.path)}
                        />
                        {!dir.is_default && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => handleRemoveDirectory(dir.path)}
                            title={t('settings.monitored.removeDirectory')}
                            aria-label={t('settings.monitored.removeDirectory')}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </AccordionCard>
            );
          })
        )}
      </SettingsSection>
    </SettingsPage>
  );
};

export default MonitoredSettings;
