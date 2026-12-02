import React, { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { SteamBrandIcon, HydraIcon, RetroAchievementsIcon, XboxIcon } from '../Icons';
import { useI18n } from '../../contexts/I18nContext';
import { cn } from '@/lib/utils';
import {
  SettingsPage,
  SettingsPanel,
  SettingsSection,
  StatusBadge,
} from './shared';
import {
  getHydraConnectionProfile,
  getHydraDbPath,
  getRetroAchievementsConnectionProfile,
  getSteamConnectionProfile,
  getXboxConnectionProfile,
  loadSettings,
  loginRetroAchievementsRuntimeWithPassword,
  loginRetroAchievementsWebSession,
  loginXboxOAuth,
  loginXboxWithXauth,
  logoutXbox,
  testRetroAchievementsConnection,
} from '../../tauri-api';
import { SteamAchievementSource, XboxConnectionProfile } from '../../types';
import { SteamConnectionPanel, SteamSubAccount } from './connections/SteamConnectionPanel';
import { HydraConnectionPanel } from './connections/HydraConnectionPanel';
import { RetroConnectionPanel } from './connections/RetroConnectionPanel';
import { XboxConnectionPanel } from './connections/XboxConnectionPanel';

type ConnectionKind = 'steam' | 'hydra' | 'retroachievements' | 'xbox';

interface ConnectionProfile {
  id: string;
  kind: ConnectionKind;
  displayName: string;
  avatarInitials: string;
  avatarUrl?: string | null;
  available: boolean;
}

interface ConnectionsSettingsProps {
  steamIntegrationEnabled: boolean;
  setSteamIntegrationEnabled: (enabled: boolean) => void;
  steamAchievementSource: SteamAchievementSource;
  setSteamAchievementSource: (source: SteamAchievementSource) => void;
  hideSteamGamesWithoutAchievements: boolean;
  setHideSteamGamesWithoutAchievements: (enabled: boolean) => void;
}

let cachedConnectionProfiles: ConnectionProfile[] | null = null;

const createDefaultConnectionProfiles = (): ConnectionProfile[] => [
  { id: 'steam-main', kind: 'steam', displayName: 'Steam', avatarInitials: 'ST', avatarUrl: null, available: false },
  { id: 'hydra-default', kind: 'hydra', displayName: 'Hydra', avatarInitials: 'HY', avatarUrl: null, available: false },
  { id: 'retroachievements-default', kind: 'retroachievements', displayName: 'RetroAchievements', avatarInitials: 'RA', avatarUrl: null, available: true },
  { id: 'xbox-default', kind: 'xbox', displayName: 'Xbox Live', avatarInitials: 'XB', avatarUrl: null, available: true },
];

const SERVICE_META: Record<ConnectionKind, { title: string; subtitle: string }> = {
  steam: { title: 'Steam', subtitle: 'Steamworks / Web API' },
  hydra: { title: 'Hydra', subtitle: 'Hydra Launcher DB' },
  retroachievements: { title: 'RetroAchievements', subtitle: 'API Key & Runtime' },
  xbox: { title: 'Xbox Live', subtitle: 'Microsoft OAuth / XBL3.0' },
};

const getServiceIcon = (kind: ConnectionKind) => {
  if (kind === 'steam') return <SteamBrandIcon className="h-3.5 w-3.5" />;
  if (kind === 'retroachievements') return <RetroAchievementsIcon className="h-3.5 w-3.5" />;
  if (kind === 'xbox') return <XboxIcon className="h-3.5 w-3.5" />;
  return <HydraIcon className="h-3.5 w-3.5" />;
};

const ConnectionsSettings: React.FC<ConnectionsSettingsProps> = ({
  steamIntegrationEnabled,
  setSteamIntegrationEnabled,
  steamAchievementSource,
  setSteamAchievementSource,
  hideSteamGamesWithoutAchievements,
  setHideSteamGamesWithoutAchievements,
}) => {
  const { t } = useI18n();
  const [profiles, setProfiles] = useState<ConnectionProfile[]>(
    () => cachedConnectionProfiles ?? createDefaultConnectionProfiles(),
  );
  const [selectedKind, setSelectedKind] = useState<ConnectionKind>('steam');

  // Steam state
  const [isSteamMissing, setIsSteamMissing] = useState(true);
  const [steamLibPath, setSteamLibPath] = useState<string | null>(null);
  const [steamDllPath, setSteamDllPath] = useState<string | null>(null);
  const [steamFailureReason, setSteamFailureReason] = useState<string | null>(null);
  const [subAccounts, setSubAccounts] = useState<SteamSubAccount[]>([]);
  const [isSelectingVdf, setIsSelectingVdf] = useState(false);
  const [isSelectingDll, setIsSelectingDll] = useState(false);
  const [isRetryingConnection, setIsRetryingConnection] = useState(false);
  const [steamDisclaimerAccepted, setSteamDisclaimerAccepted] = useState(false);

  // Hydra state
  const [hydraDbPath, setHydraDbPath] = useState('');
  const [hydraDefaultPath, setHydraDefaultPath] = useState('');

  // RetroAchievements state
  const [retroUsername, setRetroUsername] = useState('');
  const [retroApiKey, setRetroApiKey] = useState('');
  const [retroRuntimePassword, setRetroRuntimePassword] = useState('');
  const [retroStatus, setRetroStatus] = useState<string | null>(null);
  const [retroRuntimeStatus, setRetroRuntimeStatus] = useState<string | null>(null);
  const [hasRetroRuntimeToken, setHasRetroRuntimeToken] = useState(false);
  const [isRetroRuntimeLoggingIn, setIsRetroRuntimeLoggingIn] = useState(false);
  const [retroWebCookie, setRetroWebCookie] = useState('');
  const [retroWebSessionStatus, setRetroWebSessionStatus] = useState<string | null>(null);
  const [isRetroWebSessionLoggingIn, setIsRetroWebSessionLoggingIn] = useState(false);
  const [retroDisclaimerAccepted, setRetroDisclaimerAccepted] = useState(false);
  const [savedRetroUsername, setSavedRetroUsername] = useState('');
  const [savedRetroApiKey, setSavedRetroApiKey] = useState('');
  const [savedRetroPassword, setSavedRetroPassword] = useState('');

  // Xbox state
  const [xboxProfile, setXboxProfile] = useState<XboxConnectionProfile | null>(null);
  const [isXboxLoggingIn, setIsXboxLoggingIn] = useState(false);
  const [xboxXauthInput, setXboxXauthInput] = useState('');
  const [xboxStatus, setXboxStatus] = useState<string | null>(null);

  const lastSteamMissingReasonRef = useRef<string | null>(null);
  const lastRetroValidationKeyRef = useRef<string | null>(null);
  const retroValidationRunRef = useRef(0);

  const refreshAvailability = async () => {
    try {
      const details = await invoke<{
        available: boolean;
        reason: string | null;
        vdfPath?: string | null;
        runtimeLibPath?: string | null;
      }>('get_steam_availability_details');

      const available = !!details?.available;
      setIsSteamMissing(!available);
      setSteamFailureReason(details?.reason ?? null);
      if (details?.vdfPath !== undefined) setSteamLibPath(details.vdfPath);
      if (details?.runtimeLibPath !== undefined) setSteamDllPath(details.runtimeLibPath);

      if (available) {
        lastSteamMissingReasonRef.current = null;
      } else if (details?.reason && lastSteamMissingReasonRef.current !== details.reason) {
        lastSteamMissingReasonRef.current = details.reason;
        console.info('Steam connection is unavailable:', details.reason);
      }
    } catch (error) {
      console.error('Failed to refresh Steam availability:', error);
      setIsSteamMissing(true);
      setSteamFailureReason('Failed to run Steam diagnostics');
    }
  };

  const saveManualPath = async (key: 'steamManualVdfPath' | 'steamManualDllPath', value: string) => {
    await invoke<void>('save_settings', { settings: { [key]: value } });
    window.dispatchEvent(new Event('settings-saved'));
  };

  const upsertProfile = (kind: ConnectionKind, patch: Partial<ConnectionProfile>) => {
    setProfiles((prev) => {
      const next = prev.map((entry) => (entry.kind === kind ? { ...entry, ...patch } : entry));
      cachedConnectionProfiles = next;
      return next;
    });
  };

  const handleXboxOAuthLogin = async () => {
    try {
      setIsXboxLoggingIn(true);
      setXboxStatus('Waiting for Microsoft / Xbox sign-in...');
      const profile = await loginXboxOAuth();
      setXboxProfile(profile);
      upsertProfile('xbox', {
        displayName: profile.gamertag || 'Xbox Live',
        avatarInitials: profile.gamertag.slice(0, 2).toUpperCase(),
        avatarUrl: profile.gamerpicUrl ?? null,
        available: true,
      });
      setXboxStatus(null);
      window.dispatchEvent(new Event('settings-saved'));
    } catch (error) {
      console.error('Xbox OAuth login failed:', error);
      setXboxStatus(`Xbox login failed: ${String(error)}`);
    } finally {
      setIsXboxLoggingIn(false);
    }
  };

  const handleXboxXauthLogin = async () => {
    const token = xboxXauthInput.trim();
    if (!token) {
      setXboxStatus('Paste an XBL3.0 token to connect.');
      return;
    }
    try {
      setIsXboxLoggingIn(true);
      setXboxStatus('Validating Xbox token...');
      const profile = await loginXboxWithXauth(token);
      setXboxProfile(profile);
      upsertProfile('xbox', {
        displayName: profile.gamertag || 'Xbox Live',
        avatarInitials: profile.gamertag.slice(0, 2).toUpperCase(),
        avatarUrl: profile.gamerpicUrl ?? null,
        available: true,
      });
      setXboxXauthInput('');
      setXboxStatus(null);
      window.dispatchEvent(new Event('settings-saved'));
    } catch (error) {
      console.error('Xbox XAUTH login failed:', error);
      setXboxStatus(`Xbox token invalid: ${String(error)}`);
    } finally {
      setIsXboxLoggingIn(false);
    }
  };

  const handleXboxLogout = async () => {
    try {
      await logoutXbox();
      setXboxProfile(null);
      upsertProfile('xbox', {
        displayName: 'Xbox Live',
        avatarInitials: 'XB',
        avatarUrl: null,
        available: true,
      });
      setXboxStatus(null);
      window.dispatchEvent(new Event('settings-saved'));
    } catch (error) {
      console.error('Xbox logout failed:', error);
    }
  };

  const saveRetroCredentials = async () => {
    const username = retroUsername.trim();
    const apiKey = retroApiKey.trim();
    await invoke<void>('save_settings', {
      settings: {
        retroAchievementsUsername: username,
        retroAchievementsApiKey: apiKey,
        retroAchievementsPassword: retroRuntimePassword,
      },
    });
    setSavedRetroUsername(username);
    setSavedRetroApiKey(apiKey);
    setSavedRetroPassword(retroRuntimePassword);
    window.dispatchEvent(new Event('settings-saved'));
    setRetroStatus(null);
  };

  const handleRetroRuntimeLogin = async () => {
    const username = retroUsername.trim();
    const password = retroRuntimePassword;
    if (!username || !password) {
      setRetroRuntimeStatus('Enter your RetroAchievements username and password.');
      return;
    }

    try {
      setIsRetroRuntimeLoggingIn(true);
      setRetroRuntimeStatus('Logging in to RetroAchievements...');
      const result = await loginRetroAchievementsRuntimeWithPassword(username, password);
      await invoke<void>('save_settings', {
        settings: {
          retroAchievementsUsername: result.username || username,
          retroAchievementsRuntimeToken: result.token,
          retroAchievementsPassword: password,
        },
      });
      setRetroUsername(result.username || username);
      setSavedRetroUsername(result.username || username);
      setSavedRetroPassword(password);
      setHasRetroRuntimeToken(true);
      window.dispatchEvent(new Event('settings-saved'));
      setRetroRuntimeStatus(null);
    } catch (error) {
      console.error('RetroAchievements runtime login failed:', error);
      setHasRetroRuntimeToken(false);
      setRetroRuntimeStatus(`Login failed: ${String(error)}`);
    } finally {
      setIsRetroRuntimeLoggingIn(false);
    }
  };

  const handleRetroWebSessionLogin = async () => {
    try {
      setIsRetroWebSessionLoggingIn(true);
      setRetroWebSessionStatus(t('settings.connections.retroWebSessionLoggingIn'));
      const result = await loginRetroAchievementsWebSession();
      setRetroWebCookie(result.cookie);
      await invoke<void>('save_settings', {
        settings: {
          retroAchievementsWebCookie: result.cookie,
          retroAchievementsXsrfToken: result.xsrfToken,
        },
      });
      window.dispatchEvent(new Event('settings-saved'));
      setRetroWebSessionStatus(null);
    } catch (error) {
      console.error('RetroAchievements web session login failed:', error);
      setRetroWebSessionStatus(`Web session login failed: ${String(error)}`);
    } finally {
      setIsRetroWebSessionLoggingIn(false);
    }
  };

  const acceptRetroDisclaimer = async () => {
    await invoke<void>('save_settings', {
      settings: { retroAchievementsDisclaimerAccepted: true },
    });
    setRetroDisclaimerAccepted(true);
    window.dispatchEvent(new Event('settings-saved'));
  };

  const acceptSteamDisclaimer = async () => {
    await invoke<void>('save_settings', {
      settings: { steamDisclaimerAccepted: true },
    });
    setSteamDisclaimerAccepted(true);
    window.dispatchEvent(new Event('settings-saved'));
  };

  const handlePickVdf = async () => {
    try {
      setIsSelectingVdf(true);
      const selected = await invoke<string | null>('pick_steam_vdf_file');
      if (!selected) return;
      setSteamLibPath(selected);
      await saveManualPath('steamManualVdfPath', selected);
      await refreshAvailability();
    } catch (error) {
      console.error('Failed to select Steam VDF:', error);
    } finally {
      setIsSelectingVdf(false);
    }
  };

  const handlePickDll = async () => {
    try {
      setIsSelectingDll(true);
      const selected = await invoke<string | null>('pick_steam_dll_file');
      if (!selected) return;
      setSteamDllPath(selected);
      await saveManualPath('steamManualDllPath', selected);
      await refreshAvailability();
    } catch (error) {
      console.error('Failed to select Steam runtime:', error);
    } finally {
      setIsSelectingDll(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadConnectionProfiles = async () => {
      try {
        const [hydraResult, retroResult, steamResult, xboxResult] = await Promise.allSettled([
          getHydraConnectionProfile(),
          getRetroAchievementsConnectionProfile(),
          getSteamConnectionProfile(),
          getXboxConnectionProfile(),
        ]);
        if (cancelled) return;

        const hydraProfile = hydraResult.status === 'fulfilled' ? hydraResult.value : null;
        const retroProfile = retroResult.status === 'fulfilled' ? retroResult.value : null;
        const steamProfile = steamResult.status === 'fulfilled' ? steamResult.value : null;
        const loadedXboxProfile = xboxResult.status === 'fulfilled' ? xboxResult.value : null;
        setXboxProfile(loadedXboxProfile);

        getHydraDbPath()
          .then((path) => {
            if (!cancelled) setHydraDefaultPath(path);
          })
          .catch(() => {});

        setSubAccounts(steamProfile?.subAccounts ?? []);
        const steamDisplayName = steamProfile?.personaName || steamProfile?.accountName || 'Steam';
        const hydraDisplayName = hydraProfile?.displayName || 'Hydra';
        const retroDisplayName =
          retroProfile?.displayName || retroProfile?.username || 'RetroAchievements';
        const xboxDisplayName = loadedXboxProfile?.gamertag || 'Xbox Live';

        const nextProfiles: ConnectionProfile[] = [
          {
            id: 'steam-main',
            kind: 'steam',
            displayName: steamDisplayName,
            avatarInitials: steamProfile ? steamDisplayName.slice(0, 2).toUpperCase() : 'ST',
            avatarUrl: steamProfile?.avatarUrl,
            available: !!steamProfile,
          },
          {
            id: 'hydra-default',
            kind: 'hydra',
            displayName: hydraDisplayName,
            avatarInitials: hydraProfile ? hydraDisplayName.slice(0, 2).toUpperCase() : 'HY',
            avatarUrl: hydraProfile?.profileImageUrl,
            available: !!hydraProfile,
          },
          {
            id: 'retroachievements-default',
            kind: 'retroachievements',
            displayName: retroDisplayName,
            avatarInitials: 'RA',
            avatarUrl: retroProfile?.avatarUrl,
            available: true,
          },
          {
            id: 'xbox-default',
            kind: 'xbox',
            displayName: xboxDisplayName,
            avatarInitials: loadedXboxProfile ? xboxDisplayName.slice(0, 2).toUpperCase() : 'XB',
            avatarUrl: loadedXboxProfile?.gamerpicUrl,
            available: true,
          },
        ];

        if (retroProfile) setRetroStatus(null);
        cachedConnectionProfiles = nextProfiles;
        setProfiles(nextProfiles);
      } catch (error) {
        console.warn('Failed to load connection profiles:', error);
      }
    };

    loadConnectionProfiles();
    refreshAvailability();

    loadSettings()
      .then((settings) => {
        if (cancelled) return;
        setRetroUsername(settings?.retroAchievementsUsername || '');
        setRetroApiKey(settings?.retroAchievementsApiKey || '');
        setRetroRuntimePassword(settings?.retroAchievementsPassword || '');
        setSavedRetroUsername(settings?.retroAchievementsUsername || '');
        setSavedRetroApiKey(settings?.retroAchievementsApiKey || '');
        setSavedRetroPassword(settings?.retroAchievementsPassword || '');
        setHydraDbPath(settings?.hydraDbPath || '');
        setHasRetroRuntimeToken(!!settings?.retroAchievementsRuntimeToken);
        setRetroWebCookie(settings?.retroAchievementsWebCookie || '');
        setRetroDisclaimerAccepted(!!settings?.retroAchievementsDisclaimerAccepted);
        setSteamDisclaimerAccepted(!!settings?.steamDisclaimerAccepted);
        if (settings?.retroAchievementsRuntimeToken) setRetroRuntimeStatus(null);
        if (settings?.retroAchievementsWebCookie) setRetroWebSessionStatus(null);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const username = retroUsername.trim();
    const apiKey = retroApiKey.trim();

    if (!username || !apiKey) {
      lastRetroValidationKeyRef.current = null;
      setRetroStatus(username || apiKey ? 'Enter username and API key to validate automatically.' : null);
      upsertProfile('retroachievements', { displayName: 'RetroAchievements', avatarUrl: null });
      return;
    }

    const validationKey = `${username}:${apiKey}`;
    if (lastRetroValidationKeyRef.current === validationKey) return;
    if (username === savedRetroUsername && apiKey === savedRetroApiKey) {
      lastRetroValidationKeyRef.current = validationKey;
      return;
    }

    const runId = retroValidationRunRef.current + 1;
    retroValidationRunRef.current = runId;
    setRetroStatus('Validating RetroAchievements credentials...');

    const timeout = window.setTimeout(async () => {
      try {
        const profile = await testRetroAchievementsConnection(username, apiKey);
        if (retroValidationRunRef.current !== runId) return;

        lastRetroValidationKeyRef.current = validationKey;
        await invoke<void>('save_settings', {
          settings: {
            retroAchievementsUsername: username,
            retroAchievementsApiKey: apiKey,
          },
        });
        setSavedRetroUsername(username);
        setSavedRetroApiKey(apiKey);
        window.dispatchEvent(new Event('settings-saved'));
        upsertProfile('retroachievements', {
          displayName: profile?.displayName || profile?.username || username,
          avatarUrl: profile?.avatarUrl,
        });
        setRetroStatus(null);
      } catch (error) {
        if (retroValidationRunRef.current !== runId) return;
        console.warn('Automatic RetroAchievements validation failed:', error);
        setRetroStatus('Invalid RetroAchievements credentials.');
        upsertProfile('retroachievements', { displayName: 'RetroAchievements', avatarUrl: null });
      }
    }, 850);

    return () => window.clearTimeout(timeout);
  }, [retroUsername, retroApiKey]);

  const isRetroSaved =
    retroUsername.trim() === savedRetroUsername &&
    retroApiKey.trim() === savedRetroApiKey &&
    retroRuntimePassword === savedRetroPassword;
  const isRetroConnected = !!retroUsername.trim() && !!retroApiKey.trim() && !retroStatus;
  const activeProfile = profiles.find((p) => p.kind === selectedKind) ?? profiles[0];

  return (
    <SettingsPage
      title={t('settings.connections.title')}
      description={t('settings.connections.description')}
    >
      <SettingsSection title={t('settings.connections.accounts')}>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {profiles.map((profile) => {
            const isSelected = selectedKind === profile.kind;
            const connected =
              profile.kind === 'retroachievements'
                ? isRetroConnected
                : profile.kind === 'xbox'
                  ? !!xboxProfile
                  : profile.available;

            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => setSelectedKind(profile.kind)}
                className={cn(
                  'flex items-center gap-3 rounded-(--radius-card) border-[0.5px] p-3.5 text-left transition-colors duration-100 cursor-pointer shadow-card',
                  isSelected
                    ? 'border-primary bg-secondary/70'
                    : 'border-border bg-card hover:bg-secondary/40',
                )}
              >
                <div
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-[0.5px] border-border bg-muted text-xs font-medium text-muted-foreground',
                    !profile.available && 'grayscale opacity-75',
                  )}
                >
                  {profile.avatarUrl ? (
                    <img
                      key={profile.avatarUrl}
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                        (e.currentTarget.nextElementSibling as HTMLElement | null)?.classList.remove('hidden');
                      }}
                    />
                  ) : null}
                  <span className={cn('text-xs', profile.avatarUrl && 'hidden')}>
                    {profile.avatarInitials}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="shrink-0 text-muted-foreground-2">
                      {getServiceIcon(profile.kind)}
                    </span>
                    <span className="truncate text-sm font-medium text-foreground">
                      {profile.displayName}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground-2">
                    {SERVICE_META[profile.kind].subtitle}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {profile.kind === 'steam' && subAccounts.length > 0 && (
                    <StatusBadge variant="default" className="tabular-nums">
                      +{subAccounts.length}
                    </StatusBadge>
                  )}
                  <StatusBadge variant={connected ? 'success' : 'muted'}>
                    {connected
                      ? t('settings.connections.loggedIn')
                      : profile.available
                        ? 'Offline'
                        : t('settings.connections.unavailable')}
                  </StatusBadge>
                </div>
              </button>
            );
          })}
        </div>
      </SettingsSection>

      <SettingsSection title={SERVICE_META[selectedKind].title}>
        <SettingsPanel>
          {selectedKind === 'steam' && (
            <SteamConnectionPanel
              available={activeProfile?.available ?? false}
              subAccounts={subAccounts}
              disclaimerAccepted={steamDisclaimerAccepted}
              onAcceptDisclaimer={acceptSteamDisclaimer}
              steamIntegrationEnabled={steamIntegrationEnabled}
              setSteamIntegrationEnabled={setSteamIntegrationEnabled}
              steamAchievementSource={steamAchievementSource}
              setSteamAchievementSource={setSteamAchievementSource}
              hideSteamGamesWithoutAchievements={hideSteamGamesWithoutAchievements}
              setHideSteamGamesWithoutAchievements={setHideSteamGamesWithoutAchievements}
              steamLibPath={steamLibPath}
              steamDllPath={steamDllPath}
              isSteamMissing={isSteamMissing}
              steamFailureReason={steamFailureReason}
              isSelectingVdf={isSelectingVdf}
              isSelectingDll={isSelectingDll}
              isRetryingConnection={isRetryingConnection}
              onPickVdf={handlePickVdf}
              onPickDll={handlePickDll}
              onRetryConnection={async () => {
                setIsRetryingConnection(true);
                await refreshAvailability();
                setIsRetryingConnection(false);
              }}
            />
          )}

          {selectedKind === 'hydra' && (
            <HydraConnectionPanel
              available={activeProfile?.available ?? false}
              hydraDbPath={hydraDbPath}
              setHydraDbPath={setHydraDbPath}
              hydraDefaultPath={hydraDefaultPath}
            />
          )}

          {selectedKind === 'retroachievements' && (
            <RetroConnectionPanel
              disclaimerAccepted={retroDisclaimerAccepted}
              onAcceptDisclaimer={acceptRetroDisclaimer}
              retroUsername={retroUsername}
              setRetroUsername={setRetroUsername}
              retroApiKey={retroApiKey}
              setRetroApiKey={setRetroApiKey}
              retroRuntimePassword={retroRuntimePassword}
              setRetroRuntimePassword={setRetroRuntimePassword}
              hasRetroRuntimeToken={hasRetroRuntimeToken}
              isRetroRuntimeLoggingIn={isRetroRuntimeLoggingIn}
              onRetroRuntimeLogin={handleRetroRuntimeLogin}
              retroWebCookie={retroWebCookie}
              isRetroWebSessionLoggingIn={isRetroWebSessionLoggingIn}
              onRetroWebSessionLogin={handleRetroWebSessionLogin}
              retroStatus={retroStatus}
              retroRuntimeStatus={retroRuntimeStatus}
              retroWebSessionStatus={retroWebSessionStatus}
              isRetroSaved={isRetroSaved}
              onSaveCredentials={saveRetroCredentials}
            />
          )}

          {selectedKind === 'xbox' && (
            <XboxConnectionPanel
              xboxProfile={xboxProfile}
              isXboxLoggingIn={isXboxLoggingIn}
              xboxXauthInput={xboxXauthInput}
              setXboxXauthInput={setXboxXauthInput}
              xboxStatus={xboxStatus}
              onOAuthLogin={handleXboxOAuthLogin}
              onXauthLogin={handleXboxXauthLogin}
              onLogout={handleXboxLogout}
            />
          )}
        </SettingsPanel>
      </SettingsSection>
    </SettingsPage>
  );
};

export default ConnectionsSettings;
