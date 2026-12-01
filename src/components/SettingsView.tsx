import React, { useState, useEffect, useRef, useMemo } from "react";
import { ArrowLeft } from "lucide-react";
import {
  LanguageIcon,
  PaletteIcon,
  SteamIcon,
  GameIcon,
  UpdateIcon,
  InfoIcon,
  FolderIcon,
  BugIcon,
  ExportIcon,
  SearchIcon,
} from "./Icons";
import LocaleSettings from "./settings/LanguageSettings";
import AboutSettings from "./settings/AboutSettings";
import AppearanceSettings from "./settings/AppearanceSettings";
import UpdateSettings from "./settings/UpdateSettings";
import ApiSettings from "./settings/ApiSettings";
import ConnectionsSettings from "./settings/ConnectionsSettings";
import MonitoredSettings from "./settings/MonitoredSettings";
import DebugSettings from "./settings/DebugSettings";
import BackupSettings from "./settings/BackupSettings";
import {
  DateFormat,
  TimeFormat,
  SidebarGameScale,
  ApiSource,
  GamesViewMode,
  SteamAchievementSource,
} from "../types";
import { useTheme, Theme } from "../contexts/ThemeContext";
import { useI18n, Language } from "../contexts/I18nContext";

type SubTabId =
  | "appearance"
  | "language"
  | "monitored"
  | "api"
  | "connections"
  | "backup"
  | "updates"
  | "about"
  | "debug";

interface SettingsViewProps {
  onClose: () => void;
  onNotifyToast: (toast: {
    title: string;
    message: string;
    durationMs?: number;
    type?: string;
  }) => void;
}

