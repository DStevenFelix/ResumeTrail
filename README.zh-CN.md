<p align="center">
  <img src="docs/mark.svg" alt="" width="64" height="64">
</p>

<h1 align="center">ResumeTrail</h1>

<p align="center">把网页和进展一起保存，下次打开就知道从哪里继续。</p>
<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>

<p align="center">
  <img width="31%" src="docs/home-zh-CN.png" alt="当前窗口的网页和最近工作区">
  &nbsp;
  <img width="31%" src="docs/checkpoint-zh-CN.png" alt="检查点历史、个人进展和已保存网页">
  &nbsp;
  <img width="31%" src="docs/restore-zh-CN.png" alt="深色模式下恢复五个标签页">
</p>

ResumeTrail 是一款面向桌面 Chrome 的侧栏扩展。每个**工作区**对应一项任务，每个**检查点**记录当时的网页和进展。今天做完调研，明天继续写代码，两个阶段的网页都能单独找回。

快速保存、搜索、恢复都在本地完成，无需账号或模型。界面默认跟随浏览器语言和系统明暗模式。侧栏右上角可以直接切换简体中文和英文。

## 安装

**使用安装包**　将 Chrome 扩展 ZIP 解压到固定目录。GitHub 上的构建包位于 **Actions → Verify → 对应运行记录 → Artifacts → ResumeTrail-Chrome**。下载后如有内层 ZIP，请继续解压，直到看到 `manifest.json`。

**从源码构建**　使用 Node.js 24 和 pnpm 11.25.0，在项目根目录执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm build
```

1. 访问 `chrome://extensions` 并启用「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的目录。源码构建后选择 `.output/chrome-mv3`。macOS 可按 ⌘⇧G 输入路径。
3. 固定 ResumeTrail，点击工具栏图标打开侧栏。

保留安装目录。更新时在原位置替换文件，然后在扩展管理页点「重新加载」。更换目录或卸载前，请先导出备份。

## 第一次保存

假设你在研究 Chrome 标签分组，窗口里有接口文档、测试用例和一篇无关文章。

1. 点「快速保存」，取消勾选无关文章，工作区命名为「标签分组」。
2. 写下「单窗口已跑通，下次测第二个窗口」，点「保存检查点」。原标签保持打开。
3. 下次结束工作时，在工作区里点「保存新检查点」。在「检查点历史」里可以切回任意版本。
4. 点「恢复」重新打开网页。结果会列出打开数量、跳过的重复项，以及打开失败的网址。

默认扫描当前窗口，在新窗口恢复并去重。检查点保存网址和固定状态，不记录表单、滚动位置、登录状态或精确的多窗口布局。打开成功表示浏览器已创建标签页，目标网站可能仍需登录。

## 可选的 AI 功能

进入「设置」，填写兼容 Chat Completions 的接口地址、模型名和所需密钥。地址应包含版本路径，例如本机 Ollama 的 `http://127.0.0.1:11434/v1`。扩展会追加 `/chat/completions`。保存后点击「测试连接」。

| 入口 | 使用方式 |
| --- | --- |
| AI 整理 | 审阅工作区建议，移动或移除网页，可同时创建 Chrome 标签组。 |
| 智能保存 | 将扫描范围或选中页保存为一个检查点，也可向现有工作区追加。 |
| 自然语言指令 | 支持整理、按主题保存、恢复和保存后切换。例如「保存 React 相关页面，然后恢复浏览器测试」。 |
| 重新生成 | 更新模型建议，保留自己写下的进展。 |

建议先使用「先审阅」。模型提出方案，扩展校验后执行。即使启用自动模式，关闭标签页、删除数据和覆盖导入仍需单独确认。分组撤销在本次侧栏会话内可用，恢复结果取决于原标签和分组是否存在。

**模型选择会影响分类结果。** 在[本地评估](docs/model-evaluation.md)中，Qwen 2.5 0.5B 返回了格式正确的方案，却把每个网页都分成了独立工作区。开启自动模式前，请先用常见任务验证效果。

## 隐私与备份

工作区保存在当前 Chrome 配置中。模型请求需要先获得同意。标题、路径、个人笔记和获准发送的正文摘录可能包含敏感信息。API 密钥在本机**明文保存**。备份不含模型密钥，但包含网址、笔记和活动记录。

在「设置 → 数据管理」中导出 JSON。合并导入会保留本地已有的同 ID 记录。覆盖导入经确认后替换现有资料。详见[隐私说明](PRIVACY.md)和[安全说明](SECURITY.md)。

## 常见问题

- **快速保存不可用**　请先打开普通 HTTP 或 HTTPS 网页。扩展会跳过 Chrome 内部页面、隐身窗口和被排除的域名。
- **Ollama 返回 403**　在 `chrome://extensions` 查询扩展 ID。按 [Ollama 官方说明](https://docs.ollama.com/faq)为服务进程的 `OLLAMA_ORIGINS` 添加精确的 `chrome-extension://<扩展ID>` 来源，然后重启服务。
- **模型离线或方案无效**　可直接使用「快速保存」。「活动」中会显示调用状态、耗时与令牌用量。
- **恢复后页面内容不对**　检查保存时是否开启了移除查询参数。部分网站用这些参数定位具体内容。

## 开发

采用 Manifest V3、WXT、React、TypeScript、Dexie、MiniSearch 和 Zod。清单声明最低 Chrome 121，本地自动化验证环境为 macOS 上的 Chrome for Testing。构建命令、模块结构和测试方法见[开发指南](CONTRIBUTING.md)。

[English](README.md) · [更新记录](CHANGELOG.md) · [隐私说明](PRIVACY.md) · [安全说明](SECURITY.md)
