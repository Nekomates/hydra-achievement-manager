import React, { useCallback, useEffect, useMemo, useState } from 'react';
import TitleBar from '../components/TitleBar';
import WindowResizeHandles from '../components/WindowResizeHandles';
import DitherBackground from '../components/DitherBackground';
import { useTheme, Theme } from '../contexts/ThemeContext';
import { DateFormat, TimeFormat, ApiSource } from '../types';
import { useI18n, Language } from '../contexts/I18nContext';
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  FolderIcon,
  HydraIcon,
  SteamBrandIcon,
  VisibilityIcon,
  VisibilityOffIcon,
} from '../components/Icons';
import { Trophy, Archive, ShieldCheck, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  LanguageOption,
  OptionCard,
  OptionCardGrid,
  SegmentedControl,
  SettingsPanel,
  SettingsRow,
  SettingsToggleRow,
  StatusBadge,
  ThemeSwatch,
} from '../components/settings/shared';
import { getHydraAccessToken, loadSettings, saveSettings, setWinePrefixPath } from '../tauri-api';
import { getAppPlatform } from '@/lib/platform';
import { cn } from '@/lib/utils';
import appLogoUrl from '../../assets/logo.svg?url';

type WizardStep = 1 | 2 | 3 | 4 | 5;

const STEP_IDS: WizardStep[] = [1, 2, 3, 4, 5];

const LANGUAGES: { id: Language; name: string; countryCode: string }[] = [
  { id: 'en-US', name: 'English (US)', countryCode: 'US' },
  { id: 'pt-BR', name: 'Português (BR)', countryCode: 'BR' },
  { id: 'fr-FR', name: 'Français', countryCode: 'FR' },
  { id: 'es-ES', name: 'Español', countryCode: 'ES' },
  { id: 'it-IT', name: 'Italiano', countryCode: 'IT' },
  { id: 'ru-RU', name: 'Русский', countryCode: 'RU' },
  { id: 'zh-CN', name: '中文 (简体)', countryCode: 'CN' },
  { id: 'ja-JP', name: '日本語', countryCode: 'JP' },
  { id: 'pl-PL', name: 'Polski', countryCode: 'PL' },
  { id: 'uk-UA', name: 'Українська', countryCode: 'UA' },
];

