<div align="center">
  <img src="docs/mark.svg" alt="" width="56" height="56" />
  <h1>ResumeTrail</h1>
  <p>Save your tabs and your next step. Quit Chrome and pick up where you left off.</p>
  <p><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>
  <p>
    <a href="https://github.com/DStevenFelix/ResumeTrail/releases/latest/download/ResumeTrail-Chrome.zip"><img src="https://img.shields.io/badge/Download_for_Chrome-ZIP-3657cd?style=for-the-badge&amp;logo=googlechrome&amp;logoColor=white" alt="Download for Chrome (ZIP)" /></a>
  </p>
  <p>macOS · Windows · Linux &nbsp; | &nbsp; Chrome 121+</p>
  <p>
    <a href="https://github.com/DStevenFelix/ResumeTrail/releases/latest">Releases</a> · <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/demo-en.mp4">13-second demo</a> · <a href="PRIVACY.md">Privacy</a>
  </p>
</div>

Reading a paper with the code, a translation and a video open? Keep the paper and the repo, leave a note like “Compare the training code tomorrow,” then close Chrome. **Resume** brings back those two tabs and the note in the side panel.

<p align="center">
  <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/demo-en.mp4">
    <img src="docs/demo-en.gif" alt="Save a paper and its GitHub repository with a note, then reopen both from the Chrome side panel" width="100%" />
  </a>
</p>

## Install

**[Download ResumeTrail-Chrome.zip](https://github.com/DStevenFelix/ResumeTrail/releases/latest/download/ResumeTrail-Chrome.zip)** for macOS, Windows or Linux. The same build runs on all three. No GitHub account, terminal or AI setup required.

1. **Extract the ZIP** into a folder you’ll keep. Double-click it on macOS, choose **Extract All** on Windows, or use the file manager on Linux.
2. Enter `chrome://extensions` in Chrome’s address bar and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that directly contains `manifest.json`. Leave the folder in place.
4. Open the puzzle-piece menu in Chrome’s toolbar and pin **ResumeTrail**. Visit a web page and click the extension icon to see your tabs in the side panel.

> **Missing manifest?** Look one folder deeper. Use the extension ZIP linked above. GitHub’s **Source code** and **Code → Download ZIP** contain the project source.

## Resume after quitting Chrome

**Save a checkpoint before you quit.** ResumeTrail keeps the pages you choose. It doesn’t automatically capture every window on exit.

1. From **Home**, click **Quick Save**. Select the tabs, name the workspace and optionally write a note. Click **Save checkpoint**. Once the saved pages appear, you can quit Chrome.
2. Reopen Chrome with the same profile. Click ResumeTrail, then **Resume** beside your task in **Recent spaces**. For older work, search **Spaces** by name, page title, domain or note.
3. By default, tabs open in a new window. To use the current window as shown in the demo, turn off **Resume in new window** in **Settings**. The notice counts opened tabs, skipped duplicates and failures.

As the task changes, use **Add checkpoint** in the same workspace. Select an earlier entry in **Checkpoint history** to see its note and reopen that set of pages.

| Saved with the checkpoint | Outside the snapshot |
| --- | --- |
| URLs, titles, pinned state, progress notes and previous checkpoints | Scroll position, unfinished forms, site logins and exact multi-window layouts |

## Updates and backups

Workspaces stay in this Chrome profile. They don’t sync across devices. Export JSON from **Settings → Data** before updating. Extract the new build into the same folder and click **Reload** at `chrome://extensions`. Back up before moving the folder, switching computers or uninstalling. Keep backups private because they include URLs and notes.

## Screenshots

<p align="center">
  <img width="32%" src="docs/home-en.png" alt="Home view showing current tabs and recent spaces" />
  &nbsp;
  <img width="32%" src="docs/checkpoint-en.png" alt="Workspace detail with checkpoint history and progress note" />
  &nbsp;
  <img width="32%" src="docs/restore-en.png" alt="Restoring tabs in dark mode" />
</p>

## Optional AI Tab Organization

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

## Privacy and permissions

Workspaces and notes live in IndexedDB. The extension starts without host access. It requests access when you connect a model or approve page excerpts. Review what you share with a model, including potentially sensitive URLs, titles and notes. API keys are stored locally in plain text and excluded from backups. [Privacy](PRIVACY.md) · [Security](SECURITY.md)

## Development

[![Verify](https://github.com/DStevenFelix/ResumeTrail/actions/workflows/ci.yml/badge.svg)](https://github.com/DStevenFelix/ResumeTrail/actions/workflows/ci.yml)

[GitHub Packages](https://github.com/DStevenFelix/ResumeTrail/pkgs/npm/resumetrail) distributes the unpacked extension under `chrome/` in `@dstevenfelix/resumetrail`. The npm registry requires GitHub authentication. For a browser install, use the [Release ZIP](https://github.com/DStevenFelix/ResumeTrail/releases/latest/download/ResumeTrail-Chrome.zip).

To build from source, use Node.js 24 and pnpm 11.25.0.

```bash
git clone https://github.com/DStevenFelix/ResumeTrail.git
cd ResumeTrail
pnpm install --frozen-lockfile
pnpm build
```

Then open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and choose `.output/chrome-mv3`.

```bash
pnpm dev          # Start WXT in watch mode
pnpm typecheck    # Generate WXT types and run tsc
pnpm lint         # Run ESLint across src, tests, and e2e
pnpm test         # Run unit and IndexedDB integration tests (Vitest)
pnpm test:e2e     # Build and run Chromium extension E2E suite (Playwright)
pnpm zip          # Package production ZIP in .output/
```

Built with Chrome Manifest V3, [WXT](https://wxt.dev/), React 19, TypeScript, [Dexie](https://dexie.org/), [MiniSearch](https://lucaong.github.io/minisearch/), and [Zod](https://zod.dev/). See [CONTRIBUTING.md](CONTRIBUTING.md) for architecture notes and testing guidelines, and [CHANGELOG.md](CHANGELOG.md) for release history.
