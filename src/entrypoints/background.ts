import { defineBackground } from 'wxt/utils/define-background'
export default defineBackground(() => {
  const enable = () => chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
  chrome.runtime.onInstalled.addListener(enable)
  chrome.runtime.onStartup.addListener(enable)
  void chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
  void enable()
})
