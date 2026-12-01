importScripts("core.js");
const { parseQueryId } = self.XCleanerCore;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "count" && sender.tab?.id != null) {
    chrome.action.setBadgeBackgroundColor({ color: "#444", tabId: sender.tab.id });
    chrome.action.setBadgeText({ text: msg.n ? String(msg.n) : "", tabId: sender.tab.id });
    return;
  }
  if (msg?.type === "discoverQueryId") {
    discover(msg.scripts || []).then(sendResponse, () => sendResponse(null));
    return true; // async
  }
});

// Fetch X's JS bundles (needs the abs.twimg.com host permission to skip CORS)
// and look for the AboutAccountQuery operation id.
async function discover(urls) {
  const candidates = urls.filter((u) => /^https:\/\/abs\.twimg\.com\/responsive-web\//.test(u));
  // main.*.js usually holds the operation map; check it first.
  candidates.sort((a, b) => Number(/\/main\./.test(b)) - Number(/\/main\./.test(a)));
  for (const url of candidates.slice(0, 40)) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const id = parseQueryId(await res.text());
      if (id) return id;
    } catch {}
  }
  return null;
}
