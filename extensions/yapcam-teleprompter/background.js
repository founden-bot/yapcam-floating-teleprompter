/* YapCam Floating Voice Teleprompter — MV3 Background Service Worker / Script */
const ext = globalThis.browser || globalThis.chrome;

const MENU_ID = "yapcam-read-selection";

function ensureContextMenu() {
  try {
    ext.contextMenus.removeAll(() => {
      ext.contextMenus.create({
        id: MENU_ID,
        title: "Read in YapCam Teleprompter",
        contexts: ["selection"],
      });
    });
  } catch {
    // Ignore duplicate menu errors on service worker wake
  }
}

ext.runtime.onInstalled.addListener(() => {
  ensureContextMenu();
});

if (ext.runtime.onStartup) {
  ext.runtime.onStartup.addListener(() => {
    ensureContextMenu();
  });
}

async function launchOverlayOnTab(tabId, scriptText) {
  if (!tabId) return { ok: false, error: "No active tab." };
  if (typeof scriptText === "string" && scriptText.trim().length > 0) {
    await ext.storage.local.set({ yapcam_script: scriptText.trim() });
  }
  try {
    await ext.scripting.executeScript({
      target: { tabId },
      files: ["overlay.js"],
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        "Browser pages like settings or new-tab pages block overlays. Open any regular website or video call tab and click YapCam again.",
      detail: String(err && err.message ? err.message : err),
    };
  }
}

ext.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_ID && tab && tab.id) {
    launchOverlayOnTab(tab.id, info.selectionText || "");
  }
});

if (ext.commands && ext.commands.onCommand) {
  ext.commands.onCommand.addListener(async (command) => {
    if (command !== "toggle-prompter") return;
    const tabs = await ext.tabs.query({ active: true, currentWindow: true });
    if (tabs && tabs[0] && tabs[0].id) {
      launchOverlayOnTab(tabs[0].id);
    }
  });
}

ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.type !== "LAUNCH_OVERLAY") return false;
  (async () => {
    const tabs = await ext.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (!tab || !tab.id) {
      sendResponse({ ok: false, error: "No active browser tab found." });
      return;
    }
    const res = await launchOverlayOnTab(tab.id, msg.script);
    sendResponse(res);
  })();
  return true;
});
