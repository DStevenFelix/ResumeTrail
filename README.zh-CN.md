<div align="center">
  <img src="docs/mark.svg" alt="" width="56" height="56" />
  <h1>ResumeTrail</h1>
  <p>把网页和下一步一起保存。退出 Chrome，明天从原处继续。</p>
  <p><a href="README.md">English</a> · <strong>简体中文</strong></p>
  <p>
    <a href="https://github.com/DStevenFelix/ResumeTrail/releases/latest/download/ResumeTrail-Chrome.zip"><img src="https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD%20Chrome%20%E6%89%A9%E5%B1%95-ZIP-3657cd?style=for-the-badge&amp;logo=googlechrome&amp;logoColor=white" alt="下载 Chrome 扩展 (ZIP)" /></a>
  </p>
  <p>macOS · Windows · Linux &nbsp; | &nbsp; Chrome 121+</p>
  <p>
    <a href="https://github.com/DStevenFelix/ResumeTrail/releases/latest">版本说明</a> · <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/demo-zh-CN.mp4">12 秒演示</a> · <a href="PRIVACY.md">隐私与权限</a>
  </p>
</div>

读论文时，你可能还开着代码仓库、翻译和视频。用 Chrome 侧栏里的「快速保存」选中论文和仓库，留一句“明天对照代码看训练过程”。下次打开 Chrome，点「恢复」，就能重新打开这两页，看到上次的笔记。

<p align="center">
  <a href="https://raw.githubusercontent.com/DStevenFelix/ResumeTrail/main/docs/demo-zh-CN.mp4">
    <img src="docs/demo-zh-CN.gif" alt="在 Chrome 侧栏保存论文、代码仓库和进展笔记，再一键恢复两个标签页" width="100%" />
  </a>
</p>

## 安装

**[下载 ResumeTrail-Chrome.zip](https://github.com/DStevenFelix/ResumeTrail/releases/latest/download/ResumeTrail-Chrome.zip)**。macOS、Windows 和 Linux 共用同一个包。无需 GitHub 账号、命令行或模型。

1. **解压**到一个以后会保留的文件夹。macOS 双击 ZIP，Windows 右键选「全部解压」，Linux 用文件管理器解压。
2. 在 Chrome 地址栏输入 `chrome://extensions`，打开右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择直接包含 `manifest.json` 的文件夹。选文件夹即可，不用拖入 ZIP。
4. 在 Chrome 工具栏点击拼图图标，固定 **ResumeTrail**。打开普通网页，再点扩展图标，右侧会列出当前窗口的网页。

> 如果提示找不到清单文件，打开解压目录再检查一层。请使用上面的扩展包，GitHub 的 **Source code** 和 **Code → Download ZIP** 是源码。

## 退出 Chrome 后怎么恢复？

**退出前先保存一次。** ResumeTrail 会保留你保存的检查点，退出时不会自动抓取所有窗口。

1. 在「主页」点「快速保存」，勾选需要的网页，填写工作区名称和可选的进展备注，点「保存检查点」。看到已保存的页面列表后，就可以退出 Chrome。
2. 重新打开 Chrome，使用原来的个人资料。点 ResumeTrail，在「最近工作区」点「恢复」。找不到时，进入「工作区」搜索名称、网页标题、域名或备注。
3. 默认在新窗口打开网页。演示中使用了当前窗口，可以在「设置」里关闭「新窗口恢复」。顶部提示会列出已打开、跳过的重复页和失败的数量。

同一个任务有新进展时，点「保存新检查点」。下次从「检查点历史」选中某一版，再点「恢复」，就能找回那一版的网页和备注。

| 保存的内容 | 需要重新处理的内容 |
| --- | --- |
| 网页地址、标题、固定状态、进展备注和检查点历史 | 滚动位置、未提交的表单、网站登录状态及多个窗口的精确布局 |

## 更新和备份

工作区保存在当前 Chrome 个人资料中，不会自动同步到其他设备。更新前在「设置 → 数据管理」导出 JSON。把新版解压到原目录，在 `chrome://extensions` 点「重新加载」。换电脑、移动文件夹或卸载前先备份。备份含网址和笔记，请妥善保管。

## 界面预览

<p align="center">
  <img width="32%" src="docs/home-zh-CN.png" alt="主页：当前窗口标签与最近工作区" />
  &nbsp;
  <img width="32%" src="docs/checkpoint-zh-CN.png" alt="工作区详情：检查点历史与进度备注" />
  &nbsp;
  <img width="32%" src="docs/restore-zh-CN.png" alt="深色模式下恢复标签页" />
</p>

## 配置可选的 AI 整理功能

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

## 隐私与权限

工作区和笔记保存在本地 IndexedDB 中。扩展默认没有任何网站的访问权限。连接模型或读取获准的页面摘录时会请求相应权限。使用模型前请检查将发送的内容，网址、标题和笔记可能含敏感信息。密钥以明文保存在本地，JSON 备份不含密钥。[隐私说明](PRIVACY.md) · [安全反馈](SECURITY.md)

## 本地开发

[![Verify](https://github.com/DStevenFelix/ResumeTrail/actions/workflows/ci.yml/badge.svg)](https://github.com/DStevenFelix/ResumeTrail/actions/workflows/ci.yml)

[GitHub Packages](https://github.com/DStevenFelix/ResumeTrail/pkgs/npm/resumetrail) 提供 `@dstevenfelix/resumetrail`，供需要预构建文件的开发者使用。包内的 `chrome/` 对应解压后的扩展。通过 npm 获取需要 GitHub 认证，直接安装请用 [Release ZIP](https://github.com/DStevenFelix/ResumeTrail/releases/latest/download/ResumeTrail-Chrome.zip)。

从源码构建需要 Node.js 24 和 pnpm 11.25.0。

```bash
git clone https://github.com/DStevenFelix/ResumeTrail.git
cd ResumeTrail
pnpm install --frozen-lockfile
pnpm build
```

构建完成后，在 `chrome://extensions` 中点击**加载已解压的扩展程序**，选择项目下的 `.output/chrome-mv3` 目录即可。

```bash
pnpm dev          # 启动 WXT 开发监听模式
pnpm typecheck    # 生成扩展类型并执行 TypeScript 类型检查
pnpm lint         # 运行 ESLint 代码与模块依赖边界检查
pnpm test         # 运行单元测试与 IndexedDB 事务测试 (Vitest)
pnpm test:e2e     # 构建并在独立 Chromium 环境运行端到端测试 (Playwright)
pnpm zip          # 生成生产环境发布包至 .output/
```

技术栈基于 Chrome Manifest V3、[WXT](https://wxt.dev/)、React 19、TypeScript、[Dexie](https://dexie.org/)、[MiniSearch](https://lucaong.github.io/minisearch/) 与 [Zod](https://zod.dev/)。目录结构与测试规范详见 [CONTRIBUTING.md](CONTRIBUTING.md)，版本变更记录见 [CHANGELOG.md](CHANGELOG.md)。
