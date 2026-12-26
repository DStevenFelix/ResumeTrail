# Development · 开发指南

Use Node.js 24 and pnpm 11.25.0 from the project root. 在项目根目录执行下列命令。

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm dev
```

## Verification · 验证

| Command | Scope | 范围 |
| --- | --- | --- |
| `pnpm typecheck` | Generate WXT types and check TypeScript | 生成类型并检查代码 |
| `pnpm lint` | ESLint and dependency boundaries | 静态检查和模块边界 |
| `pnpm test` | Vitest and IndexedDB transaction tests | 单元测试及事务验证 |
| `pnpm test:e2e` | Build and run the extension in temporary browser profiles | 独立浏览器配置中的扩展测试 |
| `pnpm build` | Production build and manifest checks | 发布构建及权限核对 |
| `pnpm zip` | Package the extension in .output | 打包扩展 |
| `pnpm screenshots` | Rebuild and capture both language editions with sample tabs | 用样例页面生成双语截图 |
| `pnpm eval --dry` | Validate public evaluation fixtures offline | 离线检查评估样本 |

Tests use a local HTTP server and scripted model responses. Playwright loads the extension and opens its side panel document as an extension page. Native toolbar actions and permission prompts need separate checks. The test manifest grants loopback access. Distribute only the production ZIP.

端到端测试实际运行扩展、存储和标签 API。模型响应来自本机测试服务。侧栏文档作为扩展页面打开，浏览器原生工具栏及权限弹窗另行验收。测试清单预授予回环地址权限，请只分发发布版 ZIP。

## Source map · 模块

| Path | Responsibility | 职责 |
| --- | --- | --- |
| `src/entrypoints` | Background setup and panel entry | 后台初始化和侧栏入口 |
| `src/ui` | Views, localized UI labels, styles | 页面、双语文案和样式 |
| `src/core` | Task plans, validation, model calls, execution | 任务规划、校验、模型调用与执行 |
| `src/ports` | Browser contract | 浏览器接口 |
| `src/adapters` | Chrome APIs and Dexie transactions | 浏览器适配和本地事务 |

Keep model output separate from user notes. Validate references before applying changes. Test both languages, narrow panels, cancellation, and failed writes. Never include live credentials, browsing data, or personal backups in issues or test fixtures.

模型文本与用户笔记分开存储，执行前校验引用。改动需要覆盖双语、窄侧栏、取消和写入失败。请勿在问题报告和测试样本中附上真实密钥、个人浏览记录或备份。

## Model evaluation · 模型评估

`pnpm eval` sends the public fixtures to a real endpoint. Set RT_BASE_URL, RT_MODEL and, if necessary, RT_API_KEY in the process environment. Provider fees may apply. Results go to `eval/reports/`. Keep failures distinct from zero scores. See [the sample report](docs/model-evaluation.md).

真实评估会把公开样本发往指定端点，可能产生调用费用。通过进程环境设置上述变量。失败与零分分开记录，默认 CI 不调用真实模型。
