import { chromium, expect } from '@playwright/test'
import { resolve } from 'node:path'

const dir = resolve('.output/chrome-mv3')
const pages = [
  {
    url: 'https://arxiv.org/abs/2501.12948',
    title: '[2501.12948] DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via RL',
  },
  {
    url: 'https://translate.google.com/?sl=en&tl=zh-CN&op=translate',
    title: 'Google Translate',
  },
  {
    url: 'https://github.com/deepseek-ai/DeepSeek-R1',
    title: 'deepseek-ai/DeepSeek-R1: Incentivizing Reasoning Capability in LLMs',
  },
  {
    url: 'https://www.youtube.com/watch?v=aircAruvnKk',
    title: 'But what is a neural network? | Deep learning chapter 1 - YouTube',
  },
  {
    url: 'https://music.youtube.com/playlist?list=RDCLAK5uy_kb7EBi6y3GrtJri4_ZH56Ms786DFE',
    title: 'Deep Focus & Coding Beats - YouTube Music',
  },
  {
    url: 'https://arxiv.org/abs/1706.03762',
    title: '[1706.03762] Attention Is All You Need',
  },
  {
    url: 'https://github.com/vllm-project/vllm',
    title: 'vllm-project/vllm: A high-throughput and memory-efficient inference engine',
  },
  {
    url: 'https://huggingface.co/deepseek-ai/DeepSeek-R1',
    title: 'deepseek-ai/DeepSeek-R1 · Hugging Face',
  },
  {
    url: 'https://docs.pytorch.org/docs/stable/generated/torch.compile.html',
    title: 'torch.compile — PyTorch Documentation',
  },
  {
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX5trt9i14X7j',
    title: 'Coding Mode - playlist by Spotify | Spotify',
  },
  {
    url: 'https://www.youtube.com/watch?v=kCc8FmEb1nY',
    title: "Let's build GPT: from scratch, in code, spelled out. - YouTube",
  },
  {
    url: 'https://scholar.google.com/scholar?q=DeepSeek-R1+reinforcement+learning',
    title: 'DeepSeek-R1 reinforcement learning - Google Scholar',
  },
]

for (const locale of ['en', 'zh-CN']) {
  const zh = locale === 'zh-CN'
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    locale,
    headless: true,
    viewport: { width: 368, height: 810 },
    deviceScaleFactor: 2,
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir],
  })
  try {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
    const panel = await context.newPage()
    const by = (key) => panel.getByTestId(key)
    await panel.goto('chrome-extension://' + new URL(worker.url()).host + '/sidepanel.html')
    await expect(panel.locator('html')).toHaveAttribute('lang', locale)
    const groups = [
      {
        pages: [9, 10, 4],
        name: zh ? '周末视频与歌单' : 'Weekend videos & music',
        note: zh
          ? '看到 GPT 手写实现第 45 分钟，顺便收了学习背景歌单。'
          : 'Stopped at 45:00 in the GPT walkthrough; saved focus playlist.',
      },
      {
        pages: [5, 6, 8, 11],
        name: zh ? 'vLLM 推理部署调研' : 'vLLM inference setup',
        note: zh
          ? '对比完 torch.compile 参数，下次跑一下本地吞吐量对比。'
          : 'Checked torch.compile flags; benchmark local throughput next.',
      },
      {
        pages: [0, 1, 2, 7, 3],
        name: zh ? 'DeepSeek-R1 论文精读' : 'DeepSeek-R1 paper reading',
        note: zh
          ? '读完第 3 节强化学习训练细节，明天继续对照 GitHub 仓库与讲解视频。'
          : 'Finished Sec 3 RL training details; check GitHub repo and video next.',
      },
    ]
    await context.route('https://**', (route) => {
      const item = pages.find((p) => p.url === route.request().url())
      if (!item) return route.abort()
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: '<title>' + item.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</title>',
      })
    })
    for (const [i, g] of groups.entries()) {
      const opened = []
      for (const index of g.pages) {
        const page = await context.newPage()
        await page.goto(pages[index].url)
        opened.push(page)
      }
      await expect(panel.locator('.scope small')).toContainText(String(opened.length))
      await by('btn-quick-save').click()
      await by('quick-name').fill(g.name)
      await by('quick-note').fill(g.note)
      await by('btn-qs-save').click()
      await expect(by('progress-editor')).toHaveValue(g.note)
      await by('nav-home').click()
      if (i < groups.length - 1) for (const page of opened) await page.close()
    }
    await panel.mouse.move(1, 1)
    const shot = async (name) => {
      await expect.poll(() => panel.evaluate(() => document.documentElement.scrollWidth)).toBe(368)
      await panel.screenshot({
        path: 'docs/' + name + '-' + locale + '.png',
        animations: 'disabled',
      })
    }
    await shot('home')
    await panel.getByText(groups.at(-1).name, { exact: true }).click()
    await shot('checkpoint')
    await by('nav-workspaces').click()
    await panel.emulateMedia({ colorScheme: 'dark' })
    await by('input-search').fill('DeepSeek')
    await panel.getByText(groups.at(-1).name, { exact: true }).click()
    await by('btn-resume-checkpoint').click()
    await expect(panel.getByRole('status')).toContainText(zh ? '已打开 5' : 'Opened 5')
    await panel.mouse.move(1, 1)
    await shot('restore')
    console.log(locale, await panel.getByRole('status').innerText())
  } finally {
    await context.close()
  }
}
