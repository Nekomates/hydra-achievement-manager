import React, { useCallback, useEffect, useState } from "react";
import { ApiSource } from "../../types";
import { SteamBrandIcon, HydraIcon } from "../Icons";
import { useI18n } from "../../contexts/I18nContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, RefreshCw } from "lucide-react";
import { getHydraAccessToken } from "../../tauri-api";
import {
  OptionCard,
  OptionCardGrid,
  SettingsPage,
  SettingsPanel,
  SettingsRow,
  SettingsSection,
  StatusBadge,
} from "./shared";

interface ApiSettingsProps {
  selectedApi: ApiSource;
  setSelectedApi: (api: ApiSource) => void;
  steamApiKey: string;
  setSteamApiKey: (key: string) => void;
  steamIntegrationEnabled: boolean;
  setSteamIntegrationEnabled: (enabled: boolean) => void;
  hideSteamGamesWithoutAchievements: boolean;
  setHideSteamGamesWithoutAchievements: (enabled: boolean) => void;
  onNotifyToast?: (toast: {
    title: string;
    message: string;
    durationMs?: number;
    type?: string;
  }) => void;
}

const ApiSettings: React.FC<ApiSettingsProps> = ({
  selectedApi,
  setSelectedApi,
  steamApiKey,
  setSteamApiKey,
}) => {
  const { t } = useI18n();
  const [showApiKey, setShowApiKey] = useState(false);
  const [hydraToken, setHydraToken] = useState<string | null>(null);
  const [isCheckingHydra, setIsCheckingHydra] = useState(false);

  const checkHydraToken = useCallback(async () => {
    setIsCheckingHydra(true);
    try {
      const token = await getHydraAccessToken();
      setHydraToken(token && token.trim() ? token.trim() : null);
    } finally {
      setIsCheckingHydra(false);
    }
  }, []);

  useEffect(() => {
    checkHydraToken();
  }, [checkHydraToken]);

  const isSteamKeyValid = /^[a-fA-F0-9]{32}$/.test(steamApiKey.trim());
  const isHydraKeyDetected = Boolean(hydraToken);

  return (
    <SettingsPage
      title={t("settings.api.title")}
      description={t("settings.api.description")}
    >
      <SettingsSection>
        <OptionCardGrid>
          <OptionCard
            selected={selectedApi === "hydra"}
            onSelect={() => setSelectedApi("hydra")}
            icon={<HydraIcon className="text-2xl" />}
            title={t("settings.api.hydraApi")}
            description={t("settings.api.hydraDescription")}
          />
          <OptionCard
            selected={selectedApi === "steam"}
            onSelect={() => setSelectedApi("steam")}
            icon={<SteamBrandIcon className="h-7 w-7" />}
            title={t("settings.api.steamApi")}
            description={t("settings.api.steamDescription")}
          />
        </OptionCardGrid>
      </SettingsSection>

      {selectedApi === "hydra" && (
        <SettingsSection title={t("settings.api.hydraKeyTitle")}>
          <SettingsPanel>
            <SettingsRow
              label={t("settings.api.hydraKeyTitle")}
              description={
                isHydraKeyDetected
                  ? t("settings.api.hydraKeyDescription")
                  : t("settings.api.hydraKeyHelp")
              }
            >
              <div className="flex items-center gap-2">
                <StatusBadge variant={isHydraKeyDetected ? "success" : "warning"}>
                  {isHydraKeyDetected
                    ? t("settings.api.hydraKeyDetected")
                    : t("settings.api.hydraKeyNotDetected")}
                </StatusBadge>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={checkHydraToken}
                  disabled={isCheckingHydra}
                  className="gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isCheckingHydra ? "animate-spin" : ""}`} />
                  {t("settings.api.recheck")}
                </Button>
              </div>
            </SettingsRow>
          </SettingsPanel>
        </SettingsSection>
      )}

      {selectedApi === "steam" && (
        <SettingsSection title={t("settings.api.apiKeyLabel")}>
          <SettingsPanel>
            <SettingsRow
              label={t("settings.api.apiKeyLabel")}
              description={t("settings.api.apiKeyPlaceholder")}
            >
              <div className="flex items-center gap-2">
                <StatusBadge variant={isSteamKeyValid ? "success" : "warning"}>
                  {isSteamKeyValid
                    ? t("settings.api.steamKeyValid")
                    : t("settings.api.steamKeyMissing")}
                </StatusBadge>
                <div className="flex w-64 items-center gap-1">
                  <Input
                    type={showApiKey ? "text" : "password"}
                    value={steamApiKey}
                    onChange={(e) => setSteamApiKey(e.target.value)}
                    placeholder={t("settings.api.apiKeyPlaceholder")}
                    className="font-normal"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowApiKey(!showApiKey)}
                    title={
                      showApiKey
                        ? t("settings.api.hideApiKey")
                        : t("settings.api.showApiKey")
                    }
                  >
                    {showApiKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </SettingsRow>
          </SettingsPanel>
        </SettingsSection>
      )}
    </SettingsPage>
  );
};

export default ApiSettings;
