const ext = globalThis.browser || globalThis.chrome;

const scriptBox = document.getElementById("scriptBox");
const meta = document.getElementById("meta");
const launchBtn = document.getElementById("launchBtn");
const errEl = document.getElementById("err");

function updateMeta() {
  const words = (scriptBox.value || "").trim().split(/\s+/).filter(Boolean).length;
  const secs = Math.round((words / 145) * 60);
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  const dur = words === 0 ? "0s" : mins > 0 ? `${mins}m ${String(rem).padStart(2, "0")}s` : `${rem}s`;
  meta.textContent = `${words} words · ${dur} at 145 WPM`;
}

ext.storage.local
  .get(["yapcam_script"])
  .then((data) => {
    if (data && typeof data.yapcam_script === "string") {
      scriptBox.value = data.yapcam_script;
    }
    updateMeta();
  })
  .catch(() => updateMeta());

let saveTimer = null;
scriptBox.addEventListener("input", () => {
  updateMeta();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    ext.storage.local.set({ yapcam_script: scriptBox.value }).catch(() => {});
  }, 200);
});

launchBtn.addEventListener("click", async () => {
  errEl.hidden = true;
  launchBtn.disabled = true;
  launchBtn.textContent = "Launching...";
  try {
    const res = await new Promise((resolve) => {
      ext.runtime.sendMessage(
        { type: "LAUNCH_OVERLAY", script: scriptBox.value },
        (reply) => resolve(reply || { ok: false, error: "Could not reach extension background." }),
      );
    });
    if (res && res.ok) {
      window.close();
      return;
    }
    errEl.textContent = (res && res.error) || "Open a regular web page or video call tab first.";
    errEl.hidden = false;
  } catch {
    errEl.textContent = "Open a regular web page or video call tab first.";
    errEl.hidden = false;
  } finally {
    launchBtn.disabled = false;
    launchBtn.textContent = "Float Teleprompter on This Tab";
  }
});

// The script goes along to yapcam.cc behind the # of the address, which a browser never sends to a server.
for (const link of document.querySelectorAll("a[data-script]")) {
  const plain = link.href;
  link.addEventListener("click", () => {
    const script = scriptBox.value.trim();
    const lib = globalThis.YapCamLib;
    link.href = script && script.length <= lib.MAX_FRAGMENT_CHARS ? `${plain}#s=${lib.scriptToFragment(script)}` : plain;
  });
}
