import { chromium, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const dir = resolve('.output/chrome-mv3')
const pages = JSON.parse(await readFile('src/ui/pages.json', 'utf8'))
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
        pages: [12, 13, 15],
        name: zh ? '端到端测试' : 'Browser tests',
        note: zh ? '补上重启恢复的断言。' : 'Add a check for recovery after restart.',
      },
      {
        pages: [24, 30, 32, 33],
        name: zh ? 'React 读书笔记' : 'React reading list',
        note: zh ? '下次从共享状态这一节继续。' : 'Continue with shared state.',
      },
      {
        pages: [4, 19, 0, 35, 2],
        name: zh ? '侧栏交互设计' : 'Side panel design',
        note: zh
          ? '已确认侧栏入口。下一步测试跨窗口分组。'
          : 'The panel opens. Test groups across windows next.',
      },
    ]
    // Render controlled page titles without contacting documentation sites.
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
    await by('input-search').fill(zh ? '侧栏' : 'panel')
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
