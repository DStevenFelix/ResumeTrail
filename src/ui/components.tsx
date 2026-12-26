import { useState } from 'react'
import type { ScanTab } from '../ports/browser-port'
import type { Translate } from './views'
const paths = {
  save: 'M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-4-7 4z M9 9h6 M12 6v6',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  external: 'M6 18 18 6M7 6h11v11',
  language: 'M2 5h12M8 2v3m3 0C10 11 7 15 2 17m2-9c1 3 3 5 6 7m2 6 5-13 5 13m-8-4h6',
  down: 'm6 9 6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  tabs: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 9h18m-11 0V4',
  folder: 'M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z M3 10h18',
  recent: 'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 2',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  close: 'm6 6 12 12M18 6 6 18',
  send: 'M12 20V4m-7 7 7-7 7 7',
  organize: 'M3 4h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h6v6h-6z',
  pin: 'M15 3l6 6-4 1-4 5-1 4-7-7 4-1 5-4zM9 15l-6 6',
}
export function Icon({ name, size = 16 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill={name === 'folder' ? 'currentColor' : 'none'}
      fillOpacity=".12"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
export function Site({ host }: { host: string }) {
  const label = host.replace(/^www\./, '')
  const tone = [...label].reduce((v, c) => v + c.charCodeAt(0), 0) % 6
  return (
    <span className={'site tone' + tone} aria-hidden="true">
      {label[0]?.toUpperCase()}
    </span>
  )
}
export function TabPreview({ tabs, t }: { tabs: ScanTab[]; t: Translate }) {
  const [expanded, expand] = useState(false)
  if (!tabs.length)
    return (
      <p className="hint">
        {t('打开普通网页后，就能在这里保存。', 'Open a web page to save it here.')}
      </p>
    )
  return (
    <div className="preview">
      {tabs.slice(0, expanded ? undefined : 4).map((tab) => (
        <div key={tab.tabId} className="tabline" title={tab.title}>
          <Site host={new URL(tab.url).hostname} />
          <span className="clip">{tab.title}</span>
          {tab.pinned && <Icon name="pin" size={14} />}
        </div>
      ))}
      {tabs.length > 4 && (
        <button aria-expanded={expanded} className="link expand" onClick={() => expand(!expanded)}>
          <Icon name="down" size={14} />
          {expanded
            ? t('收起', 'Show less')
            : t('另外 ' + (tabs.length - 4) + ' 个标签页', 'Show ' + (tabs.length - 4) + ' more')}
        </button>
      )}
    </div>
  )
}
