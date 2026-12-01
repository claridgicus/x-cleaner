// Pure helpers shared by the content script, background worker and tests.
(function (root) {
  const DEFAULT_QUERY_ID = "XRqGa7EeokUU5kppkh13EA"; // AboutAccountQuery as of late 2025; auto-discovered when it changes
  const PUBLIC_BEARER =
    "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";

  const RESERVED = new Set([
    "home", "explore", "i", "search", "notifications", "messages", "settings",
    "compose", "login", "logout", "signup", "tos", "privacy", "hashtag", "jobs",
  ]);

  const normalize = (s) =>
    String(s ?? "")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .trim()
      .toLowerCase();

  // Walk an AboutAccountQuery response and return the "Account based in" value.
  // Expected path: data.user_result_by_screen_name.result.about_profile.account_based_in
  function findAccountBasedIn(obj, depth = 0) {
    if (!obj || typeof obj !== "object" || depth > 12) return null;
    if (typeof obj.account_based_in === "string" && obj.account_based_in) return obj.account_based_in;
    for (const v of Object.values(obj)) {
      const hit = findAccountBasedIn(v, depth + 1);
      if (hit) return hit;
    }
    return null;
  }

  // Pull the AboutAccountQuery queryId out of an X JS bundle.
  function parseQueryId(text) {
    const m =
      /queryId:\s*"([A-Za-z0-9_-]+)",\s*operationName:\s*"AboutAccountQuery"/.exec(text) ||
      /operationName:\s*"AboutAccountQuery",\s*queryId:\s*"([A-Za-z0-9_-]+)"/.exec(text);
    return m ? m[1] : null;
  }

  // Pull the queryId out of a request URL like /i/api/graphql/<id>/AboutAccountQuery
  function queryIdFromUrl(url) {
    const m = /\/graphql\/([A-Za-z0-9_-]+)\/AboutAccountQuery/.exec(String(url));
    return m ? m[1] : null;
  }

  function screenNameFromHref(href) {
    const m = /^\/([A-Za-z0-9_]{1,15})(?:$|[/?#])/.exec(href || "");
    if (!m || RESERVED.has(m[1].toLowerCase())) return null;
    return m[1];
  }

  function isBlocked(country, blocked) {
    if (!country) return false;
    const c = normalize(country);
    return (blocked || []).some((b) => normalize(b) && normalize(b) === c);
  }

  function parseCountryList(text) {
    const seen = new Set();
    return String(text || "")
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter((s) => s && !seen.has(normalize(s)) && seen.add(normalize(s)));
  }

  const api = {
    DEFAULT_QUERY_ID, PUBLIC_BEARER, normalize, findAccountBasedIn, parseQueryId,
    queryIdFromUrl, screenNameFromHref, isBlocked, parseCountryList,
  };
  root.XCleanerCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
