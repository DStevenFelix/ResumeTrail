<div align="center">
  <img src="docs/mark.svg" alt="ResumeTrail" width="56" height="56" />
  <h1>ResumeTrail</h1>
  <p>在 Chrome 侧边栏按任务保存标签页、检查点历史与工作进度的本地优先浏览器扩展。</p>

  <p>
    <a href="https://github.com/DStevenFelix/ResumeTrail/actions/workflows/ci.yml"><img src="https://github.com/DStevenFelix/ResumeTrail/actions/workflows/ci.yml/badge.svg" alt="Verify" /></a>
    <img src="https://img.shields.io/badge/version-0.1.0-2563eb" alt="Version 0.1.0" />
    <img src="https://img.shields.io/badge/Chrome-121%2B%20%C2%B7%20MV3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome 121+ MV3" />
  </p>

  <p>
    <a href="README.md">English</a> · <strong>简体中文</strong> · <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/ResumeTrail-0.1.0-Chrome.zip">下载 Chrome 扩展包 (v0.1.0)</a> · <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/demo-zh-CN.mp4">12 秒操作演示 (MP4)</a>
  </p>
</div>

ResumeTrail 运行在 Chrome 浏览器的右侧边栏中，用来解决多任务切换时“存了一堆网页却忘了当时看到哪”的问题。切换工作前，可以把当前窗口相关的标签页保存为一个工作区，顺手写一句当前进度；下次回来时搜索工作区名称、网页标题或当时的备注，就能一键把整组页面恢复出来。

所有工作区、网页快照和备注都保存在本机浏览器的 IndexedDB 中，无需注册账号，也没有云端同步。如果你希望自动归类打开的网页，也可以按需接入本机 Ollama 或任意兼容 OpenAI 格式的模型接口。

<p align="center">
  <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/demo-zh-CN.mp4">
    <img src="docs/demo-zh-CN.gif" alt="在 Chrome 侧栏保存论文、代码仓库和进展笔记，再一键恢复两个标签页" width="100%" />
  </a>
</p>

## 功能特性

- **按任务管理工作区与历史版本** — 不再把所有网页堆进扁平书签夹。同一项任务可以随时追加新的检查点，也可以在下拉菜单里切回任意一次历史快照。
- **进度备注与全文搜索** — 每次保存标签页时可以记下当前进展或下一步计划。内置 MiniSearch 检索，支持按工作区名、备注内容、网页标题、域名以及 `今天` / `昨天` 快速查找。
- **一键恢复与重复过滤** — 支持在新窗口（默认）或当前窗口批量恢复已保存的标签页，保留固定标签（Pin）状态，并自动跳过已经打开的相同网址。
- **原生侧边栏与双语界面** — 针对 Chrome 窄侧边栏（`320px` 起）设计，右上角可随时切换简体中文与英文，自动跟随系统浅色 / 深色外观。
- **可选接入本地或自有模型** — 支持连接本地 Ollama 或兼容 OpenAI Chat Completions 的接口，对当前标签页做智能分组、创建原生 Chrome 标签组或执行自然语言指令；默认先审阅再执行。
- **本地存储与 JSON 导入导出** — 数据完全留在当前 Chrome 用户配置目录内，支持导出 JSON 本地备份，提供合并导入与覆盖导入两种恢复方式。

## 安装方式

### 方式一：直接加载构建包

1. 下载 [`ResumeTrail-0.1.0-Chrome.zip`](https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/ResumeTrail-0.1.0-Chrome.zip)，解压到电脑上一个长期保留的本地文件夹（安装后请勿移动或删除该目录）。
2. 在桌面版 Chrome（`121` 及以上版本）地址栏输入 `chrome://extensions`，打开右上角的**开发者模式**。
3. 点击左上角**加载已解压的扩展程序**，选择解压后直接包含 `manifest.json` 的那个文件夹。
4. 点击 Chrome 地址栏右侧的拼图图标，将 **ResumeTrail** 固定到工具栏；点击扩展图标即可在右侧打开插件边栏。

> **升级提示：** 覆盖更新解压版之前，建议先在插件「设置 → 数据管理」中导出一次 JSON 备份，再将新版文件解压覆盖到原目录，并在 `chrome://extensions` 页面点击**重新加载**。

### 方式二：从源码构建

