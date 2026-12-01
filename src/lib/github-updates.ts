import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

export interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
  content_type: string;
}

export interface GitHubRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  html_url: string;
  published_at: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: GitHubReleaseAsset[];
}

export const GITHUB_RELEASES_URL =
  import.meta.env.VITE_UPDATES_URL ||
  "https://api.github.com/repos/Nekomates/hydra-achievement-manager/releases";

export const parseReleaseVersion = (tag: string): string =>
  tag.trim().replace(/^v/i, "");

export const parseSemver = (version: string): [number, number, number] => {
  const [major = "0", minor = "0", patch = "0"] = version.split(".");
  return [Number(major) || 0, Number(minor) || 0, Number(patch) || 0];
};

export const compareSemver = (a: string, b: string): number => {
  const [aMaj, aMin, aPat] = parseSemver(a);
  const [bMaj, bMin, bPat] = parseSemver(b);
  if (aMaj !== bMaj) return aMaj - bMaj;
  if (aMin !== bMin) return aMin - bMin;
  return aPat - bPat;
};

export const fetchGitHubReleases = async (
  limit = 100,
): Promise<GitHubRelease[]> => {
  const safeLimit = Math.min(1000, Math.max(1, limit));
  const perPage = Math.min(100, safeLimit);
  const separator = GITHUB_RELEASES_URL.includes("?") ? "&" : "?";
  const all: GitHubRelease[] = [];
  let page = 1;

  while (all.length < safeLimit) {
    const response = await tauriFetch(
      `${GITHUB_RELEASES_URL}${separator}per_page=${perPage}&page=${page}`,
      {
        method: "GET",
        headers: { Accept: "application/vnd.github+json" },
      },
    );
    if (!response.ok) {
      throw new Error(`GitHub releases request failed: ${response.status}`);
    }
    const data = (await response.json()) as GitHubRelease[];
    if (!Array.isArray(data) || data.length === 0) break;
    for (const release of data) {
      if (!release?.draft) {
        all.push(release);
        if (all.length >= safeLimit) break;
      }
    }
    if (data.length < perPage) break;
    page += 1;
    if (page > 10) break;
  }

  return all.slice(0, safeLimit);
};

export const stripMarkdown = (text: string): string =>
  text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(`{1,3})(.*?)\1/g, "$2")
    .replace(/^>\s?/gm, "")
    .trim();