const SetupWizard: React.FC<{ onFinish: () => void; isWindowMaximized?: boolean }> = ({
  onFinish,
  isWindowMaximized = false,
}) => {
  const { theme, setTheme, dateFormat, setDateFormat, timeFormat, setTimeFormat } = useTheme();
  const { language, setLanguage, t } = useI18n();
  const [step, setStep] = useState<WizardStep>(1);
  const [selectedApi, setSelectedApi] = useState<ApiSource>('hydra');
  const [steamApiKey, setSteamApiKey] = useState('');
  const [showSteamKey, setShowSteamKey] = useState(false);
  const [steamIntegrationEnabled, setSteamIntegrationEnabled] = useState(false);
  const [hydraToken, setHydraToken] = useState<string | null>(null);
  const [isCheckingHydra, setIsCheckingHydra] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const isLinux = getAppPlatform() === 'linux';
  const [winePrefixPath, setWinePrefixPathLocal] = useState('~/.wine');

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

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const settings = await loadSettings();
        if (!settings) return;
        if (settings.selectedApi) setSelectedApi(settings.selectedApi);
        if (settings.steamApiKey) setSteamApiKey(settings.steamApiKey);
        if (typeof settings.steamIntegrationEnabled === 'boolean') {
          setSteamIntegrationEnabled(settings.steamIntegrationEnabled);
        }
        if (isLinux && typeof settings.winePrefixPath === 'string' && settings.winePrefixPath.trim()) {
          setWinePrefixPathLocal(settings.winePrefixPath.trim());
        }
      } catch (error) {
        console.error('Failed to load wizard defaults:', error);
      }
    };
    loadInitial();
  }, [isLinux]);

  const themes: Array<{ id: Theme; name: string; palette: string[] }> = useMemo(() => ([
    { id: 'light', name: t('settings.appearance.lightTheme'), palette: ['#f0f2f5', '#edf1f4', '#1e293b'] },
    { id: 'dark', name: t('settings.appearance.darkTheme'), palette: ['#0a0a0b', '#1a1a1b', '#ffffff'] },
    { id: 'nord', name: t('settings.appearance.nordTheme'), palette: ['#2e3440', '#3b4252', '#88c0d0'] },
    { id: 'gruvbox', name: t('settings.appearance.gruvboxTheme'), palette: ['#282828', '#3c3836', '#fb4934'] },
    { id: 'tokyo-night', name: t('settings.appearance.tokyoNightTheme'), palette: ['#1a1b26', '#24283b', '#7aa2f7'] },
    { id: 'everforest', name: t('settings.appearance.everforestTheme'), palette: ['#2d353b', '#343f44', '#a7c080'] },
    { id: 'dracula', name: t('settings.appearance.draculaTheme'), palette: ['#282a36', '#44475a', '#bd93f9'] },
    { id: 'retrowave', name: t('settings.appearance.retrowaveTheme'), palette: ['#140522', '#24103d', '#d746ff'] },
    { id: 'catppuccin', name: t('settings.appearance.catppuccinTheme'), palette: ['#1e1e2e', '#313244', '#f5c2e7'] },
    { id: 'github-dark', name: t('settings.appearance.githubDarkTheme'), palette: ['#0d1117', '#30363d', '#58a6ff'] },
    { id: 'solarized-dark', name: t('settings.appearance.solarizedDarkTheme'), palette: ['#002b36', '#073642', '#2aa198'] },
    { id: 'one-dark', name: t('settings.appearance.oneDarkTheme'), palette: ['#282c34', '#3e4451', '#61afef'] },
    { id: 'breeze-dark', name: t('settings.appearance.breezeDarkTheme'), palette: ['#202326', '#141618', '#3daee9'] },
  ]), [t]);

  const stepLabels = useMemo(() => [
    t('wizard.steps.welcome'),
    t('wizard.steps.language'),
    t('wizard.steps.api'),
    t('wizard.steps.appearance'),
    t('wizard.steps.region'),
  ], [t]);

  const isSteamKeyValid = /^[a-fA-F0-9]{32}$/.test(steamApiKey.trim());
  const isHydraKeyDetected = Boolean(hydraToken);
  const canGoNext = step !== 3 || (selectedApi === 'steam' ? isSteamKeyValid : isHydraKeyDetected);
  const isLastStep = step === 5;
  const progressPercent = (step / STEP_IDS.length) * 100;
  const sampleDate = useMemo(() => new Date('2026-12-31T23:59:00'), []);

  const dateOptions: { value: DateFormat; label: string }[] = [
    { value: 'DD/MM/YYYY', label: '31/12/2026' },
    { value: 'MM/DD/YYYY', label: '12/31/2026' },
    { value: 'YYYY-MM-DD', label: '2026-12-31' },
  ];

  const timeOptions: { value: TimeFormat; label: string }[] = [
    { value: '24h', label: '23:59' },
    { value: '12h', label: '11:59 PM' },
  ];

  const nextStep = () => {
    const idx = STEP_IDS.indexOf(step);
    if (idx < STEP_IDS.length - 1) setStep(STEP_IDS[idx + 1]);
  };

  const prevStep = () => {
    const idx = STEP_IDS.indexOf(step);
    if (idx > 0) setStep(STEP_IDS[idx - 1]);
  };

  const handleFinish = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      if (isLinux && winePrefixPath.trim()) {
        await setWinePrefixPath(winePrefixPath.trim());
      }

      await saveSettings({
        language,
        theme,
        dateFormat,
        timeFormat,
        selectedApi,
        steamApiKey,
        steamIntegrationEnabled: selectedApi === 'steam' ? steamIntegrationEnabled : false,
        winePrefixPath: isLinux ? winePrefixPath.trim() : undefined,
        wizardCompleted: true,
      });
      onFinish();
    } catch (error) {
      console.error('Error saving initial settings:', error);
      onFinish();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={cn(
        'fixed inset-0 overflow-hidden flex flex-col bg-chrome text-foreground select-none',
        !isWindowMaximized && 'rounded-xl border-[0.5px] border-border',
      )}
      style={{
        backgroundImage: 'var(--bg-gradient, none)',
        backgroundAttachment: 'fixed',
        backgroundSize: 'cover',
      }}
    >
      <WindowResizeHandles />
      <TitleBar />

      <div className="relative flex-1 min-h-0 flex flex-col bg-panel rounded-(--radius-panel) border-[0.5px] border-border mx-2 mb-2 mt-0 overflow-hidden">
        <DitherBackground intensity={step === 1 ? 0.85 : 0.3} themeKey={theme} />

        {/* Top stepper */}
      <header className="relative z-10 w-full max-w-3xl mx-auto px-6 pt-6 pb-4 shrink-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 min-w-0">
            {STEP_IDS.map((id) => {
              const isCurrent = id === step;
              const isCompleted = id < step;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => isCompleted && setStep(id)}
                  disabled={!isCompleted}
                  className={cn(
                    'h-7 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors duration-150',
                    isCurrent && 'bg-secondary text-foreground',
                    isCompleted && 'text-muted-foreground-1 hover:text-foreground hover:bg-secondary/60 cursor-pointer',
                    !isCurrent && !isCompleted && 'text-muted-foreground-2/60 cursor-default',
                  )}
                >
                  <span
                    className={cn(
                      'size-4 rounded-full text-[10px] font-semibold flex items-center justify-center shrink-0',
                      isCurrent && 'bg-primary text-primary-foreground',
                      isCompleted && 'bg-emerald-500/20 text-emerald-500',
                      !isCurrent && !isCompleted && 'bg-muted text-muted-foreground-2',
                    )}
                  >
                    {isCompleted ? <CheckIcon className="size-2.5" /> : id}
                  </span>
                  <span className="hidden sm:inline truncate">{stepLabels[id - 1]}</span>
                </button>
              );
            })}
          </div>
          <span className="text-xs font-medium text-muted-foreground-2 tabular-nums shrink-0">
            {step} / {STEP_IDS.length}
          </span>
        </div>

        <div className="h-1 w-full rounded-full bg-secondary overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {/* Main step body */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col">
        <div className="w-full max-w-3xl mx-auto px-6 py-4 my-auto">
          {step === 1 && (
            <section className="flex flex-col items-center text-center py-6">
              <img
                src={appLogoUrl}
                alt="Project HAM"
                className="size-24 sm:size-28 object-contain mb-5 drop-shadow-sm"
              />

              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground max-w-xl">
                {t('wizard.welcomeTitle')}
              </h1>
              <p className="mt-2.5 text-sm text-muted-foreground-1 leading-relaxed max-w-md">
                {t('wizard.welcomeDesc')}
              </p>

              <div className="mt-8 w-full rounded-(--radius-card) bg-card/85 backdrop-blur-md border-[0.5px] border-border-1 shadow-card grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border-1 text-left">
                {[
                  {
                    icon: Trophy,
                    title: t('wizard.highlights.unifiedTitle'),
                    desc: t('wizard.highlights.unifiedDesc'),
                  },
                  {
                    icon: Archive,
                    title: t('wizard.highlights.backupTitle'),
                    desc: t('wizard.highlights.backupDesc'),
                  },
                  {
                    icon: ShieldCheck,
                    title: t('wizard.highlights.privacyTitle'),
                    desc: t('wizard.highlights.privacyDesc'),
                  },
                ].map(({ icon: Icon, title, desc }) => (
                  <div key={title} className="p-4 flex flex-col gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="size-7 rounded-md bg-secondary/90 flex items-center justify-center text-foreground shrink-0">
                        <Icon className="size-3.5" />
                      </div>
                      <p className="text-xs font-medium text-foreground leading-snug">{title}</p>
                    </div>
                    <p className="text-xs text-muted-foreground-2 leading-relaxed">
                      {desc}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-5 py-2">
              <div className="space-y-1">
                <h2 className="text-lg font-medium text-foreground">{t('wizard.selectLanguage')}</h2>
                <p className="text-sm text-muted-foreground-2">{t('wizard.steps.language')}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {LANGUAGES.map((langOption) => (
                  <LanguageOption
                    key={langOption.id}
                    name={langOption.name}
                    countryCode={langOption.countryCode}
                    selected={language === langOption.id}
                    onSelect={() => setLanguage(langOption.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="space-y-5 py-2">
              <div className="space-y-1">
                <h2 className="text-lg font-medium text-foreground">{t('wizard.achievementSource')}</h2>
                <p className="text-sm text-muted-foreground-2">{t('wizard.steps.api')}</p>
              </div>

              <OptionCardGrid columns={2}>
                <OptionCard
                  selected={selectedApi === 'hydra'}
                  onSelect={() => setSelectedApi('hydra')}
                  icon={<HydraIcon className="size-6" />}
                  title={t('settings.api.hydraApi')}
                  description={t('settings.api.hydraDescription')}
                />
                <OptionCard
                  selected={selectedApi === 'steam'}
                  onSelect={() => setSelectedApi('steam')}
                  icon={<SteamBrandIcon className="size-6" />}
                  title={t('settings.api.steamApi')}
                  description={t('settings.api.steamDescription')}
                />
              </OptionCardGrid>

              {selectedApi === 'hydra' && (
                <SettingsPanel>
                  <SettingsRow
                    label={t('settings.api.hydraKeyTitle')}
                    description={
                      isHydraKeyDetected
                        ? t('settings.api.hydraKeyDescription')
                        : t('settings.api.hydraKeyHelp')
                    }
                  >
                    <div className="flex items-center gap-2">
                      <StatusBadge variant={isHydraKeyDetected ? 'success' : 'warning'}>
                        {isHydraKeyDetected
                          ? t('settings.api.hydraKeyDetected')
                          : t('settings.api.hydraKeyNotDetected')}
                      </StatusBadge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={checkHydraToken}
                        disabled={isCheckingHydra}
                        className="gap-1.5"
                      >
                        <RefreshCw className={`size-3.5 ${isCheckingHydra ? 'animate-spin' : ''}`} />
                        {t('settings.api.recheck')}
                      </Button>
                    </div>
                  </SettingsRow>
                </SettingsPanel>
              )}

              {selectedApi === 'steam' && (
                <SettingsPanel>
                  <div className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-foreground">{t('wizard.securityAccessKey')}</p>
                        <p className="text-xs text-muted-foreground-2 mt-0.5">{t('wizard.localStorageOnly')}</p>
                      </div>
                      <StatusBadge variant={isSteamKeyValid ? 'success' : 'warning'}>
                        {isSteamKeyValid
                          ? t('settings.api.steamKeyValid')
                          : t('settings.api.steamKeyMissing')}
                      </StatusBadge>
                    </div>
                    <div className="relative">
                      <Input
                        type={showSteamKey ? 'text' : 'password'}
                        value={steamApiKey}
                        onChange={(e) => setSteamApiKey(e.target.value)}
                        placeholder={t('wizard.pasteApiKey')}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSteamKey((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground-2 hover:text-foreground transition-colors cursor-pointer"
                      >
                        {showSteamKey ? (
                          <VisibilityOffIcon className="size-4" />
                        ) : (
                          <VisibilityIcon className="size-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <SettingsToggleRow
                    label={t('wizard.enableSteamIntegration')}
                    checked={steamIntegrationEnabled}
                    onCheckedChange={setSteamIntegrationEnabled}
                  />
                </SettingsPanel>
              )}

              {!canGoNext && (
                <p className="text-xs text-amber-500">
                  {t('wizard.apiKeyRequiredHint')}
                </p>
              )}
            </section>
          )}

          {step === 4 && (
            <section className="space-y-5 py-2">
              <div className="space-y-1">
                <h2 className="text-lg font-medium text-foreground">{t('wizard.visualStyle')}</h2>
                <p className="text-sm text-muted-foreground-2">{t('wizard.steps.appearance')}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {themes.map((themeOption) => (
                  <ThemeSwatch
                    key={themeOption.id}
                    name={themeOption.name}
                    colors={themeOption.palette}
                    selected={theme === themeOption.id}
                    onSelect={() => setTheme(themeOption.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {step === 5 && (
            <section className="space-y-5 py-2">
              <div className="space-y-1">
                <h2 className="text-lg font-medium text-foreground">{t('wizard.regionalFormats')}</h2>
                <p className="text-sm text-muted-foreground-2">{t('wizard.steps.region')}</p>
              </div>

              <SettingsPanel>
                <SettingsRow label={t('wizard.datePreference')}>
                  <SegmentedControl
                    value={dateFormat}
                    options={dateOptions}
                    onChange={setDateFormat}
                  />
                </SettingsRow>
                <SettingsRow label={t('wizard.timeSystem')}>
                  <SegmentedControl
                    value={timeFormat}
                    options={timeOptions}
                    onChange={setTimeFormat}
                  />
                </SettingsRow>
                <div className="px-4 py-3 bg-secondary/40 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground-2 tabular-nums">
                    {sampleDate.toLocaleDateString(language, {
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                    })}
                  </span>
                  <span className="text-foreground font-medium tabular-nums">
                    {sampleDate.toLocaleTimeString(language, {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: timeFormat === '12h',
                    })}
                  </span>
                </div>
              </SettingsPanel>

              {isLinux && (
                <SettingsPanel>
                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <FolderIcon className="size-4 text-muted-foreground-1" />
                      <p className="text-sm font-medium text-foreground">{t('wizard.winePrefixTitle')}</p>
                    </div>
                    <p className="text-xs text-muted-foreground-2 leading-relaxed">
                      {t('settings.monitored.winePrefixDescription')}
                    </p>
                    <Input
                      value={winePrefixPath}
                      onChange={(e) => setWinePrefixPathLocal(e.target.value)}
                      placeholder={t('settings.monitored.winePrefixPlaceholder')}
                    />
                  </div>
                </SettingsPanel>
              )}
            </section>
          )}
        </div>
      </main>

      {/* Footer navigation */}
      <footer className="relative z-10 w-full max-w-3xl mx-auto px-6 py-5 border-t-[0.5px] border-border-1 flex items-center justify-between gap-4 shrink-0">
        <Button
          type="button"
          variant="ghost"
          onClick={prevStep}
          disabled={step === 1}
          className="gap-1.5"
        >
          <ChevronLeftIcon className="size-4" />
          {t('wizard.goBack')}
        </Button>

        {!isLastStep ? (
          <Button type="button" onClick={nextStep} disabled={!canGoNext} className="gap-1.5">
            {t('wizard.continue')}
            <ArrowRightIcon className="size-4" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={handleFinish}
            disabled={isSaving}
            className="gap-1.5"
          >
            {isSaving ? t('settings.monitored.savingPrefix') : t('wizard.completeSetup')}
            <CheckIcon className="size-4" />
          </Button>
        )}
      </footer>
      </div>
    </div>
  );
};

export default SetupWizard;
