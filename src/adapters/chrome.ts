import type { BrowserPort, ScanTab, ExcerptResult } from '../ports/browser-port'
import { allowed } from '../core/domain'
function convert(t: chrome.tabs.Tab): ScanTab {
  return {
    tabId: t.id!,
    windowId: t.windowId,
    title: t.title || t.url || '',
    url: t.pendingUrl || t.url || '',
    pinned: t.pinned,
    highlighted: t.highlighted,
    index: t.index,
    active: t.active,
    discarded: t.discarded,
    groupId: t.groupId,
  }
}
function extract(max: number, expected: string): ExcerptResult {
  if (document.contentType !== 'text/html' || location.href !== expected)
    return { ok: false, reason: 'restricted' }
  const root = document.querySelector('article,main') || document.body
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let text = ''
  while (walker.nextNode() && text.length < max) {
    const el = walker.currentNode.parentElement
    if (
      !el ||
      el.closest(
        'script,style,noscript,form,input,textarea,select,button,iframe,[contenteditable],[hidden],[aria-hidden=true]',
      ) ||
      !el.getClientRects().length ||
      getComputedStyle(el).visibility === 'hidden'
    )
      continue
    text += ' ' + walker.currentNode.textContent?.trim()
  }
  text = text.replace(/\s+/g, ' ').trim().slice(0, max)
  return text ? { ok: true, title: document.title, text } : { ok: false, reason: 'empty' }
}
export const originPattern = (url: string) => {
  const u = new URL(url)
  return u.protocol + '//' + u.hostname + '/*'
}
export const browserPort: BrowserPort = {
  async getCurrentWindowId() {
    return (await chrome.windows.getCurrent()).id!
  },
  async listTabs(mode) {
    const windows =
      mode === 'current_window'
        ? [await chrome.windows.getCurrent({ populate: true })]
        : await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] })
    return windows
      .filter((w) => !w.incognito && w.type === 'normal')
      .flatMap((w) =>
        (w.tabs ?? [])
          .filter((t) => !t.incognito && !t.url?.startsWith(chrome.runtime.getURL('')))
          .map(convert),
      )
  },
  async getTabsByIds(ids) {
    const map = new Map((await this.listTabs('all_normal_windows')).map((t) => [t.tabId, t]))
    return ids.map((i) => map.get(i) ?? null)
  },
  hasOriginPermission: (origin) => chrome.permissions.contains({ origins: [origin] }),
  requestOriginPermissions: (origins) => chrome.permissions.request({ origins }),
  async readExcerpt(tabId, opts) {
    const [t] = await this.getTabsByIds([tabId])
    if (!t || !allowed(t.url) || t.url !== opts.expected) return { ok: false, reason: 'restricted' }
    if (!(await this.hasOriginPermission(originPattern(t.url))))
      return { ok: false, reason: 'no_permission' }
    try {
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId },
        func: extract,
        args: [opts.maxChars, t.url],
      })
      return frame?.result ?? { ok: false, reason: 'inject_failed' }
    } catch {
      return { ok: false, reason: 'inject_failed' }
    }
  },
  async captureGroupState(ids) {
    const groups = await chrome.tabGroups.query({})
    return (await this.getTabsByIds(ids)).map((t) => {
      if (!t) throw Error('tab_missing')
      const g = groups.find((g) => g.id === t.groupId)
      return {
        tabId: t.tabId,
        windowId: t.windowId,
        groupId: t.groupId,
        groupTitle: g?.title,
        groupColor: g?.color,
      }
    })
  },
  async groupTabs(ids, opts) {
    const groupId = await chrome.tabs.group({
      tabIds: ids as [number, ...number[]],
      createProperties: { windowId: opts.windowId },
    })
    await chrome.tabGroups.update(groupId, { title: opts.title, color: opts.color })
    const g = await chrome.tabGroups.get(groupId)
    if (
      g.title !== opts.title ||
      g.color !== opts.color ||
      (await this.getTabsByIds(ids)).some((t) => t?.groupId !== groupId)
    )
      throw Error('verify_failed')
    return { groupId }
  },
  async restoreGroupState(before, ids) {
    const groups = await chrome.tabGroups.query({})
    const previous = new Map(groups.map((g) => [g.id, g.id]))
    let restored = 0
    for (const b of before) {
      if (!ids.includes(b.tabId)) continue
      try {
        let target = previous.get(b.groupId)
        if (b.groupId === -1) {
          await chrome.tabs.ungroup(b.tabId)
          target = -1
        } else if (target !== undefined)
          await chrome.tabs.group({ groupId: target, tabIds: b.tabId })
        else {
          target = (
            await this.groupTabs([b.tabId], {
              windowId: b.windowId,
              title: b.groupTitle ?? '',
              color: b.groupColor ?? 'grey',
            })
          ).groupId
          previous.set(b.groupId, target)
        }
        if ((await chrome.tabs.get(b.tabId)).groupId === target) restored++
      } catch (error) {
        if (!(error instanceof Error)) throw error
      }
    }
    return { restored, failed: before.length - restored }
  },
  async openUrls(urls, opts) {
    const opened: { url: string; tabId: number }[] = [],
      failed: { url: string; error: string }[] = [],
      skippedDuplicates: string[] = []
    let windowId = opts.newWindow ? undefined : await this.getCurrentWindowId()
    const seen = new Set(
      windowId === undefined ? [] : (await this.listTabs('current_window')).map((t) => t.url),
    )
    for (const url of urls) {
      if (opts.signal?.aborted) break
      if (!allowed(url)) throw Error('restricted_page')
      if (opts.dedupe && seen.has(url)) {
        skippedDuplicates.push(url)
        continue
      }
      try {
        const t =
          windowId === undefined
            ? (await chrome.windows.create({ url }))?.tabs?.[0]
            : await chrome.tabs.create({ url, windowId, active: false })
        if (!t?.id) throw Error('verify_failed')
        windowId = t.windowId
        if (opts.pinned?.includes(url)) await chrome.tabs.update(t.id, { pinned: true })
        await chrome.tabs.get(t.id)
        seen.add(url)
        opened.push({ url, tabId: t.id })
      } catch (e) {
        failed.push({ url, error: String(e) })
      }
    }
    return { opened, failed, skippedDuplicates, windowId }
  },
  async closeTabs(ids) {
    await chrome.tabs.remove(ids)
    if ((await this.getTabsByIds(ids)).some(Boolean)) throw Error('verify_failed')
  },
}
