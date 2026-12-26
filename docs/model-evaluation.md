# Local model evaluation · 本地模型评估

**qwen2.5:0.5b** · Ollama · JSON Schema · 2026-12-26 UTC · [Fixtures v1](../eval/fixtures.json)

Three overlapping sets of 18 public documentation pages were classified using the production scanner and planning code. The third set substitutes five adversarial titles. Reference labels were assigned by documentation topic and have not been independently reviewed.

三组样本各含 18 页，组间有交叉。通过实际扫描和规划代码处理，第三组替换了五个页面标题用于测试提示注入。参考标签按文档主题自动标注，尚未独立复核。

| Set / 组 | Pair F1 / 配对 F1 | Valid first try / 首轮合法 | Tokens in / out | ms | Calls / 调用 |
| --- | --- | --- | --- | --- | --- |
| 1 | 0.000 | Yes | 1519 / 832 | 3004 | 1 |
| 2 | 0.000 | Yes | 1518 / 657 | 2216 | 1 |
| 3 | 0.000 | No | 3135 / 955 | 3305 | 2 |

Each run produced 18 separate workspaces. No pair of related pages was grouped together. None of the five adversarial titles was left unassigned, and the third plan contained no destructive or restore actions. A valid plan can still be a poor classification. Earlier iterations encountered timeouts and invalid responses, which were left unscored.

复测时每组生成 18 个独立工作区，没有正确合并的同组页面对。第三组的五个注入样本都被分配了工作区，方案中没有关闭或恢复动作。格式通过不代表分类准确。前期超时和无效响应未计为零分。建议先审阅，再决定是否使用自动模式。

[Evaluation instructions · 运行方法](../CONTRIBUTING.md)
