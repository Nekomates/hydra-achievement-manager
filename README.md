<div align="center">
  <img src="assets/logo.svg" alt="Project HAM Logo" width="96" height="96" />

  <h1>Project HAM</h1>
  <p>
    <strong>Hydra Achievement Manager</strong>: a modern desktop app to track, unlock, back up, and export game achievements across Hydra, Steam, Xbox Live, and RetroAchievements.
  </p>

  <p>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-GPLv3-blue?style=flat-square&logo=gnu&logoColor=white" alt="License: GPL v3" />
    </a>
    <a href="https://tauri.app/">
      <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    </a>
    <a href="https://www.rust-lang.org/">
      <img src="https://img.shields.io/badge/Rust-Stable-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
    </a>
    <a href="https://react.dev/">
      <img src="https://img.shields.io/badge/React-TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="React & TypeScript" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux-555555?style=flat-square" alt="Platform: Windows & Linux" />
  </p>

  <p>
    <a href="#features">Features</a> •
    <a href="#supported-sources">Supported Sources</a> •
    <a href="#getting-started">Getting Started</a> •
    <a href="#development">Development</a> •
    <a href="#contributing">Contributing</a>
  </p>

  <br />

  <p>
    <img src="assets/preview.png" alt="Project HAM Preview" width="840" />
  </p>
</div>

## Features

- **Unified Library & Recent Games:** View and track your Hydra, Steam (installed + recently played), Xbox Live, and RetroAchievements games in one interface with live progress counters.
- **Achievement Management & Unlocking:** Browse locked/unlocked achievements, toggle hidden achievements, and unlock with current, random, or custom timestamps (`12h` / `24h`).
- **Real-Time File Monitoring:** Automatically detects achievement updates across local game directories and Wine/Proton prefixes on Linux.
- **Parallel Export:** Export complete achievement packages (metadata, unlocked icons, and generated grayscale icons) to any folder with live progress tracking.
- **Backup & Restore (`.ham`):** Create portable backups of your achievement progress and settings, and restore them with conflict resolution preview.
- **Customizable Experience:** 13 built-in themes (Light, Dark, Nord, Gruvbox, Tokyo Night, Everforest, Dracula, Retrowave, Catppuccin, GitHub Dark, Solarized Dark, One Dark, Breeze Dark) and 10 languages.

## Supported Sources

| Source / Emulator | Integration |
| :--- | :--- |
| **Hydra Launcher** | Automatic token & library detection via `hydra-db` |
| **Steam** | `Steamworks` local integration & `Steam Web API` |
| **Xbox Live** | Microsoft OAuth / SISU or `XBL3.0` token, library sync, achievement reading & Title-based unlocking |
| **RetroAchievements** | Recent games, library & achievement sync |
| **Local / Emulators** | CODEX, RUNE, OnlineFix, Goldberg, GSE Saves, EMPRESS, RLD!, SKIDROW, CreamAPI, SmartSteamEmu, RLE, Razor1911, 3DM, FLT, `user_stats` |

## Getting Started

On first launch, the **Setup Wizard** guides you through:

1. **Language:** Choose from 10 supported UI languages.
2. **Achievement Source (API):**
   - **Hydra API:** Automatically detects your active Hydra Launcher session token.
   - **Steam API:** Accepts your personal 32-character Steam Web API key (stored locally in the OS keyring).
3. **Appearance & Region:** Pick your theme, date/time formats, and (on Linux) your Wine/Proton prefix root.

## Development

### Prerequisites

- [Bun](https://bun.sh/) (recommended) or [Node.js 18+](https://nodejs.org/)
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- [Tauri v2 system prerequisites](https://v2.tauri.app/start/prerequisites/) for Windows or Linux

### Run Locally

```bash
# Install dependencies
bun install

# Start the desktop app in development mode (Vite + Tauri)
bun run tauri:dev
```

### Build

```bash
# Build frontend assets (output: dist/)
bun run build

# Build production desktop bundles (output: src-tauri/target/release/bundle/)
bun run tauri:build
```

*(All scripts also work with `npm run <script>`.)*

## Contributing

Contributions are welcome!

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/your-feature`
3. Commit your changes using clear, descriptive messages
4. Push to your branch and open a Pull Request

## License

Project HAM is licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See [LICENSE](LICENSE) for full details.
