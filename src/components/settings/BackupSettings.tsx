import React, { useEffect, useMemo, useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  applyAchievementsRestore,
  createAchievementsBackup,
  getGameAchievements,
  getGameNames,
  getSteamGames,
  isSteamAvailable,
  previewAchievementsRestore,
  requestAchievements,
} from "../../tauri-api";
import { useI18n } from "../../contexts/I18nContext";
import { getSteamLogoFallbackUrls, getSteamLogoUrl } from "@/lib/steam-assets";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  FileArchive,
  FileUp,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Button,
  SegmentedControl,
  SettingsPage,
  SettingsPanel,
  SettingsRow,
  SettingsSection,
  SettingsToggleRow,
  StatusBadge,
} from "./shared";

type BackupMode = "create" | "restore";
type ConflictStrategy = "backup" | "current" | "cancel";
type SettingsStrategy = "backup" | "current" | "merge";

interface BackupGame {
  gameId: string;
  directory: string;
  achievementsCount: number;
  unlockedCount: number;
  source: "local" | "steam";
}

interface BackupGameGroup {
  gameId: string;
  name: string;
  entries: BackupGame[];
  totalAchievements: number;
  unlockedAchievements: number;
}

interface RestorePreviewItem {
  index: number;
  gameId: string;
  directory: string;
  fileFormat: string;
  backupAchievements: number;
  existingAchievements: number;
  overlappingAchievements: number;
  changedAchievements: number;
  unchangedAchievements: number;
  newAchievements: number;
  willReplace: boolean;
  isSteamEntry: boolean;
  missingBasePath: boolean;
  steamUnavailable: boolean;
  steamGameNotDetected: boolean;
  restoreBlocked: boolean;
  restoreBlockReason?: string | null;
}

interface RestoreSettingsPreview {
  included: boolean;
  totalKeys: number;
  conflictingKeys: number;
  missingKeys: number;
}

const SteamGameLogo: React.FC<{ gameId: string; className?: string }> = ({
  gameId,
  className = "h-9 w-9",
}) => {
  const fallbacks = getSteamLogoFallbackUrls(gameId);

  return (
    <div
      className={cn(
        className,
        "shrink-0 overflow-hidden rounded-md border-[0.5px] border-border bg-background",
      )}
    >
      <img
        src={getSteamLogoUrl(gameId)}
        alt=""
        className="h-full w-full object-contain"
        onError={(e) => {
          const img = e.target as HTMLImageElement;
          if (!img.dataset.index) img.dataset.index = "0";
          const index = parseInt(img.dataset.index, 10);
          if (index < fallbacks.length) {
            img.src = fallbacks[index];
            img.dataset.index = String(index + 1);
          }
        }}
      />
    </div>
  );
};

const getFileName = (filePath: string) => {
  const parts = filePath.split(/[/\\]/);
  return parts[parts.length - 1] || filePath;
};

