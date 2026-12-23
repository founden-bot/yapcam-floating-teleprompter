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

/** Puts the overlay on a tab. With `show` it is on screen afterwards; without, a visible one is hidden (the shortcut). */
async function launchOverlayOnTab(tabId, scriptText, show) {
  if (!tabId) return { ok: false, error: "No active tab." };
  if (typeof scriptText === "string" && scriptText.trim().length > 0) {
    await ext.storage.local.set({ yapcam_script: scriptText.trim() });
  }
  try {
    if (show) {
      await ext.scripting.executeScript({
        target: { tabId },
        func: () => {
          globalThis.__yapcamShow = true;
        },
      });
    }
    await ext.scripting.executeScript({
      target: { tabId },
      files: ["lib.js", "overlay.js"],
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        "The browser keeps this page closed to extensions. Open any other website or a video call and click YapCam again.",
      detail: String(err && err.message ? err.message : err),
    };
  }
}

ext.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_ID && tab && tab.id) {
    launchOverlayOnTab(tab.id, info.selectionText || "", true);
  }
});

if (ext.commands && ext.commands.onCommand) {
  ext.commands.onCommand.addListener(async (command) => {
    const tabs = await ext.tabs.query({ active: true, currentWindow: true });
    const tabId = tabs && tabs[0] && tabs[0].id;
    if (!tabId) return;
    if (command === "toggle-prompter") launchOverlayOnTab(tabId);
    if (command === "play-pause") {
      ext.scripting
        .executeScript({
          target: { tabId },
          func: () => {
            const host = document.getElementById("yapcam-floating-teleprompter-host");
            if (host && host.__yapcamPlay) host.__yapcamPlay();
          },
        })
        .catch(() => {});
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
    const res = await launchOverlayOnTab(tab.id, msg.script, true);
    sendResponse(res);
  })();
  return true;
});
