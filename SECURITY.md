# Security · 安全说明

Treat pages, model output and imported backups as untrusted. The extension checks model output against a schema, limits references to known tabs and workspaces, and rechecks targets before applying the plan. Restore URLs come from stored HTTP(S) snapshots. Closing, deleting, clearing and replacement require explicit confirmation.

Requests omit browser credentials and reject redirects. A configured endpoint receives the data and API key you authorize. Review suggestions before applying changes, especially on pages containing instructions from third parties.

Report suspected vulnerabilities privately to the project maintainer. Include a minimal reproduction, browser and extension versions, and redacted diagnostics. Do not post API keys, browsing history or backup files in public issues.

## 简体中文

网页、模型输出和导入文件均按不可信数据处理。扩展校验模型输出结构、标签和工作区引用，并在执行前重新检查目标。恢复地址来自已保存的 HTTP(S) 快照。关闭、删除、清空和覆盖需要明确确认。

请求不携带浏览器凭据，也不跟随重定向。你配置的端点会收到获准发送的数据及所填密钥。网页中的第三方指令可能误导模型，请在执行前审阅。

发现安全问题请私下联系项目维护者，提供最小复现步骤、浏览器和扩展版本、脱敏诊断信息。请勿在公开问题中上传密钥、浏览记录或备份文件。
