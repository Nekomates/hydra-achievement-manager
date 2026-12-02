import React from 'react';
import { Globe2, KeyRound, Loader2 } from 'lucide-react';
import { XboxConnectionProfile } from '../../../types';
import { Button, SettingsRow } from '../shared';
import { SecretInput } from './SecretInput';

interface XboxConnectionPanelProps {
  xboxProfile: XboxConnectionProfile | null;
  isXboxLoggingIn: boolean;
  xboxXauthInput: string;
  setXboxXauthInput: (val: string) => void;
  xboxStatus: string | null;
  onOAuthLogin: () => Promise<void>;
  onXauthLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export const XboxConnectionPanel: React.FC<XboxConnectionPanelProps> = ({
  xboxProfile,
  isXboxLoggingIn,
  xboxXauthInput,
  setXboxXauthInput,
  xboxStatus,
  onOAuthLogin,
  onXauthLogin,
  onLogout,
}) => {
  return (
    <div className="divide-y-[0.5px] divide-border-1">
      <SettingsRow
        label={
          xboxProfile
            ? `${xboxProfile.gamertag} · ${xboxProfile.gamerscore.toLocaleString()} G`
            : 'Xbox Live'
        }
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
            onClick={onOAuthLogin}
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
              onClick={onLogout}
              disabled={isXboxLoggingIn}
            >
              Disconnect
            </Button>
          )}
        </div>
      </SettingsRow>

      <SettingsRow
        label="XBL3.0 Token (Optional)"
        description="Paste an XBL3.0 x=... token directly if you prefer manual authentication."
      >
        <div className="flex items-center gap-2">
          <SecretInput
            value={xboxXauthInput}
            onChange={setXboxXauthInput}
            placeholder="XBL3.0 x=..."
            className="w-52"
            icon={<KeyRound className="h-3.5 w-3.5" />}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onXauthLogin}
            disabled={isXboxLoggingIn || !xboxXauthInput.trim()}
          >
            Connect
          </Button>
        </div>
      </SettingsRow>

      {xboxStatus && (
        <div className="px-4 py-3">
          <p className="text-xs text-muted-foreground-2">{xboxStatus}</p>
        </div>
      )}
    </div>
  );
};
