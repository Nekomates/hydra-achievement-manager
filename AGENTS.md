# AGENTS.md — Project HAM (Hydra Achievement Manager)

Guia de referência para agentes e contribuidores trabalharem neste repositório com consistência, segurança e alinhamento ao design system e à arquitetura do projeto.

---

## 1. Visão Geral do Projeto

**Project HAM** é um aplicativo desktop **Tauri v2** para gerenciar, monitorar, desbloquear, fazer backup e exportar conquistas de jogos das fontes **Hydra**, **Steam** e **RetroAchievements**, além de emuladores/crackers locais.

- **Frontend**: React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Base UI / shadcn (`src/`)
- **Backend**: Rust + Tauri v2 (`src-tauri/`)
- **Gerenciador de pacotes preferido**: `bun` (scripts também compatíveis com `npm`)
- **Licença**: GPL-3.0 (`LICENSE`)

---

## 2. Estrutura do Repositório

```text
hydra-achievement-manager/
├── .github/workflows/release.yml   # Pipeline de release (Windows + Linux .deb/.rpm)
├── assets/                         # Ícones, logo.svg, preview.png
├── scripts/sync-version.js         # Sincroniza src-tauri/version.json -> package.json, tauri.conf.json, Cargo.toml
├── src/
│   ├── App.tsx                     # Shell principal da janela, roteamento de views e modais globais
│   ├── tauri-api.ts                # Ponte tipada invoke/events com o backend Rust (+ shim electronAPI)
│   ├── types.ts                    # Tipos compartilhados (SteamSearchResult, Achievement, ApiSource, etc.)
│   ├── index.css                   # Tokens CSS de temas (13 temas) e utilitários globais
│   ├── contexts/
│   │   ├── MonitoredAchievementsContext.tsx  # Estado unificado Hydra + Steam, jogos recentes e contadores
│   │   ├── ThemeContext.tsx        # Tema ativo, formatos de data/hora, preferências da sidebar
│   │   └── I18nContext.tsx         # Internacionalização (fallback em en-US)
│   ├── pages/
│   │   ├── Games.tsx               # Página Jogos (Hydra + Steam + RetroAchievements, filtros e ordenação)
│   │   ├── Library.tsx             # Biblioteca completa Steam / Hydra / RetroAchievements
│   │   ├── Achievements.tsx        # Lista e gerenciamento de conquistas de um jogo
│   │   ├── Export.tsx              # Página de exportação com progresso em tempo real e DitherBackground
│   │   └── InitialWizard.tsx       # Wizard inicial (5 etapas) com DitherBackground e validação de API
│   ├── components/
│   │   ├── Sidebar.tsx             # Navegação principal + lista de Jogos Recentes com ícones de fonte
│   │   ├── TitleBar.tsx            # Barra de título customizada + ações injetadas via portal
│   │   ├── GameCard.tsx            # Card padrão de jogo (capa, logo, fonte, progresso)
│   │   ├── DitherBackground.tsx    # Canvas animado com dithering ordenado Bayer 8x8 adaptativo ao tema
│   │   ├── UnlockModal.tsx         # Modal de desbloqueio em 2 colunas (modos current/random/custom)
│   │   ├── SearchContent.tsx       # Busca unificada Steam/Hydra e RetroAchievements
│   │   ├── SettingsView.tsx        # Container de configurações
│   │   ├── settings/               # Painéis individuais (Api, Appearance, Backup, Connections, Debug, etc.)
│   │   │   └── shared.tsx          # Primitivos reutilizáveis (SettingsPanel, SettingsRow, OptionCard, StatusBadge...)
│   │   └── ui/                     # Componentes base shadcn/Base UI (button, input, dialog, select, etc.)
│   └── locales/                    # Traduções em 10 idiomas (pt-BR.json, en-US.json, ...)
└── src-tauri/
    ├── version.json                # Fonte única de verdade da versão (`version` e `versionDateTag`)
    ├── tauri.conf.json             # Configuração Tauri v2 (janela sem decorações, transparente, bundle all)
    ├── Cargo.toml / Cargo.lock
    └── src/
        ├── commands/               # Comandos Tauri (`achievements.rs`, `steam.rs`, `connections.rs`, `backup.rs`, etc.)
        ├── integrations/
        │   ├── hydra/              # API Hydra, leitura do hydra-db e tokens de autenticação
        │   ├── steam/              # Steamworks client, leitura de .acf, Steam Web API e monitor
        │   └── retro_achievements/ # Cliente RetroAchievements
        ├── models/mod.rs           # Structs serializadas para o frontend
        └── utils/                  # `exporter.rs` (download paralelo), `cache.rs`, `settings.rs`, `secrets.rs`, `http.rs`
```

---

## 3. Convenções de UI e Design System

1. **Tokens semânticos**:
   - Janela externa (quando não maximizada): `bg-chrome rounded-xl border-[0.5px] border-border` + `backgroundImage: var(--bg-gradient, none)`.
   - Painel principal de conteúdo: `bg-panel rounded-(--radius-panel) border-[0.5px] border-border`.
   - Cards e superfícies: `bg-card rounded-(--radius-card) shadow-card` (evitar bordas pesadas desnecessárias; usar `border-[0.5px] border-border-1` quando precisar de contorno sutil).
   - Inputs: `bg-input` (consistente com os painéis/cards de fundo).
