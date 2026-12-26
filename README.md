<div align="center">
  <img src="docs/mark.svg" alt="ResumeTrail" width="56" height="56" />
  <h1>ResumeTrail</h1>
  <p>A local-first Chrome side panel extension for saving task workspaces, checkpoint history, and progress notes.</p>

  <p>
    <a href="https://github.com/DStevenFelix/ResumeTrail/actions/workflows/ci.yml"><img src="https://github.com/DStevenFelix/ResumeTrail/actions/workflows/ci.yml/badge.svg" alt="Verify" /></a>
    <img src="https://img.shields.io/badge/version-0.1.0-2563eb" alt="Version 0.1.0" />
    <img src="https://img.shields.io/badge/Chrome-121%2B%20%C2%B7%20MV3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome 121+ MV3" />
  </p>

  <p>
    <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a> · <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/ResumeTrail-0.1.0-Chrome.zip">Download Chrome ZIP (v0.1.0)</a> · <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/demo-en.mp4">Watch the 13-second demo (MP4)</a>
  </p>
</div>

ResumeTrail lives in Chrome's side panel and helps you pause and resume multi-tab tasks without losing context. Stash a set of open tabs into a named workspace, jot down where you stopped, and search your notes or page titles later to reopen everything in one click.

All workspaces and snapshots stay locally in IndexedDB with no account or cloud service required. If you want automated tab clustering, you can connect a local Ollama instance or any OpenAI-compatible API endpoint.

<p align="center">
  <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/demo-en.mp4">
    <img src="docs/demo-en.gif" alt="Save a paper and its GitHub repository with a note, then reopen both from the Chrome side panel" width="100%" />
  </a>
</p>

## Features

- **Task Workspaces & Checkpoints** — Group tabs by task rather than flat bookmark lists. Append new checkpoints as your research evolves and switch back to any earlier snapshot from the history menu.
- **Progress Notes & Full-Text Search** — Attach a plain-text note to each checkpoint so you know what to pick up next. Search across workspace names, notes, page titles, and domains (including `today` and `yesterday` filters) via MiniSearch.
- **Clean Tab Restoration** — Reopen saved tabs in a new window (default) or the current window, preserve pinned tab states, and skip duplicate open URLs automatically.
- **Native Chrome Side Panel UI** — Built for narrow side-panel layouts (`320px` and wider), with instant English / Simplified Chinese switching and automatic system light/dark mode.
- **Optional Bring-Your-Own-Model AI** — Connect Ollama or an OpenAI Chat Completions-compatible endpoint to cluster open tabs into workspaces, create native Chrome tab groups, or run natural-language commands with a review step before applying changes.
- **Local Storage & JSON Backups** — Everything runs inside your local browser profile. Export workspaces to JSON for backup or migration, with both merge and replace import modes.

## Installation

### Option 1: Load the Prebuilt Extension

1. Download [`ResumeTrail-0.1.0-Chrome.zip`](https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/ResumeTrail-0.1.0-Chrome.zip) and extract it to a permanent folder on your computer. *(Keep this folder in place while the extension is installed.)*
2. Open `chrome://extensions` in desktop Chrome (`121+`) and enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the extracted folder that directly contains `manifest.json`.
4. Click the **Extensions** puzzle icon in Chrome's toolbar, pin **ResumeTrail**, and click its icon to open the side panel.

> **Updating unpacked builds:** Export a JSON backup in **Settings → Data** first, extract the new release into the same folder, and click **Reload** on `chrome://extensions`.

### Option 2: Build from Source

