// Runs in the page's own JS world. Watches X's own API calls so the extension
// can reuse the current AboutAccountQuery id and bearer token if X changes them.
(function () {
  const post = (msg) => window.postMessage({ __xcleaner: true, ...msg }, location.origin);

  const inspectUrl = (url) => {
    const m = /\/graphql\/([A-Za-z0-9_-]+)\/AboutAccountQuery/.exec(String(url));
    if (m) post({ type: "queryId", id: m[1] });
  };
  const inspectAuth = (value) => {
    if (typeof value === "string" && value.startsWith("Bearer ")) post({ type: "bearer", value: value.slice(7) });
  };

  let sentBearer = false;
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    try { inspectUrl(url); } catch {}
    return origOpen.apply(this, arguments);
  };
  const origSet = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
    if (!sentBearer && String(name).toLowerCase() === "authorization") {
      try { inspectAuth(value); sentBearer = true; } catch {}
    }
    return origSet.apply(this, arguments);
  };

  const origFetch = window.fetch;
  window.fetch = function (input) {
    try { inspectUrl(typeof input === "string" ? input : input && input.url); } catch {}
    return origFetch.apply(this, arguments);
  };
})();
