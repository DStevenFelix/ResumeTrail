<p align="center">
  <img src="docs/mark.svg" alt="" width="64" height="64">
</p>

<h1 align="center">ResumeTrail</h1>

<p align="center">Save the tabs you need, leave a note, and pick up where you left off.</p>
<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center">
  <img width="31%" src="docs/home-en.png" alt="Chrome side panel showing open tabs and three recent workspaces">
  &nbsp;
  <img width="31%" src="docs/checkpoint-en.png" alt="Checkpoint history, a progress note, and saved pages">
  &nbsp;
  <img width="31%" src="docs/restore-en.png" alt="A five-tab restore in dark mode">
</p>

ResumeTrail is a Chrome side panel for work that spans more than one sitting. A **workspace** holds a task. Each **checkpoint** keeps its own list of pages and your progress at that moment. Save another checkpoint tomorrow and you can still reopen today’s set.

Quick Save, search, and restore work locally without an account or model. English and Simplified Chinese are built in. The panel follows your browser language and system appearance. Use the language menu at the top to override the default.

## Install

**From a packaged build** · Extract the Chrome ZIP into a permanent folder. On GitHub, builds from the **Verify** workflow appear under the run’s **Artifacts** section as `ResumeTrail-Chrome`. If the artifact contains a second ZIP, extract it as well.

**From source** · Use Node.js 24 and pnpm 11.25.0. Run these commands from the project root.

```sh
pnpm install --frozen-lockfile
pnpm build
```

1. Open `chrome://extensions` and enable **Developer mode**.
2. Select **Load unpacked** and choose the folder containing `manifest.json`. For a source build, use `.output/chrome-mv3`.
3. Pin **ResumeTrail** to the toolbar and click its icon.

Keep the folder in place. To update, replace the files there and click **Reload** on the extension. Export a backup before changing the installation path or removing the extension.

## Try a task

Suppose you are investigating how Chrome groups tabs. You have the API reference, a test case, and an unrelated article open.

1. Choose **Quick Save**, uncheck the article, and name the workspace *Tab grouping*.
2. Leave a note such as “One window works. Test a second window next.” Save the checkpoint. Your open tabs stay in place.
3. After the next session, choose **Add checkpoint** in that workspace. Use **Checkpoint history** to inspect either version.
4. Choose **Resume** to reopen the pages. The result shows how many opened, how many duplicates were skipped, and which URLs failed.

By default, ResumeTrail scans the current window and restores to a new window. It saves URLs and pin state. Scroll positions, forms, logins, and exact multi-window layouts are outside the snapshot. A successful open means Chrome created the tab. The site may still require sign-in or be unavailable.

## Optional AI tools

Open **Settings** and enter the base URL of a Chat Completions-compatible endpoint, a model name, and a key if required. Include the API version path, for example `http://127.0.0.1:11434/v1`. The extension appends `/chat/completions`. Save settings, then select **Test connection**.

| Action | What happens |
| --- | --- |
| AI Organize | Review suggested workspaces, move pages between them, and optionally create native Chrome tab groups. |
| Smart Save | Prepare a single checkpoint from the scan or highlighted tabs. |
| Command | Ask to organize, save a topic, resume a task, or save before switching. Try “Save the React tabs, then resume my browser tests.” |
| Regenerate | Update suggested next steps while keeping your own note intact. |

Start with **Review first**. A model can propose a plan, but the extension validates it and performs the writes. Closing tabs, deleting records, and replacing a backup require separate confirmation even in Auto mode. Group undo is best effort and lasts for the current panel session.

**Model quality matters.** In a local [evaluation](docs/model-evaluation.md), Qwen 2.5 0.5B returned valid plans but separated every page into its own workspace. Check a representative session before enabling Auto.

## Privacy and backups

Workspace data stays in this Chrome profile. Model requests require consent. Titles, paths, notes, and approved excerpts can contain sensitive information. The API key is stored locally **in plain text**. Backups omit the key but include saved URLs, notes, and activity.

Use **Settings → Data** to export JSON. Merge keeps existing records with the same IDs. Replace overwrites the current library after confirmation. See [Privacy](PRIVACY.md) and [Security](SECURITY.md) for permissions, data flow, and reporting guidance.

## Troubleshooting

- **Quick Save is unavailable.** Open a normal HTTP or HTTPS page. Internal Chrome pages, incognito windows, and excluded domains are skipped.
- **Ollama returns 403.** Check the extension ID at `chrome://extensions`. Allow its exact `chrome-extension://<ID>` origin in the Ollama process using [OLLAMA_ORIGINS](https://docs.ollama.com/faq), then restart that service.
- **The model is offline or returns an invalid plan.** Use Quick Save. Inspect **Activity** for the call status, elapsed time, and token usage.
- **A saved link opens the wrong view.** Check whether stripping query parameters was enabled when the checkpoint was saved.

## Development

The extension uses Manifest V3, WXT, React, TypeScript, Dexie, MiniSearch, and Zod. The manifest declares Chrome 121 as the minimum. Local automation was run with Chrome for Testing on macOS. See [development and testing](CONTRIBUTING.md) for commands, architecture, and the test environment.

[简体中文](README.zh-CN.md) · [Changes](CHANGELOG.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md)
