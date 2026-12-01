import React, { useCallback } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import WindowControls from "./WindowControls";
import { useI18n } from "../contexts/I18nContext";
import { SearchIcon } from "./Icons";

interface TitleBarProps {
  searchQuery?: string;
  onSearchQueryChange?: (value: string) => void;
}

const TitleBar: React.FC<TitleBarProps> = ({ searchQuery, onSearchQueryChange }) => {
  const { t } = useI18n();

  const handleDoubleClick = useCallback(async () => {
    try {
      const appWindow = getCurrentWebviewWindow();
      const maximized = await appWindow.isMaximized();
      if (maximized) {
        await appWindow.unmaximize();
      } else {
        await appWindow.maximize();
      }
    } catch (e) {
      console.error("Failed to toggle maximize:", e);
    }
  }, []);

  return (
    <div
      className="relative z-50 h-10 flex items-center justify-between pl-3 pr-0 text-sm select-none cursor-default w-full shrink-0 bg-chrome"
      data-tauri-drag-region
      onDoubleClick={handleDoubleClick}
    >
      <div className="flex items-center pointer-events-none">
        <span className="font-sans text-xs font-medium tracking-tight text-muted-foreground-1">
          Project HAM
        </span>
      </div>

      {onSearchQueryChange && (
        <div
          className="absolute left-1/2 -translate-x-1/2"
          onMouseDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <div className="relative flex items-center w-[26rem]">
            <span className="absolute left-2.5 flex items-center pointer-events-none text-muted-foreground-2">
              <SearchIcon className="shrink-0" style={{ fontSize: '14px' }} />
            </span>
            <input
              type="text"
              value={searchQuery ?? ''}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={`${t('sidebar.search')}...`}
              className="w-full h-7 pl-8 pr-12 rounded-md bg-panel border-[0.5px] border-border-1 text-xs text-foreground placeholder-muted-foreground-2 outline-none hover:border-border-2 focus:border-border-2 focus:bg-panel transition-colors duration-100"
            />
            <div id="titlebar-page-actions" className="absolute right-1 flex items-center gap-0.5" />
          </div>
        </div>
      )}

      <div className="h-full flex items-center">
        <WindowControls />
      </div>
    </div>
  );
};

export default TitleBar;
