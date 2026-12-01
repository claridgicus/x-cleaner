const $ = (id) => document.getElementById(id);
const DEFAULTS = { enabled: true, countries: ["India"], mode: "collapse" };

function parseCountryList(text) {
  const seen = new Set();
  return text.split(/[,\n]/).map((s) => s.trim()).filter((s) => {
    const k = s.toLowerCase();
    return s && !seen.has(k) && seen.add(k);
  });
}

function flash(msg) {
  $("status").textContent = msg;
  setTimeout(() => ($("status").textContent = ""), 1500);
}

async function load() {
  const s = await chrome.storage.sync.get(DEFAULTS);
  $("enabled").checked = s.enabled;
  $("countries").value = s.countries.join(", ");
  $("mode").value = s.mode;
  const local = await chrome.storage.local.get(null);
  $("qid").value = local.queryIdOverride || "";
  const cached = Object.keys(local).filter((k) => k.startsWith("c:")).length;
  $("cacheInfo").textContent = `Current id: ${local.queryIdOverride || local.queryId || "not yet discovered"} · ${cached} accounts cached`;
}

$("save").addEventListener("click", async () => {
  await chrome.storage.sync.set({
    enabled: $("enabled").checked,
    countries: parseCountryList($("countries").value),
    mode: $("mode").value,
  });
  const qid = $("qid").value.trim();
  if (qid) await chrome.storage.local.set({ queryIdOverride: qid });
  else await chrome.storage.local.remove("queryIdOverride");
  flash("Saved");
  load();
});

$("enabled").addEventListener("change", () => chrome.storage.sync.set({ enabled: $("enabled").checked }));

$("clear").addEventListener("click", async () => {
  const all = await chrome.storage.local.get(null);
  await chrome.storage.local.remove(Object.keys(all).filter((k) => k.startsWith("c:") || k === "queryId"));
  await chrome.storage.local.set({ cacheClearedAt: Date.now() });
  flash("Cache cleared");
  load();
});

load();