需要本地安装 [Node.js](https://nodejs.org/) `24+` 与 [pnpm](https://pnpm.io/)：

```bash
git clone https://github.com/DStevenFelix/ResumeTrail.git
cd ResumeTrail
pnpm install --frozen-lockfile
pnpm build
```

构建完成后，在 `chrome://extensions` 中点击**加载已解压的扩展程序**，选择项目下的 `.output/chrome-mv3` 目录即可。

## 使用说明

### 保存与恢复标签页

1. 点击 Chrome 右上角工具栏中的 **ResumeTrail** 图标打开右侧边栏，在「主页」点击**快速保存**。
2. 取消勾选不需要保存的页面，填写**工作区名称**和可选的进展备注，点击**保存检查点**（如果准备清空当前窗口，可勾选*保存后询问是否关闭这些标签*）。
3. 后续任务有新进展时，进入该工作区点击**保存新检查点**即可追加新版本，旧版本仍可在**检查点历史**中随时查看和恢复。
4. 切到边栏底部的「工作区」页即可搜索历史任务，点击**恢复**重新打开整组网页。如需改为在当前窗口直接恢复，可在「设置 → 默认行为」中调整。

### 配置可选的 AI 整理功能

不配置模型时即可完整使用手动保存、搜索和恢复功能。如需启用模型辅助整理：

1. 打开「设置」，填写兼容 Chat Completions 协议的接口地址（需包含版本路径，例如本地 Ollama 填 `http://127.0.0.1:11434/v1`）、模型名称及所需密钥。
2. 点击**保存设置**，再点击**测试连接**，并在浏览器弹出的站点访问提示中点击允许。
3. 回到「主页」后，可使用 **AI 整理**（自动聚类当前标签页并可选创建原生 Chrome 标签组）、**智能保存**，或直接在输入框用自然语言下达指令（例如：*“把刚看的论文和 GitHub 仓库存起来，然后打开文献阅读工作区”*）。

默认执行模式为**先审阅**：模型只负责提出分组草案，你可以改名、调整页面归属或直接取消，确认后才真正写入。关闭标签页、删除工作区与覆盖导入在任何模式下都需要单独确认。

<details>
<summary><strong>连接本地 Ollama 提示 HTTP 403？</strong></summary>

Ollama 默认会拦截来自浏览器扩展的跨域请求，需要把扩展来源加入环境变量：

1. 打开 `chrome://extensions` 复制 ResumeTrail 的扩展 ID。
2. 为运行 Ollama 的服务设置环境变量 `OLLAMA_ORIGINS="chrome-extension://<你的扩展ID>"`（参考 [Ollama 官方文档](https://docs.ollama.com/faq)）。
3. 重启 Ollama 服务后，重新点击**测试连接**即可。

</details>

## 界面预览

<p align="center">
  <img width="32%" src="docs/home-zh-CN.png" alt="主页：当前窗口标签与最近工作区" />
  &nbsp;
  <img width="32%" src="docs/checkpoint-zh-CN.png" alt="工作区详情：检查点历史与进度备注" />
  &nbsp;
  <img width="32%" src="docs/restore-zh-CN.png" alt="深色模式下恢复标签页" />
</p>

## 隐私与权限

- **默认纯本地运行：** 工作区、网页地址、进度备注和操作日志均存放在当前 Chrome 配置的 IndexedDB 中，不包含账号体系、统计上报或后台定时联网。
- **最小权限原则：** 扩展仅声明 `sidePanel`、`tabs`、`tabGroups`、`storage`、`unlimitedStorage` 和 `scripting`，**没有**预置任何默认网站访问权限；仅在你主动连接模型接口或批准提取页面正文时，按需申请对应站点的可选权限。
- **密钥与备份：** 模型 API 密钥以明文保存在本机 `chrome.storage.local`（限定受信任扩展上下文访问），导出 JSON 备份时会自动剔除密钥。卸载扩展前请先在「设置 → 数据管理」中导出备份。

详细权限用途与安全边界请参阅 [PRIVACY.md](PRIVACY.md) 与 [SECURITY.md](SECURITY.md)。

## 本地开发

```bash
pnpm dev          # 启动 WXT 开发监听模式
pnpm typecheck    # 生成扩展类型并执行 TypeScript 类型检查
pnpm lint         # 运行 ESLint 代码与模块依赖边界检查
pnpm test         # 运行单元测试与 IndexedDB 事务测试 (Vitest)
pnpm test:e2e     # 构建并在独立 Chromium 环境运行端到端测试 (Playwright)
pnpm zip          # 生成生产环境发布包至 .output/
```

技术栈基于 Chrome Manifest V3、[WXT](https://wxt.dev/)、React 19、TypeScript、[Dexie](https://dexie.org/)、[MiniSearch](https://lucaong.github.io/minisearch/) 与 [Zod](https://zod.dev/)。目录结构与测试规范详见 [CONTRIBUTING.md](CONTRIBUTING.md)，版本变更记录见 [CHANGELOG.md](CHANGELOG.md)。
