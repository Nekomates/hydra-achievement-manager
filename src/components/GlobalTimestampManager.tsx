import React, { useState } from 'react';
import { Timestamp } from '../types';
import TimestampSelector from './TimestampSelector';
import { useTheme } from '../contexts/ThemeContext';
import { useI18n } from '../contexts/I18nContext';
import { ChevronLeftIcon } from './Icons';
import { Button } from '@/components/ui/button';
import { dateToTimestamp, emptyTimestamp } from '../formatters';

export type UnlockMode = 'random' | 'current' | 'custom';

interface GlobalTimestampManagerProps {
  mode: UnlockMode;
  setMode: (mode: UnlockMode) => void;
  timestamp: Timestamp;
  setTimestamp: (timestamp: Timestamp) => void;
}

const GlobalTimestampManager: React.FC<GlobalTimestampManagerProps> = ({ mode, setMode, timestamp, setTimestamp }) => {
  const { dateFormat, timeFormat } = useTheme();
  const { t } = useI18n();
  const [isEditingCustom, setIsEditingCustom] = useState(false);

  const handleModeClick = (newMode: UnlockMode) => {
    setMode(newMode);
    if (newMode === 'custom') {
      setIsEditingCustom(true);
    }
  };

  const handleBackClick = () => {
    setIsEditingCustom(false);
  };

  const handleTimestampChange = (field: keyof Timestamp, value: string) => {
    setTimestamp({ ...timestamp, [field]: value });
  };

  const handleTimestampClear = () => {
    setTimestamp(emptyTimestamp());
  };

  const handleSetCurrentTimestamp = () => {
    setTimestamp(dateToTimestamp(new Date(), timeFormat));
  };

  const modes: { key: UnlockMode; label: string }[] = [
    { key: 'random', label: t('globalTimestampManager.random') },
    { key: 'current', label: t('globalTimestampManager.current') },
    { key: 'custom', label: t('globalTimestampManager.custom') },
  ];

  return (
    <div className="relative">
      {isEditingCustom ? (
        <div className="flex items-center gap-1.5 rounded-lg border-[0.5px] border-border-1 bg-secondary/70 p-1 w-full md:w-[380px]">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleBackClick}
            className="size-7 shrink-0"
            aria-label={t('common.back')}
          >
            <ChevronLeftIcon className="size-4" />
          </Button>
          <div className="h-4 w-px bg-border-1 shrink-0" />
          <div className="flex-1 min-w-0">
            <TimestampSelector
              timestamp={timestamp}
              onChange={handleTimestampChange}
              onClear={handleTimestampClear}
              onSetCurrent={handleSetCurrentTimestamp}
              disabled={false}
              dateFormat={dateFormat}
              timeFormat={timeFormat}
            />
          </div>
        </div>
      ) : (
        <div className="inline-flex items-center rounded-lg border-[0.5px] border-border-1 bg-secondary/70 p-0.5 w-full md:w-auto">
          {modes.map((m) => {
            const active = mode === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => handleModeClick(m.key)}
                className={`flex-1 md:flex-none h-7 px-3.5 rounded-md text-xs font-medium transition-colors duration-100 cursor-pointer outline-none select-none ${
                  active
                    ? 'bg-card text-foreground border-[0.5px] border-border-1'
                    : 'text-muted-foreground-1 hover:text-foreground border-[0.5px] border-transparent'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default GlobalTimestampManager;
