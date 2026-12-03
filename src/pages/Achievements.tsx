import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import {
  SteamSearchResult,
  Achievement,
  AchievementStatus,
  Timestamp,
} from "../types";
import {
  TrophyIcon,
  CheckIcon,
  ExportIcon,
  LockIcon,
} from "../components/Icons";
import TimestampSelector from "../components/TimestampSelector";
import GlobalTimestampManager, {
  UnlockMode,
} from "../components/GlobalTimestampManager";
import { useTheme } from "../contexts/ThemeContext";
import { useI18n } from "../contexts/I18nContext";
import { useMonitoredAchievements } from "../contexts/MonitoredAchievementsContext";
import UnlockModal from "../components/UnlockModal";
import {
  getAchievementsForGameSource,
  getSteamAchievementSource,
  getXboxGameAchievements,
} from "../tauri-api";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Loader2, Search as SearchIconLucide } from "lucide-react";
import {
  dateToTimestamp,
  emptyTimestamp,
  timestampToMillis,
  unixSecondsToTimestamp,
} from "../formatters";
import {
  TitleBarFilterMenu,
  FilterSection,
  FilterCheckboxItem,
  FilterSortItem,
} from "@/components/TitleBarFilterMenu";

const achievementsSessionCache: Record<string, Achievement[]> = {};