Requires [Node.js](https://nodejs.org/) `24+` and [pnpm](https://pnpm.io/).

```bash
git clone https://github.com/DStevenFelix/ResumeTrail.git
cd ResumeTrail
pnpm install --frozen-lockfile
pnpm build
```

Then open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and choose `.output/chrome-mv3`.

## Usage

### Saving and Restoring Workspaces

1. Open the side panel from Chrome's toolbar and click **Quick Save** on the **Home** tab.
2. Uncheck any tabs you want to leave out, enter a **Workspace name** and an optional progress note, and click **Save checkpoint** (check *Ask to close saved tabs* if you want to clear the window right after saving).
3. To save updated tabs to the same task later, open the workspace and click **Add checkpoint**. Use **Checkpoint history** to inspect or restore earlier snapshots.
4. Switch to **Spaces** in the bottom bar to search saved tasks and click **Resume** to reopen all tabs. You can toggle between restoring into a new window or the current window under **Settings → Defaults**.

### Optional AI Tab Organization

AI features are disabled until you configure an endpoint:

1. Open **Settings**, enter a Chat Completions-compatible **Base URL** (include the version path, e.g. `http://127.0.0.1:11434/v1` for local Ollama), **Model** name, and **API key** (if required).
2. Click **Save settings**, then **Test connection** and approve host access when Chrome prompts.
3. From **Home**, use **AI Organize** to group open tabs into suggested workspaces (and optionally native Chrome tab groups), **Smart Save** to capture a single workspace, or the command box for prompts like *"Save the arXiv paper and GitHub tabs, then open my reading list."*

By default, **Review first** mode lets you edit workspace names, move tabs across groups, or cancel before anything is written. Closing tabs, deleting workspaces, and replacing data always require confirmation.

<details>
<summary><strong>Using local Ollama? Fix HTTP 403 origin errors</strong></summary>

Ollama blocks requests from browser extensions unless the extension origin is explicitly allowed:

1. Copy the ResumeTrail extension ID from `chrome://extensions`.
2. Set `OLLAMA_ORIGINS="chrome-extension://<YOUR_EXTENSION_ID>"` in the environment running Ollama (see the [Ollama FAQ](https://docs.ollama.com/faq)).
3. Restart Ollama and click **Test connection** again.

</details>

## Screenshots

<p align="center">
  <img width="32%" src="docs/home-en.png" alt="Home view showing current tabs and recent spaces" />
  &nbsp;
  <img width="32%" src="docs/checkpoint-en.png" alt="Workspace detail with checkpoint history and progress note" />
  &nbsp;
  <img width="32%" src="docs/restore-en.png" alt="Restoring tabs in dark mode" />
</p>

## Privacy & Permissions

- **Local-only by default:** Workspaces, tab URLs, notes, and activity logs live in IndexedDB inside your active Chrome profile. There are no accounts, analytics, or background network calls.
- **Minimal host access:** The manifest requests `sidePanel`, `tabs`, `tabGroups`, `storage`, `unlimitedStorage`, and `scripting`, with **no** pre-authorized host permissions. Site permissions are requested on demand only when connecting a model endpoint or reading approved page excerpts.
- **Credentials & backups:** Model API keys are stored locally in `chrome.storage.local` (`TRUSTED_CONTEXTS`, plain text) and are excluded from exported JSON files. Export a backup in **Settings → Data** before uninstalling the extension.

For full permission and data-handling details, see [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

## Development

```bash
pnpm dev          # Start WXT in watch mode
pnpm typecheck    # Generate WXT types and run tsc
pnpm lint         # Run ESLint across src, tests, and e2e
pnpm test         # Run unit and IndexedDB integration tests (Vitest)
pnpm test:e2e     # Build and run Chromium extension E2E suite (Playwright)
pnpm zip          # Package production ZIP in .output/
```

Built with Chrome Manifest V3, [WXT](https://wxt.dev/), React 19, TypeScript, [Dexie](https://dexie.org/), [MiniSearch](https://lucaong.github.io/minisearch/), and [Zod](https://zod.dev/). See [CONTRIBUTING.md](CONTRIBUTING.md) for architecture notes and testing guidelines, and [CHANGELOG.md](CHANGELOG.md) for release history.
