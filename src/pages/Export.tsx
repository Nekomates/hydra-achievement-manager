import React, { useState, useEffect, useRef } from 'react';
import { openPath } from '@tauri-apps/plugin-opener';
import { SteamSearchResult } from '../types';
import { useI18n } from '../contexts/I18nContext';
import { exportAchievements, onExportProgress } from '../tauri-api';
import { FolderIcon, TrophyIcon } from '../components/Icons';
import { Button } from '@/components/ui/button';
import { getSteamHeaderUrl } from '@/lib/steam-assets';
import DitherBackground from '../components/DitherBackground';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

interface ExportProgressPayload {
  current: number;
  total: number;
  name: string;
  icon: string;
}

const ExportPage: React.FC<{
  game: SteamSearchResult;
  onFinish: () => void;
}> = ({ game, onFinish }) => {
  const { t } = useI18n();
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportDir, setExportDir] = useState<string | null>(null);
  const [progress, setProgress] = useState<ExportProgressPayload | null>(null);
  const [headerFailed, setHeaderFailed] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    let active = true;
    let unlistenFn: (() => void) | undefined;

    onExportProgress((payload: ExportProgressPayload) => {
      if (active) {
        setProgress(payload);
      }
    })
      .then((unlisten) => {
        if (active) {
          unlistenFn = unlisten;
        } else {
          unlisten();
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      unlistenFn?.();
    };
  }, []);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const runExport = async () => {
      try {
        const result = await exportAchievements(game.id.toString());
        if (result?.cancelled) {
          onFinish();
          return;
        }
        if (result?.success) {
          if (result.exportDir) {
            setExportDir(result.exportDir);
          }
          setIsComplete(true);
        } else {
          setError(result?.message || 'Export failed');
        }
      } catch (err: any) {
        setError(err?.message || String(err) || 'Export failed');
      }
    };

    runExport();
  }, [game.id, onFinish]);

  const percent =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : 0;

  const statusText = !progress
    ? t('exportPage.initializing')
    : progress.current / progress.total < 0.2
      ? t('exportPage.fetchingData')
      : progress.current / progress.total > 0.9
        ? t('exportPage.finalizing')
        : t('exportPage.writingFile');

  const headerUrl = game.imageUrl || getSteamHeaderUrl(game.id);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden p-6">
      <DitherBackground intensity={0.85} />
      <div className="relative z-10 w-full max-w-lg rounded-(--radius-card) bg-card/85 backdrop-blur-md shadow-card border-[0.5px] border-border-1 p-6 space-y-6">
        {/* Game Header */}
        <div className="flex items-center gap-3.5">
          {!headerFailed && headerUrl ? (
            <img
              src={headerUrl}
              alt={game.name}
              onError={() => setHeaderFailed(true)}
              className="h-11 w-20 shrink-0 rounded-md object-cover bg-secondary"
            />
          ) : (
            <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground-1">
              <TrophyIcon className="size-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-medium text-foreground">
              {game.name}
            </h1>
            <p className="text-xs text-muted-foreground-1">
              {error
                ? t('exportPage.error')
                : isComplete
                  ? t('exportPage.complete')
                  : t('exportPage.exporting')}
            </p>
          </div>
          {!error && !isComplete && (
            <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">
              {percent}%
            </span>
          )}
        </div>

        {/* Body */}
        {error ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-lg bg-destructive/10 p-3.5 text-destructive">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed break-words">{error}</p>
            </div>
            <div className="flex justify-end">
              <Button onClick={onFinish}>{t('exportPage.close')}</Button>
            </div>
          </div>
        ) : isComplete ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 rounded-md bg-secondary/50 px-3 py-2">
              <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-foreground">
                  {t('exportPage.complete')}
                </p>
                {exportDir && (
                  <p className="truncate text-[11px] text-muted-foreground-2" title={exportDir}>
                    {exportDir}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              {exportDir && (
                <Button
                  variant="outline"
                  onClick={() => {
                    openPath(exportDir).catch((err) =>
                      console.error('Failed to open export folder:', err)
                    );
                  }}
                >
                  <FolderIcon className="size-4" />
                  <span>{t('exportPage.openFolder')}</span>
                </Button>
              )}
              <Button onClick={onFinish}>{t('exportPage.done')}</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {progress ? (
              <div className="flex items-center gap-3 rounded-lg bg-secondary/45 p-3">
                {progress.icon ? (
                  <img
                    src={progress.icon}
                    alt={progress.name}
                    className="size-11 shrink-0 rounded-md object-cover bg-secondary"
                  />
                ) : (
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground-1">
                    <TrophyIcon className="size-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {progress.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground-2 tabular-nums">
                    {progress.current} / {progress.total}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-lg bg-secondary/45 p-3 text-muted-foreground-1">
                <Loader2 className="size-4 animate-spin shrink-0" />
                <span className="text-xs">{t('exportPage.initializing')}</span>
              </div>
            )}

            <div className="space-y-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-200 ease-out"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground-2">
                <span>{statusText}</span>
                {progress && (
                  <span className="tabular-nums">
                    {progress.current} / {progress.total}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExportPage;
