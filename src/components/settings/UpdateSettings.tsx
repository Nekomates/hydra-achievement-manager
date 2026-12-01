import React, { useState, useEffect, useCallback } from "react";
import { UpdateIcon } from "../Icons";
import { useTheme } from "../../contexts/ThemeContext";
import { formatDateObj } from "../../formatters";
import { useI18n } from "../../contexts/I18nContext";
import { version as appVersion } from "../../../src-tauri/version.json";
import { openExternal } from "../../tauri-api";
import { Button } from "@/components/ui/button";
import {
  SettingsPage,
  SettingsPanel,
  SettingsSection,
  StatusBadge,
} from "./shared";
import { cn } from "@/lib/utils";
import {
  compareSemver,
  fetchGitHubReleases,
  parseReleaseVersion,
  stripMarkdown,
  type GitHubRelease,
} from "@/lib/github-updates";

const toChangelogItems = (body: string | null): string[] => {
  if (!body) return [];
  return body
    .split(/\r?\n/)
    .map((line) => stripMarkdown(line).replace(/^[-*]\s+/, "").trim())
    .filter((line) => line.length > 0 && line !== "```" && line !== "```text")
    .slice(0, 8);
};

const PAGE_SIZE = 5;

const UpdateSettings: React.FC = () => {
  const { dateFormat, timeFormat } = useTheme();
  const { t } = useI18n();
  const [releases, setReleases] = useState<GitHubRelease[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loadError, setLoadError] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const currentVersionLabel = `v${appVersion}`;

  const loadReleases = useCallback(async () => {
    setIsChecking(true);
    setLoadError(false);
    try {
      const data = await fetchGitHubReleases(100);
      setReleases(data);
      setVisibleCount(PAGE_SIZE);
      setLastChecked(new Date());
    } catch (error) {
      console.error("Failed to fetch releases.", error);
      setLoadError(true);
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    loadReleases();
  }, [loadReleases]);

  const lastCheckedFormatted = lastChecked
    ? formatDateObj(lastChecked, dateFormat, timeFormat)
    : t("settings.updates.never");

  const latest =
    releases.find((release) => !release.prerelease) || releases[0];
  const latestVersion = latest ? parseReleaseVersion(latest.tag_name) : "";
  const isUpToDate =
    !latest || compareSemver(latestVersion, appVersion) <= 0;
  const visibleReleases = releases.slice(0, visibleCount);
  const hasMore = releases.length > visibleCount;

  return (
    <SettingsPage
      title={t("settings.updates.tab")}
      description={t("settings.updates.systemUpToDate")}
    >
      <SettingsPanel>
        <div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base text-foreground">
                {currentVersionLabel}
              </span>
              <StatusBadge variant={isUpToDate ? "success" : "warning"}>
                {isUpToDate
                  ? t("settings.updates.systemUpToDate")
                  : t("settings.updates.updateAvailable")}
              </StatusBadge>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("settings.updates.currentVersion").replace(
                "{version}",
                currentVersionLabel,
              )}{" "}
              · {lastCheckedFormatted}
            </p>
            {loadError && (
              <p className="text-xs text-muted-foreground">
                {t("settings.updates.fetchFailed")}
              </p>
            )}
          </div>
          <Button
            onClick={loadReleases}
            disabled={isChecking}
            className="shrink-0"
          >
            {isChecking && <UpdateIcon className="animate-spin" />}
            {isChecking
              ? t("settings.updates.syncing")
              : t("settings.updates.checkStatus")}
          </Button>
        </div>
      </SettingsPanel>

      <SettingsSection title={t("settings.updates.whatsNew")}>
        <div className="space-y-3">
          {releases.length === 0 && !isChecking && !loadError && (
            <p className="text-sm text-muted-foreground">
              {t("settings.updates.noReleases")}
            </p>
          )}
          {visibleReleases.map((release) => {
            const releaseVersion = parseReleaseVersion(release.tag_name);
            const isCurrent =
              compareSemver(releaseVersion, appVersion) === 0;
            const versionLabel = `v${releaseVersion}`;
            const publishedLabel = release.published_at
              ? t("settings.updates.releasedOn").replace(
                  "{date}",
                  formatDateObj(
                    new Date(release.published_at),
                    dateFormat,
                    timeFormat,
                  ),
                )
              : "";
            const notes = toChangelogItems(release.body);

            return (
              <div
                key={release.tag_name}
                className={cn(
                  "rounded-(--radius-card) bg-card px-4 py-4 border-[0.5px] border-border shadow-card",
                  isCurrent && "ring-foreground/20",
                )}
              >
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {versionLabel}
                  </span>
                  {isCurrent && (
                    <StatusBadge variant="success">
                      {t("common.active")}
                    </StatusBadge>
                  )}
                  {publishedLabel && (
                    <span className="text-xs text-muted-foreground">
                      {publishedLabel}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => openExternal(release.html_url)}
                    className="ml-auto text-xs font-medium text-foreground hover:underline"
                  >
                    {t("settings.updates.viewRelease")}
                  </button>
                </div>
                {notes.length > 0 && (
                  <ul className="space-y-1.5">
                    {notes.map((note, idx) => (
                      <li
                        key={idx}
                        className="flex gap-2 text-sm text-muted-foreground"
                      >
                        <span className="text-muted-foreground/40">·</span>
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          {hasMore && (
            <Button
              variant="outline"
              onClick={() =>
                setVisibleCount((count) => count + PAGE_SIZE)
              }
              className="w-full"
            >
              {t("settings.updates.showMore")}
            </Button>
          )}
        </div>
      </SettingsSection>
    </SettingsPage>
  );
};

export default UpdateSettings;