2. **Reuso de componentes**:
   - Sempre reutilize os componentes de [src/components/settings/shared.tsx](src/components/settings/shared.tsx) (`SettingsPage`, `SettingsSection`, `SettingsPanel`, `SettingsRow`, `SettingsToggleRow`, `OptionCard`, `OptionCardGrid`, `ThemeSwatch`, `LanguageOption`, `SegmentedControl`, `StatusBadge`) e `@/components/ui/*`.
3. **Tipografia**:
   - **Não** usar CSS `uppercase` nem rótulos em CAIXA ALTA, salvo pedido explícito do usuário.
   - Use `tabular-nums` em contadores, datas, porcentagens e horários.
4. **Dithering (`DitherBackground.tsx`)**:
   - Renderiza dithering ordenado Bayer 8×8 em `<canvas>` usando `--primary` e `--foreground` do tema ativo.
   - Utilizado no `InitialWizard.tsx` (intensidade `0.85` consistente em todas as etapas) e `Export.tsx` (`0.85` atrás de card `bg-card/85 backdrop-blur-md`).

---

## 4. Regras de Integração e Dados

- **Hydra API**:
  - Requer token de sessão do Hydra Launcher (`get_hydra_access_token` em `connections.rs`).
  - `ApiSettings.tsx` e `InitialWizard.tsx` verificam a presença do token e exibem `StatusBadge`. No wizard, o avanço na etapa de API é bloqueado se a fonte escolhida não tiver chave/token válido.
- **Steam**:
  - Chave da Steam Web API tem 32 caracteres hexadecimais (`/^[a-fA-F0-9]{32}$/`), armazenada de forma segura via `secrets.rs` (keyring do SO).
  - `get_steam_games` (`src-tauri/src/commands/steam.rs`) combina arquivos `.acf` locais (`steam_library.rs`) com `SteamWebApi::get_all_owned_games` quando `steamApiKey` + `steamId` estão disponíveis, ordenando por `rtime_last_played` decrescente antes de buscar contadores.
  - Em `MonitoredAchievementsContext.tsx`, timestamps podem chegar em segundos Unix (Hydra / `rtimeLastPlayed`) ou milissegundos (`Date`). Sempre normalize usando `toEpochMs` (`val > 1e12 ? val : val * 1000`).
  - Carregamento Steam no contexto é ativado quando `steamIntegrationEnabled`, `steamId`, `steamApiKey` ou `steamDisclaimerAccepted` está presente.
- **Exportação**:
  - `AchievementExporter` (`src-tauri/src/utils/exporter.rs`) suporta `selectedApi == "steam"` com fallback entre `HydraApi` e `SteamWebApi`, baixando ícones e gerando versões em escala de cinza em paralelo (lotes de 8).
  - Cancelar o seletor de pasta em `export_achievements` retorna `cancelled: true` e não ativa cooldown.
- **Debug / Wizard**:
  - "Run Wizard" em `DebugSettings.tsx` dispara o evento `open-onboarding-wizard` para abrir o wizard imediatamente sem encerrar o processo (`exit(0)`).

---

## 5. Comandos de Desenvolvimento e Verificação

Sempre valide alterações no código antes de concluir:

```bash
# Instalar dependências
bun install

# Desenvolvimento (Vite + Tauri)
bun run tauri:dev

# Verificar build do frontend (obrigatório após editar src/)
bun run build
# ou: npm run build

# Verificar compilação Rust (obrigatório após editar src-tauri/src/)
cargo check --manifest-path src-tauri/Cargo.toml

# Sincronizar versão a partir de src-tauri/version.json
bun run sync-version
```

---

## 6. Versionamento, Releases e GitHub Actions

- **Fonte da versão**: [src-tauri/version.json](src-tauri/version.json) contém `version` (ex.: `"1.0.7"`) e `versionDateTag` (formato `vYYYYMMDD`, ex.: `"v20261201"`).
- Sempre que atualizar a versão, rode `bun run sync-version` para propagar para `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` e `src-tauri/Cargo.lock`.
- **Workflow de Release**: [.github/workflows/release.yml](.github/workflows/release.yml) compila em paralelo para **Windows** (`nsis`, `msi`) e **Linux** (`deb`, `rpm`) usando `tauri-apps/tauri-action@v0`, gera a lista completa de commits no changelog com título igual à tag (ex.: `v1.0.7`) e publica a Release automaticamente após os dois builds concluírem.
- **Workflow de Dev Build**: [.github/workflows/dev-build.yml](.github/workflows/dev-build.yml) executa somente sob demanda (`workflow_dispatch`, com opções para Windows e/ou Linux) para gerar builds de teste (`.exe`, `.msi`, `.deb`, `.rpm`) como **Artifacts** do GitHub Actions sem criar ou publicar Release.
- **Gatilhos**: `release.yml` roda apenas em push de tags `v*` ou execução manual; `dev-build.yml` roda apenas via `workflow_dispatch`. Nenhum dos dois roda em commits comuns na `main`.

> **Regra importante para agentes:** **NUNCA** crie tags (`git tag v*`), altere versão em `version.json`, dispare builds de release, dispare dev builds (`dev-build.yml`) ou dê `git push` para gerar release por conta própria — faça isso **somente quando o usuário pedir explicitamente**.

- **Git**:
  - Prefira commits atômicos e organizados no padrão Conventional Commits em português (ex.: `feat(ui): ...`, `fix(steam): ...`, `docs(readme): ...`).
  - Nunca commite arquivos locais de ferramenta como `.commandcode/`.
