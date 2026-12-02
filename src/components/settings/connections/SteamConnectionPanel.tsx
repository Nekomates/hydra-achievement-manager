import React from 'react';
import {
  AlertCircle,
  Database,
  ExternalLink,
  FolderOpen,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useI18n } from '../../../contexts/I18nContext';
import { SteamAchievementSource } from '../../../types';
import {
  Button,
  SegmentedControl,
  SettingsRow,
  SettingsToggleRow,
} from '../shared';
import { DisclaimerCard } from './DisclaimerCard';
import { cn } from '@/lib/utils';

export interface SteamSubAccount {
  personaName: string;
  steamId64: string;
  accountName?: string | null;
  avatarUrl?: string | null;
  profileUrl: string;
}

interface SteamConnectionPanelProps {
  available: boolean;
  subAccounts: SteamSubAccount[];
  disclaimerAccepted: boolean;
  onAcceptDisclaimer: () => Promise<void>;
  steamIntegrationEnabled: boolean;
  setSteamIntegrationEnabled: (enabled: boolean) => void;
  steamAchievementSource: SteamAchievementSource;
  setSteamAchievementSource: (source: SteamAchievementSource) => void;
  hideSteamGamesWithoutAchievements: boolean;
  setHideSteamGamesWithoutAchievements: (enabled: boolean) => void;
  steamLibPath: string | null;
  steamDllPath: string | null;
  isSteamMissing: boolean;
  steamFailureReason: string | null;
  isSelectingVdf: boolean;
  isSelectingDll: boolean;
  isRetryingConnection: boolean;
  onPickVdf: () => Promise<void>;
  onPickDll: () => Promise<void>;
  onRetryConnection: () => Promise<void>;
}

export const SteamConnectionPanel: React.FC<SteamConnectionPanelProps> = ({
  available,
  subAccounts,
  disclaimerAccepted,
  onAcceptDisclaimer,
  steamIntegrationEnabled,
  setSteamIntegrationEnabled,
  steamAchievementSource,
  setSteamAchievementSource,
  hideSteamGamesWithoutAchievements,
  setHideSteamGamesWithoutAchievements,
  steamLibPath,
  steamDllPath,
  isSteamMissing,
  steamFailureReason,
  isSelectingVdf,
  isSelectingDll,
  isRetryingConnection,
  onPickVdf,
  onPickDll,
  onRetryConnection,
}) => {
  const { t } = useI18n();

  return (
    <div className="divide-y-[0.5px] divide-border-1">
      {!available && (
        <div className="flex items-start gap-3 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground-2" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">
              {t('settings.connections.unavailable')}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground-2">
              {t('settings.connections.steamUnavailableHint')}
            </p>
          </div>
        </div>
      )}

      {subAccounts.length > 0 && (
        <div className="flex flex-col gap-3 p-4">
          <div>
            <p className="text-sm font-medium text-foreground">
              {t('settings.connections.steamAccounts')}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground-2">
              {t('settings.connections.steamHint')}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {subAccounts.map((sub) => (
              <a
                key={sub.steamId64}
                href={sub.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-(--radius-card) border-[0.5px] border-border bg-background/40 px-3 py-2.5 transition-colors hover:bg-secondary/60"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-[0.5px] border-border bg-muted text-xs font-medium text-muted-foreground">
                    {sub.avatarUrl ? (
                      <img
                        src={sub.avatarUrl}
                        alt={sub.personaName}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                          (e.currentTarget.nextElementSibling as HTMLElement | null)?.classList.remove('hidden');
                        }}
                      />
                    ) : null}
                    <span className={cn('text-xs', sub.avatarUrl && 'hidden')}>
                      {(sub.personaName || sub.accountName || '?').slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {sub.personaName || sub.accountName || sub.steamId64}
                    </p>
                    {sub.accountName && sub.accountName !== sub.personaName && (
                      <p className="truncate text-xs text-muted-foreground-2">{sub.accountName}</p>
                    )}
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground-2" />
              </a>
            ))}
          </div>
        </div>
      )}

      {!disclaimerAccepted ? (
        <DisclaimerCard
          title={t('settings.connections.steamDisclaimerTitle')}
          body={t('settings.connections.steamDisclaimerBody')}
          acceptLabel={t('settings.connections.steamDisclaimerAccept')}
          continueLabel={t('settings.connections.retroDisclaimerContinue')}
          onAccept={onAcceptDisclaimer}
        />
      ) : (
        <>
          <SettingsToggleRow
            label={t('settings.api.steamIntegrationTitle')}
            description={t('settings.api.steamIntegrationBetaNotice')}
            checked={steamIntegrationEnabled}
            disabled={isSteamMissing}
            onCheckedChange={setSteamIntegrationEnabled}
          />

          <SettingsRow
            label={t('settings.connections.steamAchievementSource')}
            description={t('settings.connections.steamAchievementSourceDesc')}
          >
            <SegmentedControl
              value={steamAchievementSource}
              onChange={setSteamAchievementSource}
              options={[
                { value: 'steamworks', label: t('settings.connections.steamworksSource') },
                { value: 'steamapi', label: t('settings.connections.steamApiSource') },
              ]}
            />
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
              onClick={onPickVdf}
              disabled={isSelectingVdf}
            >
              {isSelectingVdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FolderOpen className="h-3.5 w-3.5" />
              )}
              {isSelectingVdf ? t('settings.api.selecting') : t('settings.api.selectSteamVdf')}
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
              onClick={onPickDll}
              disabled={isSelectingDll}
            >
              {isSelectingDll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Database className="h-3.5 w-3.5" />
              )}
              {isSelectingDll ? t('settings.api.selecting') : t('settings.api.selectSteamDll')}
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
                  <p className="text-xs leading-relaxed text-muted-foreground-2">
                    {t('settings.api.steamIntegrationMissingWarning')}
                  </p>
                  {steamFailureReason && (
                    <p className="mt-2 rounded-md border-[0.5px] border-border bg-background/60 px-2.5 py-1.5 font-mono text-xs break-all text-muted-foreground">
                      {t('settings.api.steamIntegrationFailureReason')} {steamFailureReason}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRetryConnection}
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
    </div>
  );
};
