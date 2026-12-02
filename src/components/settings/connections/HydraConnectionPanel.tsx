import React, { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { AlertCircle, FolderOpen, Loader2 } from 'lucide-react';
import { useI18n } from '../../../contexts/I18nContext';
import { saveSettings } from '../../../tauri-api';
import { Input } from '@/components/ui/input';
import { Button, SettingsRow } from '../shared';

interface HydraConnectionPanelProps {
  available: boolean;
  hydraDbPath: string;
  setHydraDbPath: (path: string) => void;
  hydraDefaultPath: string;
}

export const HydraConnectionPanel: React.FC<HydraConnectionPanelProps> = ({
  available,
  hydraDbPath,
  setHydraDbPath,
  hydraDefaultPath,
}) => {
  const { t } = useI18n();
  const [isSelecting, setIsSelecting] = useState(false);

  const persistPath = async (value: string) => {
    setHydraDbPath(value);
    await saveSettings({ hydraDbPath: value });
    window.dispatchEvent(new Event('settings-saved'));
  };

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
              {t('settings.connections.hydraUnavailableHint')}
            </p>
          </div>
        </div>
      )}

      <SettingsRow
        label={t('settings.connections.hydraDbPathTitle')}
        description={hydraDefaultPath || '--'}
      >
        <div className="flex items-center gap-2">
          <Input
            value={hydraDbPath}
            onChange={(e) => void persistPath(e.target.value)}
            className="h-8 w-56 text-xs"
            placeholder={hydraDefaultPath || '~/.config/hydralauncher/hydra-db'}
          />
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={async () => {
              setIsSelecting(true);
              try {
                const selected = await invoke<string | null>('pick_folder');
                if (selected) await persistPath(selected);
              } catch (error) {
                console.error('Failed to pick folder:', error);
              } finally {
                setIsSelecting(false);
              }
            }}
            disabled={isSelecting}
            title={t('settings.connections.hydraSelectFolder')}
          >
            {isSelecting ? (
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
              onClick={() => void persistPath('')}
            >
              {t('settings.connections.hydraResetDefault')}
            </Button>
          )}
        </div>
      </SettingsRow>
    </div>
  );
};
