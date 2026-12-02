import React, { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { SteamBrandIcon, HydraIcon, RetroAchievementsIcon, XboxIcon } from '../Icons';
import { useI18n } from '../../contexts/I18nContext';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  Globe2,
  KeyRound,
  Loader2,
  LockKeyhole,
  RefreshCw,
  UserRound,
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  AccordionCard,
  Button,
  SettingsPage,
  SettingsRow,
  SettingsSection,
  SettingsToggleRow,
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
  saveSettings,
  testRetroAchievementsConnection,
} from '../../tauri-api';
import { SteamAchievementSource, XboxConnectionProfile } from '../../types';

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
  {
    id: 'steam-main',
    kind: 'steam',
    displayName: 'Steam',
    avatarInitials: 'ST',
    avatarUrl: null,
    available: false,
  },
  {
    id: 'hydra-default',
    kind: 'hydra',
    displayName: 'Hydra',
    avatarInitials: 'HY',
    avatarUrl: null,
    available: false,
  },
  {
    id: 'retroachievements-default',
    kind: 'retroachievements',
    displayName: 'RetroAchievements',
    avatarInitials: 'RA',
    avatarUrl: null,
    available: true,
  },
  {
    id: 'xbox-default',
    kind: 'xbox',
    displayName: 'Xbox Live',
    avatarInitials: 'XB',
    avatarUrl: null,
    available: true,
  },
];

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
  const [expandedCard, setExpandedCard] = useState<string | null>(
    () => cachedConnectionProfiles?.[0]?.id ?? 'steam-main',
  );
  const [isSteamMissing, setIsSteamMissing] = useState(true);
  const [steamLibPath, setSteamLibPath] = useState<string | null>(null);
  const [steamDllPath, setSteamDllPath] = useState<string | null>(null);
  const [steamFailureReason, setSteamFailureReason] = useState<string | null>(null);
  const [subAccounts, setSubAccounts] = useState<
    Array<{
      personaName: string;
      steamId64: string;
      accountName?: string | null;
      avatarUrl?: string | null;
      profileUrl: string;
    }>
  >([]);
  const [isSelectingVdf, setIsSelectingVdf] = useState(false);
  const [isSelectingDll, setIsSelectingDll] = useState(false);
  const [isRetryingConnection, setIsRetryingConnection] = useState(false);
  const [retroUsername, setRetroUsername] = useState('');
  const [retroApiKey, setRetroApiKey] = useState('');
  const [showRetroApiKey, setShowRetroApiKey] = useState(false);
  const [retroStatus, setRetroStatus] = useState<string | null>(null);
  const [retroRuntimePassword, setRetroRuntimePassword] = useState('');
  const [showRetroPassword, setShowRetroPassword] = useState(false);
  const [retroRuntimeStatus, setRetroRuntimeStatus] = useState<string | null>(null);
  const [hasRetroRuntimeToken, setHasRetroRuntimeToken] = useState(false);
  const [isRetroRuntimeLoggingIn, setIsRetroRuntimeLoggingIn] = useState(false);
  const [retroWebCookie, setRetroWebCookie] = useState('');
  const [retroWebSessionStatus, setRetroWebSessionStatus] = useState<string | null>(null);
  const [isRetroWebSessionLoggingIn, setIsRetroWebSessionLoggingIn] = useState(false);
  const [retroDisclaimerAccepted, setRetroDisclaimerAccepted] = useState(false);
  const [retroDisclaimerChecked, setRetroDisclaimerChecked] = useState(false);
  const [steamDisclaimerAccepted, setSteamDisclaimerAccepted] = useState(false);
  const [steamDisclaimerChecked, setSteamDisclaimerChecked] = useState(false);
  const [savedRetroUsername, setSavedRetroUsername] = useState('');
  const [savedRetroApiKey, setSavedRetroApiKey] = useState('');
  const [savedRetroPassword, setSavedRetroPassword] = useState('');
  const [hydraDbPath, setHydraDbPath] = useState('');
  const [hydraDefaultPath, setHydraDefaultPath] = useState('');
  const [isHydraSelecting, setIsHydraSelecting] = useState(false);
  const [xboxProfile, setXboxProfile] = useState<XboxConnectionProfile | null>(null);
  const [isXboxLoggingIn, setIsXboxLoggingIn] = useState(false);
  const [xboxXauthInput, setXboxXauthInput] = useState('');
  const [showXboxXauth, setShowXboxXauth] = useState(false);
  const [xboxStatus, setXboxStatus] = useState<string | null>(null);
  const lastSteamMissingReasonRef = useRef<string | null>(null);
  const lastRetroValidationKeyRef = useRef<string | null>(null);
  const retroValidationRunRef = useRef(0);

  const canEnableSteamIntegration = !isSteamMissing;

  const isSteamClientNotRunningReason = (reason: string | null) => {
    if (!reason) return false;
    const lower = reason.toLowerCase();
    return (
      lower.includes('nosteamclient') ||
      lower.includes('steam is probably not running') ||
      lower.includes('steam client may not be running') ||
      lower.includes('cannot create ipc pipe')
    );
  };

  const maybeLogSteamMissing = (available: boolean, reason: string | null) => {
    if (available) {
      lastSteamMissingReasonRef.current = null;
      return;
    }

    if (!isSteamClientNotRunningReason(reason)) return;
    const dedupeKey = reason || 'steam-not-running';
    if (lastSteamMissingReasonRef.current === dedupeKey) return;
    lastSteamMissingReasonRef.current = dedupeKey;
    console.info('Steam connection is unavailable:', reason);
  };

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
      maybeLogSteamMissing(available, details?.reason ?? null);
    } catch (error) {
      console.error('Failed to refresh Steam availability:', error);
      setIsSteamMissing(true);
      setSteamFailureReason('Failed to run Steam diagnostics');
    }
  };

  const saveManualPath = async (
    key: 'steamManualVdfPath' | 'steamManualDllPath',
    value: string,
  ) => {
    await invoke<void>('save_settings', { settings: { [key]: value } });
    window.dispatchEvent(new Event('settings-saved'));
  };

  const upsertXboxProfile = (profile: XboxConnectionProfile | null) => {
    setXboxProfile(profile);
    setProfiles((prev) => {
      const next = prev.map((entry) =>
        entry.kind === 'xbox'
          ? {
              ...entry,
              displayName: profile?.gamertag || 'Xbox Live',
              avatarInitials: profile ? profile.gamertag.slice(0, 2).toUpperCase() : 'XB',
              avatarUrl: profile?.gamerpicUrl ?? null,
              available: true,
            }
          : entry,
      );
      cachedConnectionProfiles = next;
      return next;
    });
  };

  const handleXboxOAuthLogin = async () => {
    try {
      setIsXboxLoggingIn(true);
      setXboxStatus('Waiting for Microsoft / Xbox sign-in...');
      const profile = await loginXboxOAuth();
      upsertXboxProfile(profile);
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
      upsertXboxProfile(profile);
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
      upsertXboxProfile(null);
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
      settings: {
        retroAchievementsDisclaimerAccepted: true,
      },
    });
    setRetroDisclaimerAccepted(true);
    setRetroDisclaimerChecked(false);
    window.dispatchEvent(new Event('settings-saved'));
  };

  const acceptSteamDisclaimer = async () => {
    await invoke<void>('save_settings', {
      settings: {
        steamDisclaimerAccepted: true,
      },
    });
    setSteamDisclaimerAccepted(true);
    setSteamDisclaimerChecked(false);
    window.dispatchEvent(new Event('settings-saved'));
  };

  const upsertRetroProfile = (
    profile?: { username?: string; displayName?: string; avatarUrl?: string | null } | null,
  ) => {
    const displayName = profile?.displayName || profile?.username || 'RetroAchievements';
    setProfiles((current) => {
      const withoutRetro = current.filter((item) => item.kind !== 'retroachievements');
      const next = [
        ...withoutRetro,
        {
          id: 'retroachievements-default',
          kind: 'retroachievements' as const,
          displayName,
          avatarInitials: 'RA',
          avatarUrl: profile?.avatarUrl,
          available: true,
        },
      ];
      cachedConnectionProfiles = next;
      return next;
    });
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

        const nextProfiles: ConnectionProfile[] = [];

        const steamDisplayName = steamProfile?.personaName || steamProfile?.accountName || 'Steam';
        if (steamProfile) {
          setSubAccounts(steamProfile.subAccounts ?? []);
        } else {
          setSubAccounts([]);
        }
        nextProfiles.push({
          id: 'steam-main',
          kind: 'steam',
          displayName: steamDisplayName,
          avatarInitials: steamProfile ? steamDisplayName.slice(0, 2).toUpperCase() : 'ST',
          avatarUrl: steamProfile?.avatarUrl,
          available: !!steamProfile,
        });

        const hydraDisplayName = hydraProfile?.displayName || 'Hydra';
        nextProfiles.push({
          id: 'hydra-default',
          kind: 'hydra',
          displayName: hydraDisplayName,
          avatarInitials: hydraProfile ? hydraDisplayName.slice(0, 2).toUpperCase() : 'HY',
          avatarUrl: hydraProfile?.profileImageUrl,
          available: !!hydraProfile,
        });

        const retroDisplayName =
          retroProfile?.displayName || retroProfile?.username || 'RetroAchievements';
        nextProfiles.push({
          id: 'retroachievements-default',
          kind: 'retroachievements',
          displayName: retroDisplayName,
          avatarInitials: 'RA',
          avatarUrl: retroProfile?.avatarUrl,
          available: true,
        });
        if (retroProfile) setRetroStatus(null);

        const xboxDisplayName = loadedXboxProfile?.gamertag || 'Xbox Live';
        nextProfiles.push({
          id: 'xbox-default',
          kind: 'xbox',
          displayName: xboxDisplayName,
          avatarInitials: loadedXboxProfile ? xboxDisplayName.slice(0, 2).toUpperCase() : 'XB',
          avatarUrl: loadedXboxProfile?.gamerpicUrl,
          available: true,
        });

        cachedConnectionProfiles = nextProfiles;
        setProfiles(nextProfiles);
        setExpandedCard((current) => current ?? nextProfiles[0]?.id ?? null);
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
      setRetroStatus(
        username || apiKey ? 'Enter username and API key to validate automatically.' : null,
      );
      upsertRetroProfile(null);
      return;
    }

    const validationKey = `${username}:${apiKey}`;
    if (lastRetroValidationKeyRef.current === validationKey) {
      return;
    }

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
        upsertRetroProfile(profile);
        setRetroStatus(null);
      } catch (error) {
        if (retroValidationRunRef.current !== runId) return;
        console.warn('Automatic RetroAchievements validation failed:', error);
        setRetroStatus('Invalid RetroAchievements credentials.');
        upsertRetroProfile(null);
      }
    }, 850);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [retroUsername, retroApiKey]);

  const isRetroSaved =
    retroUsername.trim() === savedRetroUsername &&
    retroApiKey.trim() === savedRetroApiKey &&
    retroRuntimePassword === savedRetroPassword;
  const hasRetroUsername = !!retroUsername.trim();
  const hasRetroApiKey = !!retroApiKey.trim();
  const hasRetroWebSession = !!retroWebCookie.trim();

  return (
    <SettingsPage
      title={t('settings.connections.title')}
      description={t('settings.connections.description')}
    >
      <SettingsSection title={t('settings.connections.accounts')}>
        <div className="flex flex-col gap-3">
          {profiles.map((profile) => {
            const isRetroConnected =
              profile.kind === 'retroachievements' &&
              hasRetroUsername &&
              hasRetroApiKey &&
              !retroStatus;

            const isXboxConnected = profile.kind === 'xbox' && !!xboxProfile;

            return (
              <AccordionCard
                key={profile.id}
                expanded={expandedCard === profile.id}
                onToggle={() =>
                  setExpandedCard(expandedCard === profile.id ? null : profile.id)
                }
                header={
                  <>
                    <div
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted border-[0.5px] border-border text-xs font-medium text-muted-foreground',
                        !profile.available && 'grayscale',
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
                            (
                              e.currentTarget.nextElementSibling as HTMLElement | null
                            )?.classList.remove('hidden');
                          }}
                        />
                      ) : null}
                      <span className={cn('text-xs', profile.avatarUrl && 'hidden')}>
                        {profile.avatarInitials}
                      </span>
                    </div>

                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="shrink-0 text-muted-foreground-2">
                        {getServiceIcon(profile.kind)}
                      </span>
                      <span className="truncate text-sm font-medium text-foreground">
                        {profile.displayName}
                      </span>
                      {!profile.available && (
                        <StatusBadge variant="muted" className="shrink-0">
                          {t('settings.connections.unavailable')}
                        </StatusBadge>
                      )}
                      {profile.kind === 'steam' && subAccounts.length > 0 && (
                        <StatusBadge variant="default" className="shrink-0">
                          +{subAccounts.length}
                        </StatusBadge>
                      )}
                      {isRetroConnected && (
                        <StatusBadge variant="success" className="shrink-0">
                          {t('settings.connections.loggedIn')}
                        </StatusBadge>
                      )}
                      {isXboxConnected && (
                        <StatusBadge variant="success" className="shrink-0">
                          {t('settings.connections.loggedIn')}
                        </StatusBadge>
                      )}
                    </div>
                  </>
                }
              >
                <div className="-m-4 divide-y-[0.5px] divide-border-1">
                  {!profile.available && (
                    <div className="flex items-start gap-3 p-4">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground-2" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">
                          {t('settings.connections.unavailable')}
                        </p>
                        <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground-2">
                          {profile.kind === 'steam'
                            ? t('settings.connections.steamUnavailableHint')
                            : t('settings.connections.hydraUnavailableHint')}
                        </p>
                      </div>
                    </div>
                  )}

                  {profile.kind === 'steam' ? (
                    <>
                      {subAccounts.length > 0 && (
                        <div className="flex flex-col gap-3 p-4">
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {t('settings.connections.steamAccounts')}
                            </p>
                            <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground-2">
                              {t('settings.connections.steamHint')}
                            </p>
                          </div>
                          <div className="divide-y-[0.5px] divide-border-1 overflow-hidden rounded-(--radius-card) border-[0.5px] border-border bg-background/40">
                            {subAccounts.map((sub) => (
                              <a
                                key={sub.steamId64}
                                href={sub.profileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-secondary/60"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted border-[0.5px] border-border text-xs font-medium text-muted-foreground">
                                    {sub.avatarUrl ? (
                                      <img
                                        src={sub.avatarUrl}
                                        alt={sub.personaName}
                                        className="h-full w-full object-cover"
                                        onError={(e) => {
                                          (e.currentTarget as HTMLImageElement).style.display =
                                            'none';
                                          (
                                            e.currentTarget.nextElementSibling as HTMLElement | null
                                          )?.classList.remove('hidden');
                                        }}
                                      />
                                    ) : null}
                                    <span className={cn('text-xs', sub.avatarUrl && 'hidden')}>
                                      {(sub.personaName || sub.accountName || '?')
                                        .slice(0, 2)
                                        .toUpperCase()}
                                    </span>
                                  </div>
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-foreground">
                                      {sub.personaName || sub.accountName || sub.steamId64}
                                    </p>
                                    {sub.accountName && sub.accountName !== sub.personaName && (
                                      <p className="truncate text-xs text-muted-foreground-2">
                                        {sub.accountName}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground-2" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {!steamDisclaimerAccepted ? (
                        <div className="flex flex-col gap-3 p-4">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0 text-muted-foreground-2" />
                            <p className="text-sm font-medium text-foreground">
                              {t('settings.connections.steamDisclaimerTitle')}
                            </p>
                          </div>
                          <p className="text-sm leading-relaxed text-muted-foreground-2">
                            {t('settings.connections.steamDisclaimerBody')}
                          </p>
                          <label className="flex cursor-pointer items-start gap-2.5 rounded-(--radius-card) border-[0.5px] border-border bg-background/50 p-3 text-xs leading-relaxed text-foreground">
                            <Checkbox
                              checked={steamDisclaimerChecked}
                              onCheckedChange={(checked) => setSteamDisclaimerChecked(!!checked)}
                              className="mt-0.5"
                            />
                            <span>{t('settings.connections.steamDisclaimerAccept')}</span>
                          </label>
                          <div className="flex justify-end">
                            <Button
                              type="button"
                              size="sm"
                              onClick={acceptSteamDisclaimer}
                              disabled={!steamDisclaimerChecked}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {t('settings.connections.retroDisclaimerContinue')}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <SettingsToggleRow
                            label={t('settings.api.steamIntegrationTitle')}
                            description={t('settings.api.steamIntegrationBetaNotice')}
                            checked={steamIntegrationEnabled}
                            disabled={!canEnableSteamIntegration}
                            onCheckedChange={setSteamIntegrationEnabled}
                          />

                          <SettingsRow
                            label={t('settings.connections.steamAchievementSource')}
                            description={t('settings.connections.steamAchievementSourceDesc')}
                          >
                            <div className="inline-flex items-center rounded-lg border-[0.5px] border-border bg-background p-0.5">
                              {(
                                [
                                  [
                                    'steamworks',
                                    t('settings.connections.steamworksSource'),
                                    t('settings.connections.steamworksSourceTooltip'),
                                  ],
                                  [
                                    'steamapi',
                                    t('settings.connections.steamApiSource'),
                                    t('settings.connections.steamApiSourceTooltip'),
                                  ],
                                ] as const
                              ).map(([value, label, tooltip]) => (
                                <TooltipProvider key={value} delay={250}>
                                  <Tooltip>
                                    <TooltipTrigger
                                      render={
                                        <button
                                          type="button"
                                          onClick={() => setSteamAchievementSource(value)}
                                          className={cn(
                                            'rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-100 cursor-pointer',
                                            steamAchievementSource === value
                                              ? 'bg-secondary text-foreground shadow-xs'
                                              : 'text-muted-foreground-2 hover:text-foreground',
                                          )}
                                        >
                                          {label}
                                        </button>
                                      }
                                    />
                                    <TooltipContent
                                      className="max-w-64 text-center leading-relaxed"
                                      side="top"
                                    >
                                      {tooltip}
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              ))}
                            </div>
                          </SettingsRow>

                          <SettingsToggleRow
                            label={t('settings.api.hideSteamGamesWithoutAchievements')}
                            description={t('settings.api.hideSteamGamesWithoutAchievementsDesc')}
                            checked={hideSteamGamesWithoutAchievements}
                            onCheckedChange={setHideSteamGamesWithoutAchievements}
                          />

                          <SettingsRow
                            label={t('settings.api.steamLibraryPath')}
                            description={steamLibPath || '--'}
                          >
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={handlePickVdf}
                              disabled={isSelectingVdf}
                            >
                              {isSelectingVdf ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <FolderOpen className="h-3.5 w-3.5" />
                              )}
                              {isSelectingVdf
                                ? t('settings.api.selecting')
                                : t('settings.api.selectSteamVdf')}
                            </Button>
                          </SettingsRow>

                          <SettingsRow
                            label={t('settings.api.steamDllPath')}
                            description={steamDllPath || '--'}
                          >
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={handlePickDll}
                              disabled={isSelectingDll}
                            >
                              {isSelectingDll ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Database className="h-3.5 w-3.5" />
                              )}
                              {isSelectingDll
                                ? t('settings.api.selecting')
                                : t('settings.api.selectSteamDll')}
                            </Button>
                          </SettingsRow>

                          {isSteamMissing && (
                            <div className="flex flex-col gap-3 bg-destructive/5 p-4">
                              <div className="flex items-start gap-2.5">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground-2" />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <p className="text-sm font-medium text-foreground">
                                    {t('settings.api.steamIntegrationMissing')}
                                  </p>
                                  <p className="text-sm leading-relaxed text-muted-foreground-2">
                                    {t('settings.api.steamIntegrationMissingWarning')}
                                  </p>
                                  {steamFailureReason && (
                                    <p className="mt-2 rounded-md border-[0.5px] border-border bg-background/60 px-2.5 py-1.5 font-mono text-xs break-all text-muted-foreground">
                                      {t('settings.api.steamIntegrationFailureReason')}{' '}
                                      {steamFailureReason}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex justify-end">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={async () => {
                                    setIsRetryingConnection(true);
                                    await refreshAvailability();
                                    setIsRetryingConnection(false);
                                  }}
                                  disabled={isRetryingConnection}
                                >
                                  {isRetryingConnection ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <RefreshCw className="h-3.5 w-3.5" />
                                  )}
                                  {isRetryingConnection
                                    ? t('settings.api.selecting')
                                    : t('settings.api.retryConnectionButton')}
                                </Button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </>
                  ) : profile.kind === 'retroachievements' ? (
                    !retroDisclaimerAccepted ? (
                      <div className="flex flex-col gap-3 p-4">
                        <div className="flex items-center gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0 text-muted-foreground-2" />
                          <p className="text-sm font-medium text-foreground">
                            {t('settings.connections.retroDisclaimerTitle')}
                          </p>
                        </div>
                        <p className="text-sm leading-relaxed text-muted-foreground-2">
                          {t('settings.connections.retroDisclaimerBody')}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground-2">
                          {t('settings.connections.retroDisclaimerMode')}
                        </p>
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-(--radius-card) border-[0.5px] border-border bg-background/50 p-3 text-xs leading-relaxed text-foreground">
                          <Checkbox
                            checked={retroDisclaimerChecked}
                            onCheckedChange={(checked) => setRetroDisclaimerChecked(!!checked)}
                            className="mt-0.5"
                          />
                          <span>{t('settings.connections.retroDisclaimerAccept')}</span>
                        </label>
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            onClick={acceptRetroDisclaimer}
                            disabled={!retroDisclaimerChecked}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t('settings.connections.retroDisclaimerContinue')}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <SettingsRow
                          label={t('settings.connections.retroUsername')}
                          description={t('settings.connections.retroUsernameDesc')}
                        >
                          <div className="relative w-56">
                            <UserRound className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground-2" />
                            <Input
                              value={retroUsername}
                              onChange={(event) => setRetroUsername(event.target.value)}
                              className="h-8 pl-8 text-xs"
                              placeholder="username"
                            />
                          </div>
                        </SettingsRow>

                        <SettingsRow
                          label={t('settings.connections.retroRuntimeLogin')}
                          description={
                            hasRetroRuntimeToken
                              ? t('settings.connections.retroRuntimeLoginSavedDesc')
                              : t('settings.connections.retroRuntimeLoginDesc')
                          }
                        >
                          <div className="flex items-center gap-2">
                            <div className="relative w-44">
                              <LockKeyhole className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground-2" />
                              <Input
                                value={retroRuntimePassword}
                                onChange={(event) => setRetroRuntimePassword(event.target.value)}
                                className="h-8 pl-8 pr-8 text-xs"
                                placeholder="password"
                                type={showRetroPassword ? 'text' : 'password'}
                                autoComplete="current-password"
                              />
                              <button
                                type="button"
                                onClick={() => setShowRetroPassword((current) => !current)}
                                className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-muted-foreground-2 hover:bg-secondary hover:text-foreground"
                                title={
                                  showRetroPassword
                                    ? t('settings.connections.hideSecret')
                                    : t('settings.connections.showSecret')
                                }
                              >
                                {showRetroPassword ? (
                                  <EyeOff className="h-3.5 w-3.5" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                            <Button
                              type="button"
                              variant={hasRetroRuntimeToken ? 'outline' : 'secondary'}
                              size="sm"
                              onClick={handleRetroRuntimeLogin}
                              disabled={
                                isRetroRuntimeLoggingIn ||
                                !retroUsername.trim() ||
                                !retroRuntimePassword
                              }
                            >
                              {isRetroRuntimeLoggingIn ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : hasRetroRuntimeToken ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : (
                                <KeyRound className="h-3.5 w-3.5" />
                              )}
                              {isRetroRuntimeLoggingIn
                                ? t('settings.connections.retroRuntimeLoggingIn')
                                : hasRetroRuntimeToken
                                  ? t('settings.connections.loggedIn')
                                  : t('settings.connections.retroRuntimeLoginButton')}
                            </Button>
                          </div>
                        </SettingsRow>

                        <SettingsRow
                          label={t('settings.connections.retroApiKey')}
                          description={t('settings.connections.retroApiKeyDesc')}
                        >
                          <div className="relative w-56">
                            <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground-2" />
                            <Input
                              value={retroApiKey}
                              onChange={(event) => setRetroApiKey(event.target.value)}
                              className="h-8 pl-8 pr-8 text-xs"
                              placeholder="API key"
                              type={showRetroApiKey ? 'text' : 'password'}
                            />
                            <button
                              type="button"
                              onClick={() => setShowRetroApiKey((current) => !current)}
                              className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-muted-foreground-2 hover:bg-secondary hover:text-foreground"
                              title={
                                showRetroApiKey
                                  ? t('settings.connections.hideSecret')
                                  : t('settings.connections.showSecret')
                              }
                            >
                              {showRetroApiKey ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </SettingsRow>

                        <SettingsRow
                          label={t('settings.connections.retroWebSession')}
                          description={
                            retroWebCookie.trim()
                              ? t('settings.connections.retroWebSessionDesc')
                              : t('settings.connections.retroWebSessionMissingDesc')
                          }
                        >
                          <Button
                            type="button"
                            variant={hasRetroWebSession ? 'outline' : 'secondary'}
                            size="sm"
                            onClick={handleRetroWebSessionLogin}
                            disabled={isRetroWebSessionLoggingIn}
                          >
                            {isRetroWebSessionLoggingIn ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : hasRetroWebSession ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Globe2 className="h-3.5 w-3.5" />
                            )}
                            {isRetroWebSessionLoggingIn
                              ? t('settings.connections.retroWebSessionLoggingIn')
                              : hasRetroWebSession
                                ? t('settings.connections.loggedIn')
                                : t('settings.connections.retroWebSessionLogin')}
                          </Button>
                        </SettingsRow>

                        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                          <div className="min-w-0 flex-1 space-y-1">
                            {retroStatus && (
                              <p className="text-xs text-muted-foreground-2">{retroStatus}</p>
                            )}
                            {retroRuntimeStatus && (
                              <p className="text-xs text-muted-foreground-2">
                                {retroRuntimeStatus}
                              </p>
                            )}
                            {retroWebSessionStatus && (
                              <p className="text-xs text-muted-foreground-2">
                                {retroWebSessionStatus}
                              </p>
                            )}
                            {!hasRetroWebSession && (
                              <p className="text-xs text-amber-500">
                                {t('settings.connections.retroResetDeleteDisabled')}
                              </p>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant={isRetroSaved ? 'outline' : 'default'}
                            size="sm"
                            onClick={saveRetroCredentials}
                            disabled={isRetroSaved}
                          >
                            {isRetroSaved ? 'Saved' : 'Save'}
                          </Button>
                        </div>
                      </>
                    )
                  ) : profile.kind === 'xbox' ? (
                    <>
                      <SettingsRow
                        label={xboxProfile ? `${xboxProfile.gamertag} (${xboxProfile.gamerscore.toLocaleString()} G)` : 'Xbox Live'}
                        description={
                          xboxProfile
                            ? `XUID: ${xboxProfile.xuid}${xboxProfile.accountTier ? ` · ${xboxProfile.accountTier}` : ''}`
                            : 'Sign in with your Microsoft / Xbox account via OAuth (XAU/SISU) to read games and unlock achievements.'
                        }
                      >
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant={xboxProfile ? 'outline' : 'default'}
                            size="sm"
                            onClick={handleXboxOAuthLogin}
                            disabled={isXboxLoggingIn}
                          >
                            {isXboxLoggingIn ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Globe2 className="h-3.5 w-3.5" />
                            )}
                            {isXboxLoggingIn
                              ? 'Signing in…'
                              : xboxProfile
                                ? 'Switch Account'
                                : 'Sign in with Microsoft'}
                          </Button>
                          {xboxProfile && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={handleXboxLogout}
                              disabled={isXboxLoggingIn}
                            >
                              Disconnect
                            </Button>
                          )}
                        </div>
                      </SettingsRow>

                      <SettingsRow
                        label="XBL3.0 Token (Optional)"
                        description="Or paste an XBL3.0 x=... token directly if you prefer manual authentication."
                      >
                        <div className="flex items-center gap-1.5">
                          <Input
                            type={showXboxXauth ? 'text' : 'password'}
                            value={xboxXauthInput}
                            onChange={(e) => setXboxXauthInput(e.target.value)}
                            className="h-8 w-52 text-xs"
                            placeholder="XBL3.0 x=..."
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setShowXboxXauth((v) => !v)}
                          >
                            {showXboxXauth ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={handleXboxXauthLogin}
                            disabled={isXboxLoggingIn || !xboxXauthInput.trim()}
                          >
                            Connect
                          </Button>
                        </div>
                      </SettingsRow>

                      {xboxStatus && (
                        <div className="px-4 py-2.5">
                          <p className="text-xs text-muted-foreground-2">{xboxStatus}</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <SettingsRow
                      label={t('settings.connections.hydraDbPathTitle')}
                      description={hydraDefaultPath || '--'}
                    >
                      <div className="flex items-center gap-2">
                        <Input
                          value={hydraDbPath}
                          onChange={async (event) => {
                            const value = event.target.value;
                            setHydraDbPath(value);
                            await saveSettings({ hydraDbPath: value });
                            window.dispatchEvent(new Event('settings-saved'));
                          }}
                          className="h-8 w-56 text-xs"
                          placeholder={hydraDefaultPath || '~/.config/hydralauncher/hydra-db'}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={async () => {
                            setIsHydraSelecting(true);
                            try {
                              const selected = await invoke<string | null>('pick_folder');
                              if (selected) {
                                setHydraDbPath(selected);
                                await saveSettings({ hydraDbPath: selected });
                                window.dispatchEvent(new Event('settings-saved'));
                              }
                            } catch (error) {
                              console.error('Failed to pick folder:', error);
                            } finally {
                              setIsHydraSelecting(false);
                            }
                          }}
                          disabled={isHydraSelecting}
                          title={t('settings.connections.hydraSelectFolder')}
                        >
                          {isHydraSelecting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FolderOpen className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        {hydraDbPath && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              setHydraDbPath('');
                              await saveSettings({ hydraDbPath: '' });
                              window.dispatchEvent(new Event('settings-saved'));
                            }}
                          >
                            {t('settings.connections.hydraResetDefault')}
                          </Button>
                        )}
                      </div>
                    </SettingsRow>
                  )}
                </div>
              </AccordionCard>
            );
          })}
        </div>
      </SettingsSection>
    </SettingsPage>
  );
};

export default ConnectionsSettings;