const SettingsView: React.FC<SettingsViewProps> = ({ onClose, onNotifyToast }) => {
  const [activeSubTab, setActiveSubTab] = useState<SubTabId>("appearance");
  const [searchQuery, setSearchQuery] = useState("");
  const { t, language, setLanguage } = useI18n();

  const {
    theme,
    setTheme,
    dateFormat,
    setDateFormat,
    timeFormat,
    setTimeFormat,
    sidebarGameScale,
    setSidebarGameScale,
    sidebarMarquee,
    setSidebarMarquee,
    hideHiddenAchievements,
    setHideHiddenAchievements,
    sidebarWidth,
    gamesViewMode,
    setGamesViewMode,
  } = useTheme();

  const [selectedLanguage, setSelectedLanguage] = useState<Language>(language);
  const [selectedTheme, setSelectedTheme] = useState<Theme>(theme);
  const [selectedDateFormat, setSelectedDateFormat] = useState<DateFormat>(dateFormat);
  const [selectedTimeFormat, setSelectedTimeFormat] = useState<TimeFormat>(timeFormat);
  const [selectedSidebarGameScale, setSelectedSidebarGameScale] =
    useState<SidebarGameScale>(sidebarGameScale);
  const [selectedSidebarMarquee, setSelectedSidebarMarquee] =
    useState<boolean>(sidebarMarquee);
  const [selectedGamesViewMode, setSelectedGamesViewMode] =
    useState<GamesViewMode>(gamesViewMode);
  const [selectedHideHiddenAchievements, setSelectedHideHiddenAchievements] =
    useState<boolean>(hideHiddenAchievements);
  const [selectedApi, setSelectedApi] = useState<ApiSource>("hydra");
  const [steamApiKey, setSteamApiKey] = useState<string>("");
  const [steamIntegrationEnabled, setSteamIntegrationEnabled] =
    useState<boolean>(false);
  const [steamAchievementSource, setSteamAchievementSource] =
    useState<SteamAchievementSource>("steamworks");
  const [hideSteamGamesWithoutAchievements, setHideSteamGamesWithoutAchievements] =
    useState<boolean>(true);
  const [forceFrontendFetch, setForceFrontendFetch] = useState<boolean>(false);

  const [savedSettings, setSavedSettings] = useState({
    language,
    theme,
    dateFormat,
    timeFormat,
    sidebarGameScale,
    sidebarMarquee,
    hideHiddenAchievements,
    gamesViewMode,
    selectedApi: "hydra" as ApiSource,
    steamApiKey: "",
    steamIntegrationEnabled: false,
    steamAchievementSource: "steamworks" as SteamAchievementSource,
    hideSteamGamesWithoutAchievements: true,
    forceFrontendFetch: false,
  });
  const [isDirty, setIsDirty] = useState(false);
  const didLoadSettingsRef = useRef(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        if ((window as any).electronAPI) {
          const loadedSettings = await (window as any).electronAPI.loadSettings();
          if (loadedSettings) {
            if (loadedSettings.selectedApi) setSelectedApi(loadedSettings.selectedApi);
            if (loadedSettings.steamApiKey) setSteamApiKey(loadedSettings.steamApiKey);
            if (loadedSettings.steamIntegrationEnabled !== undefined) {
              setSteamIntegrationEnabled(loadedSettings.steamIntegrationEnabled);
            }
            if (loadedSettings.steamAchievementSource) {
              setSteamAchievementSource(
                loadedSettings.steamAchievementSource === "api"
                  ? "steamapi"
                  : loadedSettings.steamAchievementSource,
              );
            }
            if (loadedSettings.hideSteamGamesWithoutAchievements !== undefined) {
              setHideSteamGamesWithoutAchievements(
                loadedSettings.hideSteamGamesWithoutAchievements,
              );
            }
            if (loadedSettings.gamesViewMode) {
              setSelectedGamesViewMode(loadedSettings.gamesViewMode);
            }
            if (loadedSettings.hideHiddenAchievements !== undefined) {
              setSelectedHideHiddenAchievements(loadedSettings.hideHiddenAchievements);
            }
            if (loadedSettings.forceFrontendFetch !== undefined) {
              setForceFrontendFetch(loadedSettings.forceFrontendFetch);
            }

            setSavedSettings({
              language: loadedSettings.language || language,
              theme: loadedSettings.theme || theme,
              dateFormat: loadedSettings.dateFormat || dateFormat,
              timeFormat: loadedSettings.timeFormat || timeFormat,
              sidebarGameScale: loadedSettings.sidebarGameScale || sidebarGameScale,
              sidebarMarquee: loadedSettings.sidebarMarquee || sidebarMarquee,
              hideHiddenAchievements:
                loadedSettings.hideHiddenAchievements ?? hideHiddenAchievements,
              gamesViewMode: loadedSettings.gamesViewMode || gamesViewMode,
              selectedApi: loadedSettings.selectedApi || "hydra",
              steamApiKey: loadedSettings.steamApiKey || "",
              steamIntegrationEnabled: loadedSettings.steamIntegrationEnabled || false,
              steamAchievementSource:
                loadedSettings.steamAchievementSource === "api"
                  ? "steamapi"
                  : loadedSettings.steamAchievementSource || "steamworks",
              hideSteamGamesWithoutAchievements:
                loadedSettings.hideSteamGamesWithoutAchievements ?? true,
              forceFrontendFetch: loadedSettings.forceFrontendFetch || false,
            });
          }
        }
      } catch (error) {
        console.error("Error loading settings:", error);
      } finally {
        didLoadSettingsRef.current = true;
      }
    };

    loadSettings();
    return () => {
      didLoadSettingsRef.current = false;
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => setSelectedLanguage(language), [language]);
  useEffect(() => setSelectedTheme(theme), [theme]);
  useEffect(() => setSelectedDateFormat(dateFormat), [dateFormat]);
  useEffect(() => setSelectedTimeFormat(timeFormat), [timeFormat]);
  useEffect(() => setSelectedSidebarGameScale(sidebarGameScale), [sidebarGameScale]);
  useEffect(() => setSelectedSidebarMarquee(sidebarMarquee), [sidebarMarquee]);
  useEffect(
    () => setSelectedHideHiddenAchievements(hideHiddenAchievements),
    [hideHiddenAchievements],
  );
  useEffect(() => setSelectedGamesViewMode(gamesViewMode), [gamesViewMode]);

  useEffect(() => {
    const dirty =
      selectedLanguage !== savedSettings.language ||
      selectedTheme !== savedSettings.theme ||
      selectedDateFormat !== savedSettings.dateFormat ||
      selectedTimeFormat !== savedSettings.timeFormat ||
      selectedSidebarGameScale !== savedSettings.sidebarGameScale ||
      selectedSidebarMarquee !== savedSettings.sidebarMarquee ||
      selectedGamesViewMode !== savedSettings.gamesViewMode ||
      selectedHideHiddenAchievements !== savedSettings.hideHiddenAchievements ||
      selectedApi !== savedSettings.selectedApi ||
      steamApiKey !== savedSettings.steamApiKey ||
      steamIntegrationEnabled !== savedSettings.steamIntegrationEnabled ||
      steamAchievementSource !== savedSettings.steamAchievementSource ||
      hideSteamGamesWithoutAchievements !==
        savedSettings.hideSteamGamesWithoutAchievements ||
      forceFrontendFetch !== savedSettings.forceFrontendFetch;
    setIsDirty(dirty);
  }, [
    selectedLanguage,
    selectedTheme,
    selectedDateFormat,
    selectedTimeFormat,
    selectedSidebarGameScale,
    selectedSidebarMarquee,
    selectedGamesViewMode,
    selectedHideHiddenAchievements,
    selectedApi,
    steamApiKey,
    steamIntegrationEnabled,
    steamAchievementSource,
    hideSteamGamesWithoutAchievements,
    forceFrontendFetch,
    savedSettings,
  ]);

  const handleSaveChanges = async (overrides: any = {}) => {
    const finalLanguage = overrides.language || selectedLanguage;
    const finalTheme = overrides.theme || selectedTheme;
    const finalDateFormat = overrides.dateFormat || selectedDateFormat;
    const finalTimeFormat = overrides.timeFormat || selectedTimeFormat;
    const finalSidebarGameScale =
      overrides.sidebarGameScale || selectedSidebarGameScale;
    const finalSidebarMarquee =
      overrides.sidebarMarquee !== undefined
        ? overrides.sidebarMarquee
        : selectedSidebarMarquee;
    const finalGamesViewMode = overrides.gamesViewMode || selectedGamesViewMode;
    const finalHideHiddenAchievements =
      overrides.hideHiddenAchievements !== undefined
        ? overrides.hideHiddenAchievements
        : selectedHideHiddenAchievements;
    const finalApi = overrides.selectedApi || selectedApi;
    const finalSteamApiKey =
      overrides.steamApiKey !== undefined ? overrides.steamApiKey : steamApiKey;
    const finalSteamIntegrationEnabled =
      overrides.steamIntegrationEnabled !== undefined
        ? overrides.steamIntegrationEnabled
        : steamIntegrationEnabled;
    const finalSteamAchievementSource =
      overrides.steamAchievementSource || steamAchievementSource;
    const finalHideSteamGamesWithoutAchievements =
      overrides.hideSteamGamesWithoutAchievements !== undefined
        ? overrides.hideSteamGamesWithoutAchievements
        : hideSteamGamesWithoutAchievements;
    const finalForceFrontendFetch =
      overrides.forceFrontendFetch !== undefined
        ? overrides.forceFrontendFetch
        : forceFrontendFetch;

    if (language !== finalLanguage) setLanguage(finalLanguage);
    if (theme !== finalTheme) setTheme(finalTheme);
    if (dateFormat !== finalDateFormat) setDateFormat(finalDateFormat);
    if (timeFormat !== finalTimeFormat) setTimeFormat(finalTimeFormat);
    if (sidebarGameScale !== finalSidebarGameScale) {
      setSidebarGameScale(finalSidebarGameScale);
    }
    if (sidebarMarquee !== finalSidebarMarquee) {
      setSidebarMarquee(finalSidebarMarquee);
    }
    if (hideHiddenAchievements !== finalHideHiddenAchievements) {
      setHideHiddenAchievements(finalHideHiddenAchievements);
    }
    if (gamesViewMode !== finalGamesViewMode) setGamesViewMode(finalGamesViewMode);

    const currentSettings = {
      language: finalLanguage,
      theme: finalTheme,
      dateFormat: finalDateFormat,
      timeFormat: finalTimeFormat,
      sidebarGameScale: finalSidebarGameScale,
      sidebarMarquee: finalSidebarMarquee,
      hideHiddenAchievements: finalHideHiddenAchievements,
      sidebarWidth,
      gamesViewMode: finalGamesViewMode,
      selectedApi: finalApi,
      steamApiKey: finalSteamApiKey,
      steamIntegrationEnabled: finalSteamIntegrationEnabled,
      steamAchievementSource: finalSteamAchievementSource,
      hideSteamGamesWithoutAchievements: finalHideSteamGamesWithoutAchievements,
      forceFrontendFetch: finalForceFrontendFetch,
    };

    try {
      if ((window as any).electronAPI) {
        await (window as any).electronAPI.saveSettings(currentSettings);
      }
      setSavedSettings({
        language: finalLanguage,
        theme: finalTheme,
        dateFormat: finalDateFormat,
        timeFormat: finalTimeFormat,
        sidebarGameScale: finalSidebarGameScale,
        sidebarMarquee: finalSidebarMarquee,
        hideHiddenAchievements: finalHideHiddenAchievements,
        gamesViewMode: finalGamesViewMode,
        selectedApi: finalApi,
        steamApiKey: finalSteamApiKey,
        steamIntegrationEnabled: finalSteamIntegrationEnabled,
        steamAchievementSource: finalSteamAchievementSource,
        hideSteamGamesWithoutAchievements: finalHideSteamGamesWithoutAchievements,
        forceFrontendFetch: finalForceFrontendFetch,
      });
      window.dispatchEvent(new Event("settings-saved"));
    } catch (error) {
      console.error("Error saving settings:", error);
    }
  };

  useEffect(() => {
    if (!didLoadSettingsRef.current || !isDirty) return;

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = setTimeout(() => {
      autosaveTimerRef.current = null;
      handleSaveChanges();
    }, 150);

    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
    };
  }, [
    isDirty,
    selectedLanguage,
    selectedTheme,
    selectedDateFormat,
    selectedTimeFormat,
    selectedSidebarGameScale,
    selectedSidebarMarquee,
    selectedGamesViewMode,
    selectedHideHiddenAchievements,
    selectedApi,
    steamApiKey,
    steamIntegrationEnabled,
    steamAchievementSource,
    hideSteamGamesWithoutAchievements,
    forceFrontendFetch,
  ]);

  const handleBack = async () => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    if (isDirty && didLoadSettingsRef.current) {
      await handleSaveChanges();
    }
    onClose();
  };

  const [debugClickCount, setDebugClickCount] = useState(0);
  const [showDebugTab, setShowDebugTab] = useState(
    process.env.NODE_ENV === "development",
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        void handleBack();
        return;
      }
      if (e.key.toLowerCase() === "g") {
        setDebugClickCount((prev) => prev + 1);
      } else {
        setDebugClickCount(0);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDirty]);

  useEffect(() => {
    if (debugClickCount >= 3) {
      setShowDebugTab(true);
      setDebugClickCount(0);
    }
  }, [debugClickCount]);

  const tabs = useMemo(() => {
    const list: { id: SubTabId; icon: React.ReactNode; label: string }[] = [
      {
        id: "appearance",
        icon: <PaletteIcon />,
        label: t("settings.appearance.tab"),
      },
      {
        id: "language",
        icon: <LanguageIcon />,
        label: t("settings.language.tab"),
      },
      {
        id: "monitored",
        icon: <FolderIcon />,
        label: t("settings.monitored.tab"),
      },
      { id: "api", icon: <SteamIcon />, label: t("settings.api.tab") },
      {
        id: "connections",
        icon: <GameIcon />,
        label: t("settings.connections.tab"),
      },
      { id: "backup", icon: <ExportIcon />, label: t("settings.backup.tab") },
      { id: "updates", icon: <UpdateIcon />, label: t("settings.updates.tab") },
      { id: "about", icon: <InfoIcon />, label: t("settings.about.tab") },
    ];
    if (showDebugTab) {
      list.push({ id: "debug", icon: <BugIcon />, label: "Debug" });
    }
    return list;
  }, [t, showDebugTab]);

  const filteredTabs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tabs;
    return tabs.filter((tab) => tab.label.toLowerCase().includes(q));
  }, [tabs, searchQuery]);

  const renderContent = () => {
    switch (activeSubTab) {
      case "language":
        return (
          <LocaleSettings
            selectedLanguage={selectedLanguage}
            setSelectedLanguage={setSelectedLanguage}
            selectedDateFormat={selectedDateFormat}
            setSelectedDateFormat={setSelectedDateFormat}
            selectedTimeFormat={selectedTimeFormat}
            setSelectedTimeFormat={setSelectedTimeFormat}
            onSave={handleSaveChanges}
          />
        );
      case "appearance":
        return (
          <AppearanceSettings
            selectedTheme={selectedTheme}
            setSelectedTheme={setSelectedTheme}
            selectedGameScale={selectedSidebarGameScale}
            setSelectedGameScale={setSelectedSidebarGameScale}
            selectedMarquee={selectedSidebarMarquee}
            setSelectedMarquee={setSelectedSidebarMarquee}
            selectedHideHiddenAchievements={selectedHideHiddenAchievements}
            setSelectedHideHiddenAchievements={setSelectedHideHiddenAchievements}
            selectedGamesViewMode={selectedGamesViewMode}
            setSelectedGamesViewMode={setSelectedGamesViewMode}
            selectedApi={selectedApi}
          />
        );
      case "api":
        return (
          <ApiSettings
            selectedApi={selectedApi}
            setSelectedApi={setSelectedApi}
            steamApiKey={steamApiKey}
            setSteamApiKey={setSteamApiKey}
            steamIntegrationEnabled={steamIntegrationEnabled}
            setSteamIntegrationEnabled={setSteamIntegrationEnabled}
            hideSteamGamesWithoutAchievements={hideSteamGamesWithoutAchievements}
            setHideSteamGamesWithoutAchievements={setHideSteamGamesWithoutAchievements}
            onNotifyToast={onNotifyToast}
          />
        );
      case "connections":
        return (
          <ConnectionsSettings
            steamIntegrationEnabled={steamIntegrationEnabled}
            setSteamIntegrationEnabled={setSteamIntegrationEnabled}
            steamAchievementSource={steamAchievementSource}
            setSteamAchievementSource={(source) => {
              setSteamAchievementSource(source);
              handleSaveChanges({ steamAchievementSource: source });
            }}
            hideSteamGamesWithoutAchievements={hideSteamGamesWithoutAchievements}
            setHideSteamGamesWithoutAchievements={setHideSteamGamesWithoutAchievements}
          />
        );
      case "monitored":
        return (
          <MonitoredSettings
            selectedApi={selectedApi}
            steamIntegrationEnabled={steamIntegrationEnabled}
            setSteamIntegrationEnabled={setSteamIntegrationEnabled}
          />
        );
      case "backup":
        return <BackupSettings />;
      case "updates":
        return <UpdateSettings />;
      case "about":
        return <AboutSettings />;
      case "debug":
        return showDebugTab ? (
          <DebugSettings
            forceFrontendFetch={forceFrontendFetch}
            setForceFrontendFetch={setForceFrontendFetch}
          />
        ) : null;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-chrome">
      <aside
        style={{ width: `${sidebarWidth}px` }}
        className="flex h-full shrink-0 flex-col bg-chrome select-none"
      >
        <header className="flex h-11 shrink-0 items-center gap-1 px-2">
          <button
            type="button"
            onClick={() => void handleBack()}
            className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded px-2 text-sm font-medium text-muted-foreground-1 transition-colors duration-100 outline-none select-none hover:bg-secondary hover:text-foreground cursor-pointer [&_svg]:size-4 [&_svg]:shrink-0"
          >
            <ArrowLeft className="size-4" />
            <span className="truncate">{t("sidebar.settings")}</span>
          </button>
        </header>

        <div className="shrink-0 px-2 pb-1">
          <span className="relative inline-flex w-full">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground-2 [&_svg]:size-3.5"
            >
              <SearchIcon />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`${t("sidebar.search")}...`}
              aria-label={t("sidebar.search")}
              className="w-full min-w-0 rounded text-sm font-normal text-foreground placeholder:text-muted-foreground-2 outline-none bg-panel border-[0.5px] border-border-1 hover:border-border-2 focus-visible:border-ring h-7 px-2 pl-7 transition-colors duration-100"
            />
          </span>
        </div>

        <nav
          aria-label={t("sidebar.settings")}
          className="flex-1 overflow-y-auto px-2 py-2 flex flex-col gap-px custom-scrollbar"
        >
          {filteredTabs.map((tab) => {
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`flex h-7 shrink-0 cursor-pointer items-center gap-2 rounded px-2 text-sm font-medium outline-none select-none transition-colors duration-100 [&_svg]:size-4 [&_svg]:shrink-0 ${
                  isActive
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground-1 hover:bg-secondary hover:text-foreground"
                }`}
              >
                {tab.icon}
                <span className="min-w-0 truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      <main
        className="flex-1 min-w-0 bg-panel rounded-(--radius-panel) border-[0.5px] border-border mr-2 mb-2 mt-0 overflow-y-auto [scrollbar-gutter:stable] custom-scrollbar"
      >
        {renderContent()}
      </main>
    </div>
  );
};

export default SettingsView;