const BackupSettings: React.FC = () => {
  const { t } = useI18n();

  const [mode, setMode] = useState<BackupMode>("create");

  // Create backup state
  const [groups, setGroups] = useState<BackupGameGroup[]>([]);
  const [selectedGameIds, setSelectedGameIds] = useState<Set<string>>(new Set());
  const [loadingGames, setLoadingGames] = useState(false);
  const [includeSettingsInBackup, setIncludeSettingsInBackup] = useState(true);
  const [createSearch, setCreateSearch] = useState("");
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [lastBackupPath, setLastBackupPath] = useState<string>("");

  // Restore backup state
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [backupPath, setBackupPath] = useState<string>("");
  const [previewItems, setPreviewItems] = useState<RestorePreviewItem[]>([]);
  const [previewNames, setPreviewNames] = useState<Record<string, string>>({});
  const [selectedRestoreIndices, setSelectedRestoreIndices] = useState<Set<number>>(new Set());
  const [conflictStrategyByIndex, setConflictStrategyByIndex] = useState<
    Record<number, ConflictStrategy>
  >({});
  const [restoreSearch, setRestoreSearch] = useState("");
  const [confirmingRestore, setConfirmingRestore] = useState(false);

  const [settingsPreview, setSettingsPreview] = useState<RestoreSettingsPreview>({
    included: false,
    totalKeys: 0,
    conflictingKeys: 0,
    missingKeys: 0,
  });
  const [restoreSettingsEnabled, setRestoreSettingsEnabled] = useState(true);
  const [settingsStrategy, setSettingsStrategy] = useState<SettingsStrategy>("backup");

  const [restoring, setRestoring] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const hasAnyGame = groups.length > 0;
  const allSelected = hasAnyGame && selectedGameIds.size === groups.length;
  const selectedBackupCount = selectedGameIds.size;

  const filteredGroups = useMemo(() => {
    const query = createSearch.trim().toLowerCase();
    if (!query) return groups;
    return groups.filter(
      (group) =>
        group.name.toLowerCase().includes(query) ||
        group.gameId.toLowerCase().includes(query),
    );
  }, [groups, createSearch]);

  const isRestoreItemBlocked = (item: RestorePreviewItem) =>
    item.restoreBlocked || (item.missingBasePath && !restoreSettingsEnabled);

  const selectableRestoreIndices = useMemo(
    () =>
      new Set(
        previewItems
          .filter((item) => !isRestoreItemBlocked(item))
          .map((item) => item.index),
      ),
    [previewItems, restoreSettingsEnabled],
  );

  const selectedRestoreCount = useMemo(
    () =>
      Array.from(selectedRestoreIndices).filter((index) =>
        selectableRestoreIndices.has(index),
      ).length,
    [selectedRestoreIndices, selectableRestoreIndices],
  );

  const willReplaceCount = useMemo(
    () =>
      previewItems.filter((item) => {
        if (!selectedRestoreIndices.has(item.index) || !item.willReplace) return false;
        return (conflictStrategyByIndex[item.index] || "backup") === "backup";
      }).length,
    [previewItems, selectedRestoreIndices, conflictStrategyByIndex],
  );

  const conflictingItems = useMemo(
    () => previewItems.filter((item) => item.willReplace && !isRestoreItemBlocked(item)),
    [previewItems, restoreSettingsEnabled],
  );

  const filteredPreviewItems = useMemo(() => {
    const query = restoreSearch.trim().toLowerCase();
    if (!query) return previewItems;
    return previewItems.filter((item) => {
      const name = (previewNames[item.gameId] || item.gameId).toLowerCase();
      return (
        name.includes(query) ||
        item.gameId.toLowerCase().includes(query) ||
        item.directory.toLowerCase().includes(query)
      );
    });
  }, [previewItems, previewNames, restoreSearch]);

  useEffect(() => {
    setSelectedRestoreIndices((prev) => {
      const next = new Set(
        Array.from(prev).filter((index) => selectableRestoreIndices.has(index)),
      );
      if (next.size === prev.size) return prev;
      return next;
    });
  }, [selectableRestoreIndices]);

  const loadBackupCandidates = async () => {
    setLoadingGames(true);
    try {
      const games = await requestAchievements();
      let steamGames: any[] = [];
      try {
        const steamAvailable = await isSteamAvailable();
        if (steamAvailable) {
          steamGames = await getSteamGames();
        }
      } catch (error) {
        console.warn("Steam unavailable for backup candidates:", error);
      }
      const steamNameById: Record<string, string> = Object.fromEntries(
        steamGames
          .filter((sg) => sg?.gameId && sg?.name)
          .map((sg) => [String(sg.gameId), String(sg.name)]),
      );

      const ids = Array.from(new Set((games || []).map((g: any) => g.gameId)));
      for (const sg of steamGames) {
        if (!ids.includes(sg.gameId)) {
          ids.push(sg.gameId);
        }
      }
      const names = ids.length > 0 ? await getGameNames(ids) : {};

      const groupedMap = new Map<string, BackupGameGroup>();
      for (const g of games || []) {
        const current = groupedMap.get(g.gameId);
        const achievements = Array.isArray(g.achievements) ? g.achievements : [];
        const entry: BackupGame = {
          gameId: g.gameId,
          directory: g.directory,
          achievementsCount: achievements.length,
          unlockedCount: achievements.filter((a: any) => a.achieved).length,
          source: "local",
        };

        if (!current) {
          groupedMap.set(g.gameId, {
            gameId: g.gameId,
            name: names[g.gameId] || steamNameById[g.gameId] || g.gameId,
            entries: [entry],
            totalAchievements: entry.achievementsCount,
            unlockedAchievements: entry.unlockedCount,
          });
        } else {
          current.entries.push(entry);
          current.totalAchievements += entry.achievementsCount;
          current.unlockedAchievements += entry.unlockedCount;
        }
      }

      for (const sg of steamGames) {
        const current = groupedMap.get(sg.gameId);
        const entry: BackupGame = {
          gameId: sg.gameId,
          directory: "steam://",
          achievementsCount: Number(sg.achievementsTotal || 0),
          unlockedCount: Number(sg.achievementsCurrent || 0),
          source: "steam",
        };

        if (!current) {
          groupedMap.set(sg.gameId, {
            gameId: sg.gameId,
            name: names[sg.gameId] || sg.name || sg.gameId,
            entries: [entry],
            totalAchievements: entry.achievementsCount,
            unlockedAchievements: entry.unlockedCount,
          });
        } else if (!current.entries.some((e) => e.source === "steam")) {
          if (!names[sg.gameId] && sg.name && current.name === current.gameId) {
            current.name = sg.name;
          }
          current.entries.push(entry);
          current.totalAchievements += entry.achievementsCount;
          current.unlockedAchievements += entry.unlockedCount;
        }
      }

      const next = Array.from(groupedMap.values())
        .filter((group) => group.totalAchievements > 0)
        .sort((a, b) => a.name.localeCompare(b.name));
      setGroups(next);
      setSelectedGameIds(new Set(next.map((g) => g.gameId)));
    } catch (error) {
      console.error("Failed to load backup candidates:", error);
      setGroups([]);
      setSelectedGameIds(new Set());
    } finally {
      setLoadingGames(false);
    }
  };

  useEffect(() => {
    loadBackupCandidates();
  }, []);

  const toggleGame = (gameId: string) => {
    setSelectedGameIds((prev) => {
      const next = new Set(prev);
      if (next.has(gameId)) next.delete(gameId);
      else next.add(gameId);
      return next;
    });
  };

  const toggleSelectAllBackup = () => {
    if (allSelected) {
      setSelectedGameIds(new Set());
    } else {
      setSelectedGameIds(new Set(groups.map((g) => g.gameId)));
    }
  };

  const handleCreateBackup = async () => {
    if (selectedBackupCount === 0 && !includeSettingsInBackup) return;

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const suggestedName = `backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.ham`;

    const selectedPath = await save({
      title: t("settings.backup.saveDialogTitle"),
      defaultPath: suggestedName,
      filters: [{ name: "HAM Backup", extensions: ["ham"] }],
    });

    if (!selectedPath || typeof selectedPath !== "string") return;

    setCreatingBackup(true);
    try {
      const selectedIds = Array.from(selectedGameIds);
      const selectedSteamIds = groups
        .filter(
          (group) =>
            selectedGameIds.has(group.gameId) &&
            group.entries.some((e) => e.source === "steam"),
        )
        .map((group) => group.gameId);

      let steamEntries: Array<{
        gameId: string;
        achievements: Array<{ name: string; achieved: boolean; unlockTime: number }>;
      }> = [];

      if (selectedSteamIds.length > 0) {
        const steamAvailable = await isSteamAvailable().catch(() => false);
        if (steamAvailable) {
          const resolved = await Promise.all(
            selectedSteamIds.map(async (gameId) => {
              try {
                const result = await getGameAchievements(gameId);
                const achievements = (result?.achievements || [])
                  .map((ach: any) => {
                    const name = ach.name || ach.apiname;
                    if (!name) return null;
                    const achieved = ach.achieved === true || ach.achieved === 1;
                    const unlockTime = Number(ach.unlockTime ?? ach.unlocktime ?? 0) || 0;
                    return { name, achieved, unlockTime };
                  })
                  .filter(Boolean) as Array<{
                  name: string;
                  achieved: boolean;
                  unlockTime: number;
                }>;

                return { gameId, achievements };
              } catch (error) {
                console.warn(`Failed to snapshot Steam achievements for ${gameId}:`, error);
                return null;
              }
            }),
          );

          steamEntries = resolved.filter(
            (
              item,
            ): item is {
              gameId: string;
              achievements: Array<{ name: string; achieved: boolean; unlockTime: number }>;
            } => Boolean(item),
          );
        }
      }

      const result = await createAchievementsBackup(
        selectedPath,
        selectedIds,
        includeSettingsInBackup,
        steamEntries,
      );
      setLastBackupPath(result.outputPath);
      setSuccessMessage(t("settings.backup.backupCreated"));
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (error) {
      console.error("Failed to create backup:", error);
      setLastBackupPath("");
    } finally {
      setCreatingBackup(false);
    }
  };

  const resetRestorePreview = () => {
    setBackupPath("");
    setPreviewItems([]);
    setPreviewNames({});
    setSelectedRestoreIndices(new Set());
    setConflictStrategyByIndex({});
    setSettingsPreview({
      included: false,
      totalKeys: 0,
      conflictingKeys: 0,
      missingKeys: 0,
    });
    setRestoreSettingsEnabled(false);
    setSettingsStrategy("backup");
    setRestoreSearch("");
    setConfirmingRestore(false);
  };

  const loadRestorePreview = async (path: string) => {
    setLoadingPreview(true);
    setConfirmingRestore(false);
    try {
      const preview = await previewAchievementsRestore(path);
      setBackupPath(path);
      setPreviewItems(preview.items || []);
      setSettingsPreview(
        preview.settings || {
          included: false,
          totalKeys: 0,
          conflictingKeys: 0,
          missingKeys: 0,
        },
      );
      const nextRestoreSettingsEnabled = preview.settings?.included ?? false;
      setRestoreSettingsEnabled(nextRestoreSettingsEnabled);
      setSettingsStrategy("backup");

      const allIndices = new Set(
        (preview.items || [])
          .filter(
            (i: RestorePreviewItem) =>
              !i.steamUnavailable && !(i.missingBasePath && !nextRestoreSettingsEnabled),
          )
          .map((i: RestorePreviewItem) => i.index),
      );
      setSelectedRestoreIndices(allIndices);

      const nextStrategies: Record<number, ConflictStrategy> = {};
      for (const item of preview.items || []) {
        nextStrategies[item.index] = "backup";
      }
      setConflictStrategyByIndex(nextStrategies);

      const ids = Array.from(
        new Set((preview.items || []).map((i: RestorePreviewItem) => i.gameId)),
      );
      const names = ids.length > 0 ? await getGameNames(ids) : {};
      const previewHasSteam = (preview.items || []).some((i: RestorePreviewItem) =>
        i.directory?.startsWith("steam://"),
      );
      if (previewHasSteam) {
        try {
          const steamAvailable = await isSteamAvailable();
          if (steamAvailable) {
            const steamGames = await getSteamGames();
            for (const sg of steamGames || []) {
              if (!names[sg.gameId] && sg.name) {
                names[sg.gameId] = sg.name;
              }
            }
          }
        } catch (error) {
          console.warn("Failed to resolve Steam names for preview:", error);
        }
      }
      setPreviewNames(names);
    } catch (error) {
      console.error("Failed to preview backup restore:", error);
      resetRestorePreview();
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleChooseBackupFile = async () => {
    const selected = await open({
      title: t("settings.backup.openDialogTitle"),
      multiple: false,
      filters: [{ name: "HAM Backup", extensions: ["ham", "json"] }],
    });

    if (!selected || typeof selected !== "string") return;
    loadRestorePreview(selected);
  };

  const toggleRestoreEntry = (index: number) => {
    const item = previewItems.find((it) => it.index === index);
    if (item && isRestoreItemBlocked(item)) return;

    setSelectedRestoreIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const toggleRestoreAll = () => {
    const available = Array.from(selectableRestoreIndices);
    if (available.length === 0) {
      setSelectedRestoreIndices(new Set());
      return;
    }

    const allSelectableSelected = available.every((idx) =>
      selectedRestoreIndices.has(idx),
    );
    if (allSelectableSelected) {
      setSelectedRestoreIndices(new Set());
    } else {
      setSelectedRestoreIndices(new Set(available));
    }
  };

  const setStrategyForIndex = (index: number, strategy: ConflictStrategy) => {
    setConflictStrategyByIndex((prev) => ({ ...prev, [index]: strategy }));
  };

  const applyStrategyToAllConflicts = (strategy: ConflictStrategy) => {
    setConflictStrategyByIndex((prev) => {
      const next = { ...prev };
      for (const item of conflictingItems) {
        next[item.index] = strategy;
      }
      return next;
    });
  };

  const handleApplyRestore = async () => {
    if (!backupPath) return;

    const selectedIndices = Array.from(selectedRestoreIndices).filter((index) =>
      selectableRestoreIndices.has(index),
    );
    if (selectedIndices.length === 0) return;

    setRestoring(true);
    setConfirmingRestore(false);
    try {
      const conflictResolutions = selectedIndices.map((index) => ({
        index,
        strategy: (conflictStrategyByIndex[index] || "backup") as ConflictStrategy,
      }));

      await applyAchievementsRestore(
        backupPath,
        selectedIndices,
        conflictResolutions,
        restoreSettingsEnabled && settingsPreview.included,
        settingsStrategy,
      );

      setSuccessMessage(
        t("settings.backup.restoreSuccess", {
          restored: selectedIndices.length,
          skipped: 0,
        }),
      );
      setTimeout(() => setSuccessMessage(null), 5000);

      await loadBackupCandidates();
      await loadRestorePreview(backupPath);
    } catch (error) {
      console.error("Failed to restore backup:", error);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <SettingsPage
      title={t("settings.backup.tab")}
      description={
        mode === "create"
          ? t("settings.backup.createSection")
          : t("settings.backup.restoreSection")
      }
    >
      <div className="flex flex-col gap-4">
        <SegmentedControl<BackupMode>
          value={mode}
          onChange={setMode}
          className="w-fit"
          options={[
            { value: "create", label: t("settings.backup.createSection") },
            { value: "restore", label: t("settings.backup.restoreSection") },
          ]}
        />

        {successMessage && (
          <div className="flex items-center justify-between gap-3 rounded-(--radius-card) border-[0.5px] border-border bg-card px-4 py-3 text-sm font-medium text-foreground shadow-card">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="rounded p-1 text-muted-foreground-2 hover:bg-secondary hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {mode === "create" ? (
        <>
          <SettingsSection>
            <SettingsPanel>
              <SettingsToggleRow
                label={t("settings.backup.includeSettings")}
                description={t("settings.backup.includeSettingsDesc")}
                checked={includeSettingsInBackup}
                onCheckedChange={setIncludeSettingsInBackup}
              />
              <SettingsRow
                label={t("settings.backup.selectedGames", { count: selectedBackupCount })}
                description={
                  lastBackupPath
                    ? `${t("settings.backup.lastBackupPath")}: ${lastBackupPath}`
                    : undefined
                }
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={loadBackupCandidates}
                  disabled={loadingGames}
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5", loadingGames && "animate-spin")}
                  />
                  {loadingGames
                    ? t("settings.backup.loading")
                    : t("settings.backup.refresh")}
                </Button>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={handleCreateBackup}
                  disabled={
                    creatingBackup ||
                    (selectedBackupCount === 0 && !includeSettingsInBackup)
                  }
                >
                  {creatingBackup ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" />
                  )}
                  {creatingBackup
                    ? t("settings.backup.creating")
                    : t("settings.backup.createButton")}
                </Button>
              </SettingsRow>
            </SettingsPanel>
          </SettingsSection>

          <SettingsSection>
            <SettingsPanel>
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground-2" />
                  <Input
                    value={createSearch}
                    onChange={(e) => setCreateSearch(e.target.value)}
                    placeholder={t("common.search")}
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge variant="default">
                    {selectedBackupCount}/{groups.length}
                  </StatusBadge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={toggleSelectAllBackup}
                    disabled={!hasAnyGame}
                  >
                    {allSelected
                      ? t("settings.backup.unselectAll")
                      : t("settings.backup.selectAll")}
                  </Button>
                </div>
              </div>

              <div className="max-h-[380px] overflow-y-auto divide-y-[0.5px] divide-border-1 custom-scrollbar">
                {filteredGroups.length === 0 ? (
                  <div className="p-6 text-center text-sm text-muted-foreground-2">
                    {t("settings.backup.noGames")}
                  </div>
                ) : (
                  filteredGroups.map((group) => {
                    const checked = selectedGameIds.has(group.gameId);
                    return (
                      <label
                        key={group.gameId}
                        className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-secondary/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <SteamGameLogo gameId={group.gameId} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {group.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground-2">
                              {group.gameId} · {group.entries.length}{" "}
                              {t("settings.backup.entries")} ·{" "}
                              {group.unlockedAchievements}/{group.totalAchievements}{" "}
                              {t("common.achievements").toLowerCase()}
                            </p>
                          </div>
                        </div>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleGame(group.gameId)}
                          aria-label={group.name}
                        />
                      </label>
                    );
                  })
                )}
              </div>
            </SettingsPanel>
          </SettingsSection>
        </>
      ) : !backupPath ? (
        <SettingsSection>
          <SettingsPanel>
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border-[0.5px] border-border bg-secondary text-muted-foreground-1">
                <FileArchive className="h-5 w-5" />
              </div>
              <div className="max-w-md space-y-1">
                <p className="text-sm font-medium text-foreground">
                  {t("settings.backup.restoreSection")}
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground-2">
                  {t("settings.backup.chooseFile")}
                </p>
              </div>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={handleChooseBackupFile}
                disabled={loadingPreview}
                className="mt-1"
              >
                {loadingPreview ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileUp className="h-3.5 w-3.5" />
                )}
                {loadingPreview
                  ? t("settings.backup.loading")
                  : t("settings.backup.chooseFile")}
              </Button>
            </div>
          </SettingsPanel>
        </SettingsSection>
      ) : (
        <>
          <SettingsSection>
            <SettingsPanel>
              <SettingsRow
                label={getFileName(backupPath)}
                description={backupPath}
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleChooseBackupFile}
                  disabled={loadingPreview || restoring}
                >
                  {loadingPreview ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileUp className="h-3.5 w-3.5" />
                  )}
                  {loadingPreview
                    ? t("settings.backup.loading")
                    : t("settings.backup.chooseFile")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={resetRestorePreview}
                  disabled={loadingPreview || restoring}
                  title={t("common.close")}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </SettingsRow>

              {settingsPreview.included && (
                <>
                  <SettingsToggleRow
                    label={t("settings.backup.restoreSettings")}
                    description={t("settings.backup.settingsStats", {
                      total: settingsPreview.totalKeys,
                      conflicts: settingsPreview.conflictingKeys,
                      missing: settingsPreview.missingKeys,
                    })}
                    checked={restoreSettingsEnabled}
                    onCheckedChange={setRestoreSettingsEnabled}
                  />
                  {restoreSettingsEnabled && (
                    <SettingsRow label={t("settings.backup.restoreSettings")}>
                      <SegmentedControl<SettingsStrategy>
                        value={settingsStrategy}
                        onChange={setSettingsStrategy}
                        options={[
                          {
                            value: "backup",
                            label: t("settings.backup.settingsStrategyBackup"),
                          },
                          {
                            value: "current",
                            label: t("settings.backup.settingsStrategyCurrent"),
                          },
                          {
                            value: "merge",
                            label: t("settings.backup.settingsStrategyMerge"),
                          },
                        ]}
                      />
                    </SettingsRow>
                  )}
                </>
              )}
            </SettingsPanel>
          </SettingsSection>

          {previewItems.length > 0 && (
            <SettingsSection>
              <SettingsPanel>
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="relative min-w-[200px] flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground-2" />
                    <Input
                      value={restoreSearch}
                      onChange={(e) => setRestoreSearch(e.target.value)}
                      placeholder={t("common.search")}
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge variant="default">
                      {t("settings.backup.selectedEntries", {
                        count: selectedRestoreCount,
                      })}
                    </StatusBadge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={toggleRestoreAll}
                    >
                      {selectedRestoreCount === selectableRestoreIndices.size
                        ? t("settings.backup.unselectAll")
                        : t("settings.backup.selectAll")}
                    </Button>
                  </div>
                </div>

                {conflictingItems.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-secondary/30 px-4 py-2.5">
                    <span className="text-xs font-medium text-muted-foreground-1">
                      {t("settings.backup.conflictsSelected", {
                        count: willReplaceCount,
                      })}
                    </span>
                    <SegmentedControl<ConflictStrategy>
                      value={
                        conflictingItems.every(
                          (item) =>
                            (conflictStrategyByIndex[item.index] || "backup") ===
                            (conflictStrategyByIndex[conflictingItems[0].index] ||
                              "backup"),
                        )
                          ? conflictStrategyByIndex[conflictingItems[0].index] ||
                            "backup"
                          : "backup"
                      }
                      onChange={applyStrategyToAllConflicts}
                      options={[
                        { value: "backup", label: t("settings.backup.keepBackup") },
                        { value: "current", label: t("settings.backup.keepCurrent") },
                        {
                          value: "cancel",
                          label: t("settings.backup.cancelOnConflict"),
                        },
                      ]}
                    />
                  </div>
                )}

                <div className="max-h-[380px] overflow-y-auto divide-y-[0.5px] divide-border-1 custom-scrollbar">
                  {filteredPreviewItems.map((item) => {
                    const name = previewNames[item.gameId] || item.gameId;
                    const strategy = conflictStrategyByIndex[item.index] || "backup";
                    const isBlocked = isRestoreItemBlocked(item);
                    const warning = item.steamUnavailable
                      ? t("settings.backup.restoreWarningSteamUnavailable")
                      : item.steamGameNotDetected
                        ? t("settings.backup.restoreWarningSteamNotDetected")
                        : item.missingBasePath
                          ? restoreSettingsEnabled
                            ? t("settings.backup.restoreWarningMissingPathWithSettings")
                            : t("settings.backup.restoreWarningMissingPathWithoutSettings")
                          : "";
                    const blockedBadge = item.steamUnavailable
                      ? t("settings.backup.restoreBlockedSteam")
                      : item.steamGameNotDetected
                        ? t("settings.backup.restoreBlockedSteamNotDetected")
                        : item.missingBasePath && !restoreSettingsEnabled
                          ? t("settings.backup.restoreBlockedPath")
                          : "";

                    return (
                      <div
                        key={item.index}
                        className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-secondary/40"
                      >
                        <label
                          className={cn(
                            "flex min-w-0 flex-1 items-start gap-3",
                            isBlocked ? "cursor-not-allowed opacity-65" : "cursor-pointer",
                          )}
                        >
                          <Checkbox
                            checked={selectedRestoreIndices.has(item.index)}
                            onCheckedChange={() => toggleRestoreEntry(item.index)}
                            aria-label={name}
                            className="mt-1"
                            disabled={isBlocked}
                          />
                          <SteamGameLogo gameId={item.gameId} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">
                              {name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground-2">
                              {item.gameId} · {item.directory}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground-2">
                              {t("settings.backup.restoreStats", {
                                backup: item.backupAchievements,
                                existing: item.existingAchievements,
                                overlap: item.overlappingAchievements,
                                changed: item.changedAchievements,
                              })}
                            </p>
                            {warning && (
                              <p className="mt-1 text-xs text-amber-500">{warning}</p>
                            )}
                          </div>
                        </label>

                        <div className="shrink-0">
                          {isBlocked ? (
                            <StatusBadge variant="warning">{blockedBadge}</StatusBadge>
                          ) : item.willReplace ? (
                            <SegmentedControl<ConflictStrategy>
                              value={strategy}
                              onChange={(next) => setStrategyForIndex(item.index, next)}
                              options={[
                                {
                                  value: "backup",
                                  label: t("settings.backup.keepBackup"),
                                },
                                {
                                  value: "current",
                                  label: t("settings.backup.keepCurrent"),
                                },
                                {
                                  value: "cancel",
                                  label: t("settings.backup.cancelOnConflict"),
                                },
                              ]}
                            />
                          ) : (
                            <StatusBadge variant="success">
                              {t("settings.backup.noConflict")}
                            </StatusBadge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {confirmingRestore ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-destructive/5 p-4">
                    <div className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                      <span>
                        {t("settings.backup.restoreConfirm", {
                          count: selectedRestoreCount,
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmingRestore(false)}
                        disabled={restoring}
                      >
                        {t("common.cancel")}
                      </Button>
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={handleApplyRestore}
                        disabled={restoring}
                      >
                        {restoring ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        {restoring
                          ? t("settings.backup.restoring")
                          : t("settings.backup.restoreButton")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <p className="text-xs text-muted-foreground-2">
                      {t("settings.backup.conflictsSelected", {
                        count: willReplaceCount,
                      })}
                    </p>
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      onClick={() => setConfirmingRestore(true)}
                      disabled={restoring || selectedRestoreCount === 0}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {restoring
                        ? t("settings.backup.restoring")
                        : t("settings.backup.restoreButton")}
                    </Button>
                  </div>
                )}
              </SettingsPanel>
            </SettingsSection>
          )}
        </>
      )}
    </SettingsPage>
  );
};

export default BackupSettings;
