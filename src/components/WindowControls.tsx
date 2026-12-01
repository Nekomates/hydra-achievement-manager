import React, { useState, useEffect } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { CloseIcon, MinimizeIcon, MaximizeIcon, RestoreIcon } from "./Icons";

const appWindow = getCurrentWebviewWindow();

const WindowControls: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    // Listen for resize/maximize changes natively
    const unlisten = appWindow.onResized(async () => {
      const maximized = await appWindow.isMaximized();
      setIsMaximized(maximized);
    });

    return () => {
      unlisten.then((u) => u());
    };
  }, []);

  const handleMinimize = () => {
    appWindow.minimize();
  };

  const handleMaximize = async () => {
    try {
      if (isMaximized) {
        await appWindow.unmaximize();
      } else {
        await appWindow.maximize();
      }
    } catch (e) {
      console.error("Failed to toggle maximize:", e);
    }
  };

  const handleClose = () => {
    appWindow.close();
  };

  const btnClass =
    "h-10 w-12 flex items-center justify-center text-sidebar-foreground hover:text-sidebar-primary-foreground hover:bg-sidebar-accent transition-colors duration-100";

  const iconStyle = { fontSize: '14px' } as const;

  return (
    <div
      className="flex items-center h-full"
      onMouseDown={(e) => e.stopPropagation()} // Prevent dragging when clicking buttons
    >
      <button
        onClick={handleMinimize}
        className={btnClass}
        aria-label="Minimize"
      >
        <MinimizeIcon className="shrink-0" style={iconStyle} />
      </button>
      <button
        onClick={handleMaximize}
        className={btnClass}
        aria-label={isMaximized ? "Restore" : "Maximize"}
      >
        {isMaximized ? (
          <RestoreIcon className="shrink-0" style={iconStyle} />
        ) : (
          <MaximizeIcon className="shrink-0" style={iconStyle} />
        )}
      </button>
      <button
        onClick={handleClose}
        className={`${btnClass} hover:bg-red-600 hover:text-white`}
        aria-label="Close"
      >
        <CloseIcon className="shrink-0" style={iconStyle} />
      </button>
    </div>
  );
};

export default WindowControls;
