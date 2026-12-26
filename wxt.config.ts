import { defineConfig } from 'wxt'
export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  imports: false,
  manifest: ({ mode }) => ({
    name: 'ResumeTrail',
    description: '__MSG_description__',
    default_locale: 'en',
    minimum_chrome_version: '121',
    incognito: 'not_allowed',
    action: { default_title: 'ResumeTrail' },
    permissions: ['sidePanel', 'storage', 'unlimitedStorage', 'tabs', 'tabGroups', 'scripting'],
    optional_host_permissions: ['https://*/*', 'http://*/*'],
    host_permissions: mode === 'e2e' ? ['http://127.0.0.1/*'] : [],
    icons: { 16: '16.png', 32: '32.png', 48: '48.png', 128: '128.png' },
  }),
})
