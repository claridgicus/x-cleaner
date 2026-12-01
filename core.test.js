import { expect, test } from "bun:test";
const C = require("./core.js");

test("finds account_based_in in an AboutAccountQuery response", () => {
  const res = {
    data: { user_result_by_screen_name: { result: { about_profile: { account_based_in: "India", source: "Web" } } } },
  };
  expect(C.findAccountBasedIn(res)).toBe("India");
  expect(C.findAccountBasedIn({ data: {} })).toBe(null);
  expect(C.findAccountBasedIn(null)).toBe(null);
});

test("parses queryId from a bundle and from a request url", () => {
  const bundle = 'e.exports={queryId:"AbC_12-x",operationName:"AboutAccountQuery",operationType:"query"}';
  expect(C.parseQueryId(bundle)).toBe("AbC_12-x");
  expect(C.parseQueryId('queryId:"zzz",operationName:"UserByScreenName"')).toBe(null);
  expect(C.queryIdFromUrl("https://x.com/i/api/graphql/Q1d/AboutAccountQuery?variables=%7B%7D")).toBe("Q1d");
});

test("screen names from hrefs skip X's own routes", () => {
  expect(C.screenNameFromHref("/jack")).toBe("jack");
  expect(C.screenNameFromHref("/some_user/status/1")).toBe("some_user");
  expect(C.screenNameFromHref("/home")).toBe(null);
  expect(C.screenNameFromHref("/i/web/status/1")).toBe(null);
  expect(C.screenNameFromHref("https://example.com")).toBe(null);
});

test("country matching is case and accent insensitive", () => {
  expect(C.isBlocked("India", ["india"])).toBe(true);
  expect(C.isBlocked(" INDIA ", ["India"])).toBe(true);
  expect(C.isBlocked("Türkiye", ["turkiye"])).toBe(true);
  expect(C.isBlocked("Indonesia", ["India"])).toBe(false);
  expect(C.isBlocked(null, ["India"])).toBe(false);
  expect(C.isBlocked("India", ["", " "])).toBe(false);
});

test("country list parsing dedupes", () => {
  expect(C.parseCountryList("India, pakistan\nIndia,, ")).toEqual(["India", "pakistan"]);
});
