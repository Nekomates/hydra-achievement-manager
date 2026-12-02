import React from 'react';
import {
  CheckCircle2,
  Globe2,
  KeyRound,
  Loader2,
  LockKeyhole,
  UserRound,
} from 'lucide-react';
import { useI18n } from '../../../contexts/I18nContext';
import { Input } from '@/components/ui/input';
import { Button, SettingsRow } from '../shared';
import { DisclaimerCard } from './DisclaimerCard';
import { SecretInput } from './SecretInput';

interface RetroConnectionPanelProps {
  disclaimerAccepted: boolean;
  onAcceptDisclaimer: () => Promise<void>;
  retroUsername: string;
  setRetroUsername: (val: string) => void;
  retroApiKey: string;
  setRetroApiKey: (val: string) => void;
  retroRuntimePassword: string;
  setRetroRuntimePassword: (val: string) => void;
  hasRetroRuntimeToken: boolean;
  isRetroRuntimeLoggingIn: boolean;
  onRetroRuntimeLogin: () => Promise<void>;
  retroWebCookie: string;
  isRetroWebSessionLoggingIn: boolean;
  onRetroWebSessionLogin: () => Promise<void>;
  retroStatus: string | null;
  retroRuntimeStatus: string | null;
  retroWebSessionStatus: string | null;
  isRetroSaved: boolean;
  onSaveCredentials: () => Promise<void>;
}

export const RetroConnectionPanel: React.FC<RetroConnectionPanelProps> = ({
  disclaimerAccepted,
  onAcceptDisclaimer,
  retroUsername,
  setRetroUsername,
  retroApiKey,
  setRetroApiKey,
  retroRuntimePassword,
  setRetroRuntimePassword,
  hasRetroRuntimeToken,
  isRetroRuntimeLoggingIn,
  onRetroRuntimeLogin,
  retroWebCookie,
  isRetroWebSessionLoggingIn,
  onRetroWebSessionLogin,
  retroStatus,
  retroRuntimeStatus,
  retroWebSessionStatus,
  isRetroSaved,
  onSaveCredentials,
}) => {
  const { t } = useI18n();
  const hasRetroWebSession = !!retroWebCookie.trim();

  if (!disclaimerAccepted) {
    return (
      <DisclaimerCard
        title={t('settings.connections.retroDisclaimerTitle')}
        body={t('settings.connections.retroDisclaimerBody')}
        note={t('settings.connections.retroDisclaimerMode')}
        acceptLabel={t('settings.connections.retroDisclaimerAccept')}
        continueLabel={t('settings.connections.retroDisclaimerContinue')}
        onAccept={onAcceptDisclaimer}
      />
    );
  }

  return (
    <div className="divide-y-[0.5px] divide-border-1">
      <SettingsRow
        label={t('settings.connections.retroUsername')}
        description={t('settings.connections.retroUsernameDesc')}
      >
        <div className="relative w-56">
          <UserRound className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground-2" />
          <Input
            value={retroUsername}
            onChange={(e) => setRetroUsername(e.target.value)}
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
          <SecretInput
            value={retroRuntimePassword}
            onChange={setRetroRuntimePassword}
            placeholder="password"
            autoComplete="current-password"
            className="w-44"
            icon={<LockKeyhole className="h-3.5 w-3.5" />}
            showLabel={t('settings.connections.showSecret')}
            hideLabel={t('settings.connections.hideSecret')}
          />
          <Button
            type="button"
            variant={hasRetroRuntimeToken ? 'outline' : 'secondary'}
            size="sm"
            onClick={onRetroRuntimeLogin}
            disabled={isRetroRuntimeLoggingIn || !retroUsername.trim() || !retroRuntimePassword}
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
        <SecretInput
          value={retroApiKey}
          onChange={setRetroApiKey}
          placeholder="API key"
          className="w-56"
          icon={<KeyRound className="h-3.5 w-3.5" />}
          showLabel={t('settings.connections.showSecret')}
          hideLabel={t('settings.connections.hideSecret')}
        />
      </SettingsRow>

      <SettingsRow
        label={t('settings.connections.retroWebSession')}
        description={
          hasRetroWebSession
            ? t('settings.connections.retroWebSessionDesc')
            : t('settings.connections.retroWebSessionMissingDesc')
        }
      >
        <Button
          type="button"
          variant={hasRetroWebSession ? 'outline' : 'secondary'}
          size="sm"
          onClick={onRetroWebSessionLogin}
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
          {retroStatus && <p className="text-xs text-muted-foreground-2">{retroStatus}</p>}
          {retroRuntimeStatus && (
            <p className="text-xs text-muted-foreground-2">{retroRuntimeStatus}</p>
          )}
          {retroWebSessionStatus && (
            <p className="text-xs text-muted-foreground-2">{retroWebSessionStatus}</p>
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
          onClick={onSaveCredentials}
          disabled={isRetroSaved}
        >
          {isRetroSaved ? 'Saved' : 'Save'}
        </Button>
      </div>
    </div>
  );
};
