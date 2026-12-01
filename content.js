(() => {
  const C = window.XCleanerCore;
  const POSITIVE_TTL = 30 * 24 * 3600 * 1000; // country rarely changes
  const NEGATIVE_TTL = 3 * 24 * 3600 * 1000; // no country shown / lookup gave nothing
  const MIN_GAP_MS = 1100; // one lookup a second, to stay clear of X's rate limits

  let settings = { enabled: true, countries: ["India"], mode: "collapse" };
  let queryId = null;
  let bearer = C.PUBLIC_BEARER;
  const memo = new Map(); // lowercased screen name -> country | null
  const queue = []; // screen names waiting for lookup
  const queued = new Set();
  let pausedUntil = 0;
  let running = false;
  let hiddenCount = 0;

  // ---------- settings ----------
  chrome.storage.sync.get(settings).then((s) => {
    settings = s;
    rescan();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync") {
      for (const [k, { newValue }] of Object.entries(changes)) settings[k] = newValue;
      resetAll();
    }
    if (area === "local" && changes.cacheClearedAt) {
      memo.clear();
      resetAll();
    }
  });
  chrome.storage.local.get(["queryId", "queryIdOverride"]).then((s) => {
    queryId = s.queryIdOverride || s.queryId || null;
  });

  // Values reported by sniff.js from X's own requests.
  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data?.__xcleaner) return;
    if (e.data.type === "queryId" && e.data.id) {
      chrome.storage.local.get("queryIdOverride").then(({ queryIdOverride }) => {
        if (!queryIdOverride) queryId = e.data.id;
        chrome.storage.local.set({ queryId: e.data.id });
      });
    }
    if (e.data.type === "bearer" && e.data.value) bearer = e.data.value;
  });

  // ---------- cache ----------
  async function cachedCountry(name) {
    const key = name.toLowerCase();
    if (memo.has(key)) return { hit: true, country: memo.get(key) };
    const { ["c:" + key]: entry } = await chrome.storage.local.get("c:" + key);
    if (entry && Date.now() - entry.t < (entry.v ? POSITIVE_TTL : NEGATIVE_TTL)) {
      memo.set(key, entry.v);
      return { hit: true, country: entry.v };
    }
    return { hit: false };
  }
  function storeCountry(name, country) {
    const key = name.toLowerCase();
    memo.set(key, country);
    chrome.storage.local.set({ ["c:" + key]: { v: country, t: Date.now() } });
  }

  // ---------- lookup ----------
  async function ensureQueryId() {
    if (queryId) return queryId;
    const scripts = [...document.scripts].map((s) => s.src).filter(Boolean);
    const found = await chrome.runtime.sendMessage({ type: "discoverQueryId", scripts }).catch(() => null);
    queryId = found || C.DEFAULT_QUERY_ID;
    if (found) chrome.storage.local.set({ queryId: found });
    return queryId;
  }

  function csrfToken() {
    const m = /(?:^|;\s*)ct0=([^;]+)/.exec(document.cookie);
    return m ? m[1] : "";
  }

  async function lookup(name) {
    const id = await ensureQueryId();
    const url =
      `${location.origin}/i/api/graphql/${id}/AboutAccountQuery?variables=` +
      encodeURIComponent(JSON.stringify({ screenName: name }));
    const res = await fetch(url, {
      credentials: "include",
      headers: {
        authorization: "Bearer " + bearer,
        "x-csrf-token": csrfToken(),
        "x-twitter-auth-type": "OAuth2Session",
        "x-twitter-active-user": "yes",
        "content-type": "application/json",
      },
    });
    if (res.status === 429) {
      const reset = Number(res.headers.get("x-rate-limit-reset")) * 1000;
      pausedUntil = reset > Date.now() ? reset : Date.now() + 5 * 60 * 1000;
      console.info(`[x-cleaner] rate limited, pausing lookups until ${new Date(pausedUntil).toLocaleTimeString()}`);
      return { retry: true };
    }
    if (res.status === 404 || res.status === 400) {
      // Probably a stale queryId — forget it and rediscover next time.
      const { queryIdOverride } = await chrome.storage.local.get("queryIdOverride");
      if (!queryIdOverride) {
        queryId = null;
        await chrome.storage.local.remove("queryId");
      }
      pausedUntil = Date.now() + 60 * 1000;
      return { retry: true };
    }
    if (!res.ok) return { country: null };
    const json = await res.json().catch(() => null);
    return { country: C.findAccountBasedIn(json) };
  }

  function enqueue(name) {
    const key = name.toLowerCase();
    if (queued.has(key)) return;
    queued.add(key);
    queue.push(name);
    pump();
  }

  async function pump() {
    if (running) return;
    running = true;
    try {
      while (queue.length) {
        if (!settings.enabled) break;
        const wait = pausedUntil - Date.now();
        if (wait > 0) await sleep(Math.min(wait, 60000));
        if (pausedUntil > Date.now()) continue;
        // Newest names first: they're the ones on screen right now.
        const name = queue.pop();
        let result;
        try {
          result = await lookup(name);
        } catch (err) {
          console.warn("[x-cleaner] lookup failed", name, err);
          result = { country: null };
        }
        if (result.retry) {
          queue.push(name);
          continue;
        }
        queued.delete(name.toLowerCase());
        storeCountry(name, result.country);
        applyTo(name);
        await sleep(MIN_GAP_MS);
      }
    } finally {
      running = false;
    }
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- DOM ----------
  function authorOf(article) {
    const link = article.querySelector('[data-testid="User-Name"] a[href^="/"]');
    return link ? C.screenNameFromHref(link.getAttribute("href")) : null;
  }

  function hide(article, name, country) {
    if (article.dataset.xcHidden) return;
    article.dataset.xcHidden = "1";
    hiddenCount++;
    reportCount();
    const cell = article.closest('[data-testid="cellInnerDiv"]') || article;
    if (settings.mode === "remove") {
      cell.classList.add("xc-removed");
      return;
    }
    article.classList.add("xc-collapsed");
    const bar = document.createElement("div");
    bar.className = "xc-bar";
    bar.textContent = `Hidden post from @${name} (${country}) `;
    const btn = document.createElement("button");
    btn.textContent = "Show";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      article.classList.remove("xc-collapsed");
      article.dataset.xcRevealed = "1";
      bar.remove();
    });
    bar.appendChild(btn);
    article.before(bar);
  }

  function unhide(article) {
    if (!article.dataset.xcHidden) return;
    delete article.dataset.xcHidden;
    article.classList.remove("xc-collapsed");
    (article.closest('[data-testid="cellInnerDiv"]') || article).classList.remove("xc-removed");
    if (article.previousElementSibling?.classList.contains("xc-bar")) article.previousElementSibling.remove();
  }

  async function process(article) {
    if (!settings.enabled || article.dataset.xcRevealed) return;
    const name = authorOf(article);
    if (!name) return;
    article.dataset.xcAuthor = name.toLowerCase();
    const { hit, country } = await cachedCountry(name);
    if (!hit) return enqueue(name);
    if (C.isBlocked(country, settings.countries)) hide(article, name, country);
  }

  function applyTo(name) {
    const key = name.toLowerCase();
    const country = memo.get(key);
    document.querySelectorAll(`article[data-xc-author="${CSS.escape(key)}"]`).forEach((a) => {
      if (!a.dataset.xcRevealed && C.isBlocked(country, settings.countries)) hide(a, name, country);
    });
  }

  function rescan() {
    document.querySelectorAll('article[data-testid="tweet"]').forEach(process);
  }

  function resetAll() {
    document.querySelectorAll("article[data-xc-hidden]").forEach(unhide);
    hiddenCount = 0;
    reportCount();
    if (settings.enabled) {
      rescan();
      pump();
    }
  }

  function reportCount() {
    chrome.runtime.sendMessage({ type: "count", n: hiddenCount }).catch(() => {});
  }

  new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches?.('article[data-testid="tweet"]')) process(node);
        node.querySelectorAll?.('article[data-testid="tweet"]').forEach(process);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });

  rescan();
})();