const AchievementCardInner: React.FC<{
  achievement: Achievement;
  status: AchievementStatus;
  onToggle: () => void;
  onTimestampChange: (field: keyof Timestamp, value: string) => void;
  onTimestampClear: () => void;
  showUnlockRateBar?: boolean;
  selectionIndex?: number;
  isAlreadyUnlocked?: boolean;
  readOnly?: boolean;
}> = ({
  achievement,
  status,
  onToggle,
  onTimestampChange,
  onTimestampClear,
  showUnlockRateBar = false,
  selectionIndex,
  isAlreadyUnlocked = false,
  readOnly,
}) => {
  const isCompleted = readOnly || status.completed;
  const { dateFormat, timeFormat, hideHiddenAchievements } = useTheme();
  const { t } = useI18n();
  const displayIcon = isCompleted ? achievement.icon : (achievement.iconLocked || achievement.icon);
  const percent = achievement.percent;

  const handleSetCurrentTimestamp = () => {
    if (!isCompleted) return;
    const timestamp = dateToTimestamp(new Date(), timeFormat);
    Object.entries(timestamp).forEach(([field, value]) => {
      onTimestampChange(field as keyof Timestamp, value);
    });
  };

  const isHidden = !readOnly && hideHiddenAchievements && achievement.hidden && !isCompleted;
  const isRare = percent != null && percent < 10;
  const rarityLabel = percent == null ? null : percent < 10 ? "Rare" : percent < 30 ? "Uncommon" : "Common";

  if (readOnly) {
    return (
      <div className="relative flex items-start gap-3 rounded-(--radius-card) bg-card p-3.5 transition-colors">
        <div className="size-11 shrink-0 overflow-hidden rounded-lg bg-secondary/50">
          <img
            src={displayIcon}
            alt={achievement.displayName}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-sm font-medium text-foreground">{achievement.displayName}</h3>
            {percent != null && percent > 0 && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                        isRare
                          ? "bg-amber-500/12 text-amber-400"
                          : "bg-secondary text-muted-foreground-1"
                      }`}
                    />
                  }
                >
                  {percent.toFixed(1)}%
                </TooltipTrigger>
                <TooltipContent side="left">{rarityLabel} · {percent.toFixed(1)}% global</TooltipContent>
              </Tooltip>
            )}
          </div>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground-2">
            {achievement.description || t("achievementsPage.noDescription")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle();
        }
      }}
      className={`group relative flex h-[140px] [content-visibility:auto] [contain-intrinsic-size:140px] flex-col justify-between gap-2.5 rounded-(--radius-card) p-3.5 transition-colors duration-150 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
        isCompleted
          ? "bg-primary/[0.08] hover:bg-primary/[0.12]"
          : "bg-card hover:bg-secondary/50"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-secondary/50 transition-all duration-200">
          <img
            src={displayIcon}
            alt={achievement.displayName}
            className={`h-full w-full object-cover transition-all duration-200 ${
              !isCompleted ? "opacity-50 grayscale group-hover:opacity-75" : ""
            }`}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3
              className={`truncate text-sm font-medium leading-snug transition-[filter,color] duration-200 ${
                isCompleted ? "text-foreground" : "text-foreground/85"
              } ${isHidden ? "blur-[3px] group-hover:blur-0" : ""}`}
            >
              {achievement.displayName}
            </h3>

            <div className="flex shrink-0 items-center gap-1.5">
              {selectionIndex != null && selectionIndex > 0 && (
                <span className="inline-flex h-5 items-center rounded-md bg-primary/15 px-1.5 text-[11px] font-medium tabular-nums text-primary">
                  #{selectionIndex}
                </span>
              )}
              {isAlreadyUnlocked && (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <span className="inline-flex size-5 items-center justify-center rounded-md bg-secondary/90 text-muted-foreground-1">
                        <TrophyIcon className="size-3" />
                      </span>
                    }
                  />
                  <TooltipContent side="bottom">{t("achievementsPage.filterUnlocked")}</TooltipContent>
                </Tooltip>
              )}
              <div
                className={`inline-flex h-5 items-center overflow-hidden rounded-md transition-colors duration-150 ${
                  isCompleted ? "bg-secondary/90" : "bg-secondary/50"
                }`}
              >
                {percent != null && percent > 0 && (
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <span
                          className={`inline-flex h-full items-center px-1.5 text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                            !isCompleted
                              ? "text-muted-foreground-2/60"
                              : isRare
                                ? "bg-amber-500/15 text-amber-400"
                                : "text-muted-foreground-1"
                          }`}
                        />
                      }
                    >
                      {showUnlockRateBar ? `${percent.toFixed(0)}%` : `${percent.toFixed(1)}%`}
                    </TooltipTrigger>
                    <TooltipContent side="bottom">{rarityLabel} · {percent.toFixed(1)}% global</TooltipContent>
                  </Tooltip>
                )}
                <span
                  className={`inline-flex size-5 items-center justify-center transition-colors duration-150 ${
                    isCompleted
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary/70 text-transparent group-hover:text-muted-foreground-2/60"
                  }`}
                >
                  <CheckIcon className="size-3" />
                </span>
              </div>
            </div>
          </div>

          <p
            className={`mt-1 line-clamp-2 text-xs leading-relaxed transition-[filter,color] duration-200 ${
              isCompleted ? "text-muted-foreground-1" : "text-muted-foreground-2"
            } ${isHidden ? "blur-[3px] group-hover:blur-0" : ""}`}
          >
            {achievement.description || t("achievementsPage.noDescription")}
          </p>
        </div>
      </div>

      <div
        className="pt-1"
        onClick={(e) => e.stopPropagation()}
      >
        {isCompleted ? (
          <TimestampSelector
            timestamp={status.timestamp}
            onChange={onTimestampChange}
            onClear={onTimestampClear}
            onSetCurrent={handleSetCurrentTimestamp}
            disabled={false}
            dateFormat={dateFormat}
            timeFormat={timeFormat}
          />
        ) : (
          <div
            onClick={onToggle}
            className="flex h-7 items-center justify-between px-1 text-xs text-muted-foreground-2 cursor-pointer"
          >
            <span className="flex items-center gap-1.5 opacity-70 group-hover:opacity-100 transition-opacity">
              <LockIcon className="size-3" />
              <span>{t("achievementsPage.markAsCompleted")}</span>
            </span>
            {isHidden && (
              <span className="inline-flex h-5 items-center gap-1 rounded-md bg-secondary/60 px-1.5 text-[10px] font-medium text-muted-foreground-2 transition-opacity duration-200 group-hover:opacity-0">
                <span>{t("achievementsPage.hiddenBadge")}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const AchievementCard = React.memo(AchievementCardInner);

interface AchievementsContentProps {
  game: SteamSearchResult | null;
  searchQuery: string;
  preferredSourcePath?: string | null;
  achievementStatus: Record<number, Record<string, AchievementStatus>>;
  onAchievementToggle: (
    gameId: number,
    achievementName: string,
    sourcePath?: string | null,
  ) => void;
  onTimestampChange: (
    gameId: number,
    achievementName: string,
    field: keyof Timestamp,
    value: string,
    sourcePath?: string | null,
  ) => void;
  onTimestampClear: (
    gameId: number,
    achievementName: string,
    sourcePath?: string | null,
  ) => void;
  onGlobalUnlock: (
    mode: UnlockMode,
    customTimestamp: Timestamp | null,
    path: string,
    allAchievements?: Achievement[],
    selectionOrder?: string[],
  ) => void;
  onExportStart: () => void;
  onAchievementStatusUpdate: (
    gameId: number,
    achievementName: string,
    status: AchievementStatus,
    sourcePath?: string | null,
  ) => void;
  onAchievementStatusBatchUpdate?: (
    gameId: number,
    updates: Record<string, AchievementStatus>,
    sourcePath?: string | null,
  ) => void;
}

const AchievementsContent: React.FC<AchievementsContentProps> = ({
  game,
  searchQuery,
  preferredSourcePath,
  achievementStatus,
  onAchievementToggle,
  onTimestampChange,
  onTimestampClear,
  onGlobalUnlock,
  onExportStart,
  onAchievementStatusUpdate,
  onAchievementStatusBatchUpdate,
}) => {
  const { t } = useI18n();
  const { games: monitoredGames } = useMonitoredAchievements();
  const [sortType, setSortType] = useState<
    "alphabetical" | "percent" | "unlockTime"
  >("alphabetical");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [statusFilter, setStatusFilter] = useState<"all" | "unlocked" | "locked">("all");
  const [unlockInSelectionOrder, setUnlockInSelectionOrder] = useState<boolean>(() => {
    try {
      return localStorage.getItem("unlock_in_selection_order") === "true";
    } catch {
      return false;
    }
  });
  const [selectionOrder, setSelectionOrder] = useState<string[]>([]);
  const [unlockMode, setUnlockMode] = useState<UnlockMode>("current");
  const [customTimestamp, setCustomTimestamp] = useState<Timestamp>({
    day: "",
    month: "",
    year: "",
    hour: "",
    minute: "",
  });
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [gameAchievements, setGameAchievements] = useState<Achievement[]>([]);
  const [loadingAchievements, setLoadingAchievements] = useState(false);
  const [settingsRevision, setSettingsRevision] = useState(0);
  const { timeFormat } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const sourceStatusInitializedRef = useRef<Set<string>>(new Set());
  const monitoredGamesRef = useRef(monitoredGames);
  monitoredGamesRef.current = monitoredGames;
  const achievementStatusRef = useRef(achievementStatus);
  achievementStatusRef.current = achievementStatus;

  const applyBatchStatusUpdate = (updates: Record<string, AchievementStatus>) => {
    if (!game) return;
    const entries = Object.entries(updates);
    if (entries.length === 0) return;
    if (onAchievementStatusBatchUpdate) {
      onAchievementStatusBatchUpdate(game.id, updates, preferredSourcePath);
    } else {
      entries.forEach(([name, st]) => {
        onAchievementStatusUpdate(game.id, name, st, preferredSourcePath);
      });
    }
  };

  const hasSelected = game
    ? Object.values(achievementStatus[game.id] || {}).some(
        (status: AchievementStatus) => status.completed,
      )
    : false;

  useEffect(() => {
    setSelectionOrder([]);
  }, [game?.id, preferredSourcePath]);

  const toggleUnlockInSelectionOrder = () => {
    setUnlockInSelectionOrder((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("unlock_in_selection_order", String(next));
      } catch { /* ignore */ }
      if (!next) {
        setSelectionOrder([]);
      } else if (game) {
        const selected = Object.entries(achievementStatusRef.current[game.id] || {})
          .filter(([, st]) => st.completed)
          .map(([name]) => name);
        setSelectionOrder(selected);
      }
      return next;
    });
  };

  const handleToggleWithOrder = (internalName: string, currentlyCompleted: boolean) => {
    if (!game) return;
    if (unlockInSelectionOrder) {
      setSelectionOrder((prev) => {
        if (currentlyCompleted) {
          return prev.filter((name) => name !== internalName);
        }
        return prev.includes(internalName) ? prev : [...prev, internalName];
      });
    }
    onAchievementToggle(game.id, internalName, preferredSourcePath);
  };

  const toggleAllAchievements = () => {
    if (!game) return;
    const allNames = gameAchievements.map((ach) => ach.internalName);
    const nextCompleted = !hasSelected;
    setSelectionOrder(
      nextCompleted && unlockInSelectionOrder
        ? filteredAchievements.map((ach) => ach.internalName)
        : [],
    );
    const batchUpdates: Record<string, AchievementStatus> = {};
    for (const name of allNames) {
      batchUpdates[name] = {
        completed: nextCompleted,
        timestamp: emptyTimestamp(),
      };
    }
    applyBatchStatusUpdate(batchUpdates);
  };

  useEffect(() => {
    sourceStatusInitializedRef.current.clear();
  }, [game, preferredSourcePath]);

  useEffect(() => {
    const handleSettingsSaved = () => {
      sourceStatusInitializedRef.current.clear();
      setSettingsRevision((revision) => revision + 1);
    };
    const handleAchievementsSourceUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ gameId?: number | string }>).detail;
      if (detail?.gameId && game?.id && Number(detail.gameId) !== Number(game.id)) {
        return;
      }

      if (detail?.gameId) {
        const prefix = `${detail.gameId}::`;
        for (const key of Object.keys(achievementsSessionCache)) {
          if (key.startsWith(prefix)) delete achievementsSessionCache[key];
        }
      } else {
        for (const key of Object.keys(achievementsSessionCache)) {
          delete achievementsSessionCache[key];
        }
      }
      sourceStatusInitializedRef.current.clear();
      setSettingsRevision((revision) => revision + 1);
    };

    window.addEventListener("settings-saved", handleSettingsSaved);
    window.addEventListener("achievements-source-updated", handleAchievementsSourceUpdated);
    return () =>
      {
        window.removeEventListener("settings-saved", handleSettingsSaved);
        window.removeEventListener("achievements-source-updated", handleAchievementsSourceUpdated);
      };
  }, [game?.id]);

  useEffect(() => {
    let active = true;
    const getSourceCacheKey = (gameId: number, sourcePath?: string | null) =>
      `${gameId}::${sourcePath || "auto"}`;

    const fetchAchievements = async () => {
      if (!game) {
        setGameAchievements([]);
        setLoadingAchievements(false);
        return;
      }

      const isSteamSourceSelected =
        !!preferredSourcePath && preferredSourcePath.startsWith("steam://");
      const isRetroAchievementsSourceSelected =
        !!preferredSourcePath && preferredSourcePath.startsWith("retroachievements://");
      const isXboxSourceSelected =
        !!preferredSourcePath && preferredSourcePath.startsWith("xbox://");
      setLoadingAchievements(true);
      try {
        const steamAchievementSource = isSteamSourceSelected
          ? await getSteamAchievementSource()
          : null;
        if (!active) return;
        const sourceCacheKey = getSourceCacheKey(
          game.id,
          isSteamSourceSelected
            ? `${preferredSourcePath}:${steamAchievementSource}`
            : preferredSourcePath,
        );
        const cachedAchievements = achievementsSessionCache[sourceCacheKey];
        setGameAchievements(cachedAchievements ?? []);
        if (cachedAchievements) setLoadingAchievements(false);

        const result = isXboxSourceSelected
          ? {
              achievements: await getXboxGameAchievements(
                game.id.toString(),
                !!game.isXbox360,
              ),
            }
          : await getAchievementsForGameSource(
              game.id,
              isSteamSourceSelected,
              isRetroAchievementsSourceSelected,
            );
        if (!active) return;
        let achievements: Achievement[] = [];
        if (isXboxSourceSelected) {
          achievements = result.achievements.map((ach: any) => ({
            internalName: ach.id,
            displayName: ach.name || ach.id,
            description: ach.achieved
              ? ach.description || ""
              : ach.lockedDescription || ach.description || "",
            icon: ach.icon || "",
            iconLocked: ach.icon || "",
            percent: ach.rarityPercentage || undefined,
            hidden: !!ach.isSecret,
            unlocked: !!ach.achieved,
            unlockTime: Number(ach.unlockTime ?? 0),
          }));
        } else if (isRetroAchievementsSourceSelected) {
          achievements = result.achievements.map((ach: any) => ({
            internalName: ach.id,
            displayName: ach.title || ach.id,
            description: ach.description || "",
            icon: ach.icon || "",
            iconLocked: ach.iconLocked || ach.icon || "",
            percent: ach.trueRatio ? Math.min(100, ach.trueRatio / 100) : undefined,
            hidden: false,
            unlocked: !!ach.unlocked,
            unlockTime: Number(ach.unlockTime ?? 0),
          }));
        } else if (
          result.achievements.length > 0 &&
          result.achievements[0].apiname !== undefined
        ) {
          achievements = result.achievements.map((ach: any) => ({
            internalName: ach.apiname,
            displayName:
              ach.displayName || ach.display_name || ach.name || ach.apiname,
            description: ach.description || "",
            icon: ach.icon || "",
            iconLocked: ach.iconLocked || ach.icongray || ach.icon_gray || ach.icon || "",
            percent: ach.percent ?? ach.globalUnlockPercentage,
            hidden: ach.hidden,
            unlocked: !!(ach.unlocked ?? (ach.achieved === true || ach.achieved === 1)),
          }));
        } else {
          achievements = result.achievements.map((ach: any) => ({
            internalName: ach.name,
            displayName:
              ach.displayName || ach.display_name || ach.name || ach.apiname,
            description: ach.description || "",
            icon: ach.icon || "",
            iconLocked: ach.iconLocked || ach.icongray || ach.icon_gray || ach.icon || "",
            percent: ach.percent ?? ach.globalUnlockPercentage,
            hidden: ach.hidden,
            unlocked: !!(ach.unlocked ?? (ach.achieved === true || ach.achieved === 1)),
          }));
        }
        setGameAchievements(achievements);
        achievementsSessionCache[sourceCacheKey] = achievements;

        const shouldUseSteamStatus =
          isSteamSourceSelected ||
          isRetroAchievementsSourceSelected ||
          isXboxSourceSelected;
        const normalizePath = (p: string) =>
          p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
        const normalizedPreferredPath = preferredSourcePath
          ? normalizePath(preferredSourcePath)
          : null;

        const monitoredGame = isSteamSourceSelected
          ? null
          : monitoredGamesRef.current.find((g) => {
              if (g.gameId !== game.id.toString()) return false;
              return !normalizedPreferredPath || normalizePath(g.directory) === normalizedPreferredPath;
            });

        const currentGameStatuses = achievementStatusRef.current[game.id] || {};
        const batchUpdates: Record<string, AchievementStatus> = {};

        if (
          !sourceStatusInitializedRef.current.has(sourceCacheKey) &&
          shouldUseSteamStatus
        ) {
          for (const ach of result.achievements as any[]) {
            const isUnlocked = ach.achieved === true || ach.achieved === 1 || ach.unlocked === true;
            const internalName = ach.apiname || ach.name || ach.id;

            if (isUnlocked && internalName) {
              const currentStatus = currentGameStatuses[internalName];
              const isLocallySet =
                currentStatus &&
                (currentStatus.completed !== false ||
                  currentStatus.timestamp.day !== "");

              const unlockTime = Number(
                ach.unlockTime ?? ach.unlocktime ?? 0,
              );
              const needsTimestampHydration =
                currentStatus?.completed === true &&
                currentStatus.timestamp.day === "" &&
                unlockTime > 0;

              if (!isLocallySet || needsTimestampHydration) {
                batchUpdates[internalName] = {
                  completed: true,
                  timestamp: unixSecondsToTimestamp(unlockTime, timeFormat),
                };
              }
            }
          }
        }

        if (
          !sourceStatusInitializedRef.current.has(sourceCacheKey) &&
          monitoredGame
        ) {
          const normalizeAchievementKey = (value: string) =>
            value
              .toLowerCase()
              .replace(/^achievement_/, "")
              .replace(/[^a-z0-9]/g, "");

          // Index achievements in O(N) instead of scanning with .find() per monitored achievement.
          const byLowerInternal = new Map<string, Achievement>();
          const byNormalizedKey = new Map<string, Achievement>();
          for (const ach of achievements) {
            const lower = ach.internalName.toLowerCase();
            if (!byLowerInternal.has(lower)) byLowerInternal.set(lower, ach);
            const normInternal = normalizeAchievementKey(ach.internalName || "");
            if (normInternal && !byNormalizedKey.has(normInternal)) byNormalizedKey.set(normInternal, ach);
            const normDisplay = normalizeAchievementKey(ach.displayName || "");
            if (normDisplay && !byNormalizedKey.has(normDisplay)) byNormalizedKey.set(normDisplay, ach);
          }

          for (const monitoredAch of monitoredGame.achievements) {
            if (!monitoredAch.achieved) continue;
            const rawName = monitoredAch.name || "";
            const matchingAch =
              byLowerInternal.get(rawName.toLowerCase()) ||
              byLowerInternal.get(`achievement_${rawName.toLowerCase()}`) ||
              byNormalizedKey.get(normalizeAchievementKey(rawName));

            if (matchingAch) {
              if (!matchingAch.unlocked) {
                matchingAch.unlocked = true;
                setGameAchievements([...achievements]);
              }
              const currentStatus = currentGameStatuses[matchingAch.internalName];
              const hasBeenModified =
                currentStatus &&
                (currentStatus.completed !== false ||
                  currentStatus.timestamp.day !== "" ||
                  currentStatus.timestamp.month !== "" ||
                  currentStatus.timestamp.year !== "" ||
                  currentStatus.timestamp.hour !== "" ||
                  currentStatus.timestamp.minute !== "");

              if (!hasBeenModified && !batchUpdates[matchingAch.internalName]) {
                batchUpdates[matchingAch.internalName] = {
                  completed: true,
                  timestamp: unixSecondsToTimestamp(monitoredAch.unlockTime, timeFormat),
                };
              }
            }
          }
        }

        applyBatchStatusUpdate(batchUpdates);

        if (!shouldUseSteamStatus || result.achievements.length > 0) {
          sourceStatusInitializedRef.current.add(sourceCacheKey);
        }
      } catch (error) {
        if (!active) return;
        console.error("Error fetching achievements:", error);
        setGameAchievements([]);
      } finally {
        if (active) setLoadingAchievements(false);
      }
    };

    fetchAchievements();
    return () => { active = false; };
  }, [game?.id, timeFormat, preferredSourcePath, settingsRevision]);

  const achievements = gameAchievements;

  const alreadyUnlockedSet = useMemo(() => {
    const unlocked = new Set<string>();
    for (const ach of achievements) {
      if (ach.unlocked) unlocked.add(ach.internalName);
    }
    if (!game || preferredSourcePath?.startsWith("steam://")) {
      return unlocked;
    }

    const normalizePath = (p: string) =>
      p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
    const normalizedPreferred = preferredSourcePath ? normalizePath(preferredSourcePath) : null;
    const monitoredGame = monitoredGames.find((g) => {
      if (g.gameId !== game.id.toString()) return false;
      return !normalizedPreferred || normalizePath(g.directory) === normalizedPreferred;
    });
    if (!monitoredGame || !Array.isArray(monitoredGame.achievements)) {
      return unlocked;
    }

    const normalizeKey = (value: string) =>
      value.toLowerCase().replace(/^achievement_/, "").replace(/[^a-z0-9]/g, "");
    const byLowerInternal = new Map<string, Achievement>();
    const byNormalizedKey = new Map<string, Achievement>();
    for (const ach of achievements) {
      const lower = ach.internalName.toLowerCase();
      if (!byLowerInternal.has(lower)) byLowerInternal.set(lower, ach);
      const normInternal = normalizeKey(ach.internalName || "");
      if (normInternal && !byNormalizedKey.has(normInternal)) byNormalizedKey.set(normInternal, ach);
      const normDisplay = normalizeKey(ach.displayName || "");
      if (normDisplay && !byNormalizedKey.has(normDisplay)) byNormalizedKey.set(normDisplay, ach);
    }

    for (const monitoredAch of monitoredGame.achievements) {
      if (!monitoredAch.achieved) continue;
      const rawName = monitoredAch.name || "";
      const matched =
        byLowerInternal.get(rawName.toLowerCase()) ||
        byLowerInternal.get(`achievement_${rawName.toLowerCase()}`) ||
        byNormalizedKey.get(normalizeKey(rawName));
      if (matched) unlocked.add(matched.internalName);
    }
    return unlocked;
  }, [achievements, monitoredGames, game?.id, preferredSourcePath]);

  const getTimestampValue = useCallback(timestampToMillis, []);

  const normalizeString = (str: string) => {
    return str
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  };

  const { unlockedCount, lockedCount } = useMemo(() => {
    if (!game) return { unlockedCount: 0, lockedCount: 0 };
    let unlocked = 0;
    for (const ach of achievements) {
      const st = achievementStatus[game.id]?.[ach.internalName];
      const isUnlocked = st ? st.completed : !!ach.unlocked;
      if (isUnlocked) unlocked += 1;
    }
    return { unlockedCount: unlocked, lockedCount: achievements.length - unlocked };
  }, [achievements, achievementStatus, game]);

  const progressPercent = achievements.length > 0
    ? Math.round((unlockedCount / achievements.length) * 100)
    : 0;

  const filteredAchievements = useMemo(() => {
    let result = [...achievements];

    if (statusFilter !== "all" && game) {
      result = result.filter((ach) => {
        const st = achievementStatus[game.id]?.[ach.internalName];
        const isUnlocked = st ? st.completed : !!ach.unlocked;
        return statusFilter === "unlocked" ? isUnlocked : !isUnlocked;
      });
    }

    if (searchQuery.trim()) {
      const normalizedQuery = normalizeString(searchQuery);
      result = result.filter(
        (ach) =>
          normalizeString(ach.displayName).includes(normalizedQuery) ||
          normalizeString(ach.description).includes(normalizedQuery),
      );
    }

    result.sort((a, b) => {
      if (sortType === "alphabetical") {
        const valA = a.displayName.toLowerCase();
        const valB = b.displayName.toLowerCase();
        return sortDirection === "asc"
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      } else if (sortType === "percent") {
        const pctA = a.percent;
        const pctB = b.percent;
        if (pctA == null && pctB == null) {
          return a.displayName.localeCompare(b.displayName);
        }
        if (pctA == null) return 1;
        if (pctB == null) return -1;
        if (pctA === pctB) {
          return a.displayName.localeCompare(b.displayName);
        }
        return sortDirection === "asc" ? pctA - pctB : pctB - pctA;
      } else {
        const statusA = achievementStatus[game.id]?.[a.internalName];
        const statusB = achievementStatus[game.id]?.[b.internalName];

        const timeA = statusA?.completed
          ? getTimestampValue(statusA.timestamp)
          : 0;
        const timeB = statusB?.completed
          ? getTimestampValue(statusB.timestamp)
          : 0;

        if (timeA === 0 && timeB === 0) {
          return a.displayName.localeCompare(b.displayName);
        }

        if (sortDirection === "desc") {
          return timeB - timeA;
        } else {
          if (timeA === 0) return 1;
          if (timeB === 0) return -1;
          return timeA - timeB;
        }
      }
    });

    return result;
  }, [
    achievements,
    searchQuery,
    statusFilter,
    sortType,
    sortDirection,
    achievementStatus,
    game?.id,
    getTimestampValue,
  ]);

  const handleUnlockConfirm = (path: string) => {
    onGlobalUnlock(
      unlockMode,
      customTimestamp,
      path,
      gameAchievements,
      unlockInSelectionOrder ? selectionOrder : undefined,
    );
    setIsUnlockModalOpen(false);
  };

  if (!game) {
    return <></>;
  }

  const defaultStatus: AchievementStatus = {
    completed: false,
    timestamp: emptyTimestamp(),
  };
  const isRetroAchievementsSource = !!preferredSourcePath?.startsWith("retroachievements://");
  const isXboxSource = !!preferredSourcePath?.startsWith("xbox://");

  return (
    <>
      <UnlockModal
        isOpen={isUnlockModalOpen}
        onClose={() => setIsUnlockModalOpen(false)}
        onConfirm={handleUnlockConfirm}
        game={game}
        newAchievementCount={
          Object.values(achievementStatus[game.id] || {}).filter(
            (status: AchievementStatus) => status.completed,
          ).length
        }
        unlockMode={unlockMode}
      />
      <div className="flex flex-col h-full gap-4">
        <TitleBarFilterMenu title={t("searchPage.searchFilters")}>
          <FilterSection label={t("filters.actions")} defaultOpen>
            <button
              type="button"
              onClick={toggleAllAchievements}
              className="w-full flex items-center gap-2.5 px-2 py-1 rounded-md text-sm text-foreground hover:bg-accent transition-colors"
            >
              {hasSelected ? <LockIcon className="size-3.5 shrink-0" /> : <CheckIcon className="size-3.5 shrink-0" />}
              <span className="truncate">{hasSelected ? t("achievementsPage.unselectAll") : t("achievementsPage.selectAll")}</span>
            </button>
            <FilterCheckboxItem
              label={t("filters.unlockInSelectionOrder")}
              checked={unlockInSelectionOrder}
              onChange={toggleUnlockInSelectionOrder}
            />
          </FilterSection>
          <div className="h-px bg-border mx-1" />
          <FilterSection label={t("filters.sort")} defaultOpen>
            <FilterSortItem
              label={t("filters.sortAlphabetical")}
              active={sortType === "alphabetical"}
              direction={sortDirection}
              onClick={() => {
                if (sortType === "alphabetical") {
                  setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
                } else {
                  setSortType("alphabetical");
                  setSortDirection("asc");
                }
              }}
            />
            <FilterSortItem
              label={t("filters.sortPercent")}
              active={sortType === "percent"}
              direction={sortDirection}
              onClick={() => {
                if (sortType === "percent") {
                  setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
                } else {
                  setSortType("percent");
                  setSortDirection("desc");
                }
              }}
            />
            <FilterSortItem
              label={t("filters.sortUnlockOrder")}
              active={sortType === "unlockTime"}
              direction={sortDirection}
              onClick={() => {
                if (sortType === "unlockTime") {
                  setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
                } else {
                  setSortType("unlockTime");
                  setSortDirection("asc");
                }
              }}
            />
          </FilterSection>
        </TitleBarFilterMenu>

        {!loadingAchievements && achievements.length > 0 && (
          <header className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            <h1 className="sr-only" title={game.name}>{game.name}</h1>
            <div className="inline-flex items-center rounded-lg border-[0.5px] border-border-1 bg-secondary/70 p-0.5">
              {([
                { id: "all", label: t("achievementsPage.filterAll"), count: achievements.length },
                { id: "unlocked", label: t("achievementsPage.filterUnlocked"), count: unlockedCount },
                { id: "locked", label: t("achievementsPage.filterLocked"), count: lockedCount },
              ] as const).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-100 cursor-pointer outline-none select-none ${
                      active
                        ? "bg-card text-foreground border-[0.5px] border-border-1"
                        : "text-muted-foreground-1 hover:text-foreground border-[0.5px] border-transparent"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`tabular-nums text-[11px] ${active ? "text-muted-foreground-1" : "text-muted-foreground-2"}`}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={toggleAllAchievements}
              className="h-8 gap-1.5 text-xs"
            >
              {hasSelected ? <LockIcon className="size-3.5" /> : <CheckIcon className="size-3.5" />}
              <span>{hasSelected ? t("achievementsPage.unselectAll") : t("achievementsPage.selectAll")}</span>
            </Button>
          </header>
        )}

        <div
          className="flex-1 overflow-y-auto custom-scrollbar min-h-0 pr-1"
          ref={containerRef}
        >
          {loadingAchievements ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="size-7 animate-spin text-muted-foreground-1" />
            </div>
          ) : achievements.length === 0 ? (
            <div className="flex items-center justify-center h-full rounded-(--radius-card) border-[0.5px] border-border-1 bg-card/50 text-muted-foreground-2">
              <p className="text-sm">
                {t("achievementsPage.noAchievements")}
              </p>
            </div>
          ) : filteredAchievements.length > 0 ? (
            <div className={`grid gap-3.5 pb-2 ${isRetroAchievementsSource ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5" : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"}`}>
              {filteredAchievements.map((ach) => {
                const status =
                  achievementStatus[game.id]?.[ach.internalName] ??
                  (ach.unlocked
                    ? {
                        completed: true,
                        timestamp: unixSecondsToTimestamp(Number(ach.unlockTime ?? 0), timeFormat),
                      }
                    : defaultStatus);
                const selectionIdx = selectionOrder.indexOf(ach.internalName);
                return (
                  <AchievementCard
                    key={ach.internalName}
                    achievement={ach}
                    status={status}
                    showUnlockRateBar={isRetroAchievementsSource || isXboxSource}
                    selectionIndex={
                      unlockInSelectionOrder && status.completed && selectionIdx >= 0
                        ? selectionIdx + 1
                        : undefined
                    }
                    isAlreadyUnlocked={alreadyUnlockedSet.has(ach.internalName)}
                    readOnly={false}
                    onToggle={() =>
                      handleToggleWithOrder(ach.internalName, status.completed)
                    }
                    onTimestampChange={(field, value) =>
                      onTimestampChange(
                        game.id,
                        ach.internalName,
                        field,
                        value,
                        preferredSourcePath,
                      )
                    }
                    onTimestampClear={() =>
                      onTimestampClear(
                        game.id,
                        ach.internalName,
                        preferredSourcePath,
                      )
                    }
                  />
                );
              })}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center select-none pointer-events-none">
              <SearchIconLucide className="size-14 mb-4 text-foreground opacity-15" />
              <h2 className="text-base font-medium text-foreground opacity-45 leading-none">
                {t("achievementsPage.noResultsForQuery", {
                  query: searchQuery,
                })}
              </h2>
            </div>
          )}
        </div>

        {achievements.length > 0 && (
          <footer className="shrink-0 flex flex-col md:flex-row justify-between items-center gap-3 pt-3 border-t-[0.5px] border-border-1">
            <div className="w-full md:w-auto">
              <GlobalTimestampManager
                mode={unlockMode}
                setMode={setUnlockMode}
                timestamp={customTimestamp}
                setTimestamp={setCustomTimestamp}
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <Button
                variant="outline"
                size="lg"
                onClick={onExportStart}
                className="flex-1 md:flex-none px-4"
              >
                <ExportIcon className="size-4 text-muted-foreground-1" />
                <span>{t("globalTimestampManager.export")}</span>
              </Button>
              <Button
                size="lg"
                onClick={() => setIsUnlockModalOpen(true)}
                className="flex-1 md:flex-none px-5"
              >
                <LockIcon className="size-4" />
                <span>{t("globalTimestampManager.unlock")}</span>
                {unlockedCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-[11px] tabular-nums leading-none">
                    {unlockedCount}
                  </span>
                )}
              </Button>
            </div>
          </footer>
        )}
      </div>
    </>
  );
};

export default AchievementsContent;
