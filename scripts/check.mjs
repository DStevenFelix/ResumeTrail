import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
const dir = '.output/chrome-mv3/'
const m = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'))
assert.equal(m.manifest_version, 3)
assert.equal(m.minimum_chrome_version, '121')
assert.deepEqual(m.permissions.sort(), [
  'scripting',
  'sidePanel',
  'storage',
  'tabGroups',
  'tabs',
  'unlimitedStorage',
])
assert.deepEqual(m.optional_host_permissions.sort(), ['http://*/*', 'https://*/*'])
assert(!m.host_permissions?.length && m.action && !m.action.default_popup)
for (const field of [
  'content_scripts',
  'web_accessible_resources',
  'externally_connectable',
  'declarative_net_request',
])
  assert(!m[field])
assert(existsSync(dir + m.side_panel.default_path) && existsSync(dir + m.background.service_worker))

assert.equal(m.default_locale, 'en')
assert.equal(m.description, '__MSG_description__')
for (const locale of ['en', 'zh_CN']) {
  const strings = JSON.parse(readFileSync(dir + '_locales/' + locale + '/messages.json', 'utf8'))
  assert(strings.description.message.trim())
}
