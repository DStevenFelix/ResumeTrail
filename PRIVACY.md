# Privacy · 隐私说明

## English

Workspaces, checkpoints, plan summaries and activity live in IndexedDB in the current browser profile. Settings and model credentials use local extension storage restricted to trusted extension contexts. Keys are stored in plain text. ResumeTrail has no account service, cloud sync, analytics or scheduled AI jobs.

| Access | Purpose |
| --- | --- |
| sidePanel, tabs, tabGroups | Display the panel, read titles and URLs, and manage tabs and groups on request. |
| storage, unlimitedStorage | Keep settings and local history. Export before uninstalling. |
| scripting, optional HTTP(S) hosts | Read approved excerpts or reach the configured endpoint. No host is preauthorized in the production manifest. |

Model requests can include titles, domains, paths without query strings or fragments, commands, workspace descriptions, summaries, notes and separately approved excerpts. Page text and titles may contain private data. The configured provider determines retention. Revoke consent and optional site access in Settings.

ResumeTrail does not request browsing history, bookmarks, cookies, passwords or incognito access. Local snapshots keep full URLs by default. Exported JSON includes private records and excludes model settings and keys. Opening samples or restoring pages visits the corresponding sites.

## 简体中文

网页快照、工作区、检查点、计划摘要及活动记录存入当前 Chrome 配置中的 IndexedDB。设置和模型密钥存于 chrome.storage.local，扩展将其访问范围设为受信任的扩展上下文。密钥未加密。项目没有自建账号、同步服务、遥测或后台模型任务。

- sidePanel 用于侧栏。tabs 用于读取标题、网址和标签状态，以及创建、分组和关闭页面。tabGroups 用于命名、着色和尝试恢复分组。
- storage 保存设置。unlimitedStorage 支持保留本地历史。卸载扩展会影响本地数据。请事先备份。
- scripting 用于经批准提取正文。发布版没有预授予的网站权限。可选 HTTP/HTTPS 站点权限用于访问用户配置的模型端点和读取指定站点的内容。Chrome 站点授权按协议与主机匹配，可能涵盖多个端口。可在“设置”撤回外发同意或收回站点权限。
- 不请求浏览历史、书签、Cookie、密码或隐身访问权。摘录跳过表单、可编辑区域、脚本和子框架。页面正文、标题和路径本身仍可能含个人信息。
- 模型请求默认使用标题、域名和路径，剔除 URL 查询参数与片段。根据操作还可能包含你输入的指令、任务名称、描述、摘要、笔记或经批准的正文摘录。接收方是你配置的端点。连接测试发送测试提示。服务商的数据留存由其政策决定。
- 本地快照默认保存完整网页地址，可选择去除查询参数。排除列表适用于新的扫描，旧记录需另行删除。导出包括快照、进展、建议与操作记录，排除模型设置与密钥。请像保管浏览历史一样保管 JSON。
- 打开示例和恢复页面会向相应网站发起普通浏览请求。
