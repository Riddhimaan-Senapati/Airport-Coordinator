import { brotliDecompressSync } from "node:zlib";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(name);
  return at !== -1 && args[at + 1] ? args[at + 1] : fallback;
};

const base = flag("--base", "http://127.0.0.1:3210").replace(/\/$/, "");
const routes = flag("--routes", "/,/auth/signin")
  .split(",")
  .map((route) => route.trim())
  .filter(Boolean);
const samples = Number(flag("--samples", "7"));
const assetPasses = Number(flag("--asset-passes", "5"));
const out = flag("--out", "");
const label = flag("--label", routes.join("+"));

const defaultExpect = {
  "/": "Airport Buddy",
  "/auth/signin": "Sign in",
  "/auth/signup": "Create an account",
  "/privacy": "Privacy notice",
  "/trips": "Find an airport buddy",
};

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return null;
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function range(values) {
  if (values.length === 0) return null;
  return Math.max(...values) - Math.min(...values);
}

function decode(body, encoding) {
  if (!encoding) return body;
  if (encoding.includes("br")) return brotliDecompressSync(body);
  if (encoding.includes("gzip")) return Bun.gunzipSync(body);
  if (encoding.includes("deflate")) return Bun.inflateSync(body);
  return body;
}

async function fetchUrl(url, redirects = 0, startedAt = performance.now()) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {
      decompress: false,
      headers: {
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-encoding": "gzip, deflate, br",
      },
      redirect: "manual",
      signal: controller.signal,
    });
    const ttfbMs = performance.now() - startedAt;
    const wire = new Uint8Array(await response.arrayBuffer());
    const status = response.status;
    const location = response.headers.get("location");
    if (location && status >= 300 && status < 400 && redirects < 5) {
      const followed = await fetchUrl(new URL(location, url).href, redirects + 1, startedAt);
      return {
        ...followed,
        redirects: redirects + 1 + (followed.redirects ?? 0),
        wireBytes: wire.length + followed.wireBytes,
      };
    }

    const encoding = response.headers.get("content-encoding") ?? "";
    let body = wire;
    let decodeError = null;
    try {
      body = decode(wire, encoding);
    } catch (error) {
      decodeError = error instanceof Error ? error.message : "decode failed";
    }

    return {
      body,
      decodeError,
      decodedBytes: body.length,
      encoding,
      ok: status >= 200 && status < 300 && decodeError === null,
      redirects,
      status,
      totalMs: performance.now() - startedAt,
      ttfbMs,
      wireBytes: wire.length,
    };
  } catch (error) {
    return {
      body: new Uint8Array(),
      decodeError: error instanceof Error ? error.message : "fetch failed",
      decodedBytes: 0,
      encoding: "",
      ok: false,
      redirects,
      status: 0,
      totalMs: performance.now() - startedAt,
      ttfbMs: performance.now() - startedAt,
      wireBytes: 0,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function assetUrls(html, pageUrl) {
  const urls = [];
  const tags = html.match(/<(script|link)\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const source = /(?:src|href)=["']([^"']+)["']/i.exec(tag);
    if (!source) continue;
    const raw = source[1];
    if (raw.startsWith("data:") || raw.startsWith("mailto:") || raw.startsWith("#")) continue;
    const resolved = new URL(raw, pageUrl);
    if (resolved.origin !== new URL(pageUrl).origin) continue;
    const lower = tag.toLowerCase();
    if (/\bnomodule\b/.test(lower)) continue;
    const isScript = lower.startsWith("<script");
    const isStyle =
      lower.includes("stylesheet") || lower.includes('as="style"') || lower.includes("as='style'");
    const isPreload = lower.includes("preload") || lower.includes("modulepreload");
    if (isScript || isStyle || isPreload)
      urls.push({ href: resolved.href, kind: isScript ? "script" : "other" });
  }
  return urls;
}

const errors = [];
const documentSamples = [];
const text = new TextDecoder();

for (let sample = 0; sample < samples; sample += 1) {
  const pages = [];
  for (const route of routes) {
    const url = new URL(route, `${base}/`).href;
    const result = await fetchUrl(url);
    const html = text.decode(result.body);
    const expected = defaultExpect[route];
    const matched = expected ? html.includes(expected) : result.ok;
    if (!result.ok || !matched) {
      errors.push({
        decodeError: result.decodeError,
        kind: "document",
        matched,
        route,
        sample,
        status: result.status,
      });
    }
    pages.push({ ...result, html, matched, route });
  }
  documentSamples.push(pages);
}

const reference = documentSamples.find((pages) => pages.every((page) => page.ok && page.matched));
const assetMap = new Map();
if (reference) {
  for (const page of reference) {
    const pageUrl = new URL(page.route, `${base}/`).href;
    for (const asset of assetUrls(page.html, pageUrl)) {
      const prior = assetMap.get(asset.href);
      assetMap.set(asset.href, { kind: prior?.kind === "script" ? "script" : asset.kind });
    }
  }
}

const assetPassTotals = [];
const assetBytesByUrl = new Map();
for (let pass = 0; pass < assetPasses; pass += 1) {
  let total = 0;
  for (const href of assetMap.keys()) {
    const result = await fetchUrl(href);
    if (!result.ok) {
      errors.push({
        decodeError: result.decodeError,
        href,
        kind: "asset",
        pass,
        status: result.status,
      });
      continue;
    }
    total += result.wireBytes;
    if (pass === assetPasses - 1) assetBytesByUrl.set(href, result.wireBytes);
  }
  assetPassTotals.push(total);
}

const documentTotals = documentSamples.map((pages) =>
  pages.reduce((sum, page) => sum + page.wireBytes, 0),
);
const assetMedian = median(assetPassTotals) ?? 0;
const documentMedian = median(documentTotals) ?? 0;
const journeyBytes = documentMedian + assetMedian;

const ttfbByRoute = Object.fromEntries(
  routes.map((route) => {
    const values = documentSamples.map(
      (pages) => pages.find((page) => page.route === route)?.ttfbMs ?? null,
    );
    const present = values.filter((value) => value !== null);
    return [route, { medianMs: median(present), rangeMs: range(present), samples: present }];
  }),
);

let criticalJsBytes = 0;
for (const [href, meta] of assetMap) {
  if (meta.kind === "script") criticalJsBytes += assetBytesByUrl.get(href) ?? 0;
}

const signinScripts = new Set();
const signinPage = reference?.find((page) => page.route === "/auth/signin");
if (signinPage) {
  const pageUrl = new URL("/auth/signin", `${base}/`).href;
  for (const asset of assetUrls(signinPage.html, pageUrl)) {
    if (asset.kind === "script") signinScripts.add(asset.href);
  }
}
const signinJsBytes = [...signinScripts].reduce(
  (sum, href) => sum + (assetBytesByUrl.get(href) ?? 0),
  0,
);

const successfulDocuments = documentSamples.flat().filter((page) => page.ok && page.matched).length;
const successfulAssets = assetBytesByUrl.size;
const work = successfulDocuments + successfulAssets * assetPasses;

const largestAssets = [...assetBytesByUrl.entries()]
  .map(([href, wireBytes]) => ({
    kind: assetMap.get(href)?.kind ?? "other",
    path: new URL(href).pathname,
    wireBytes,
  }))
  .sort((a, b) => b.wireBytes - a.wireBytes);

const report = {
  assetByteRange: range(assetPassTotals),
  assetBytes: assetMedian,
  assetCount: assetMap.size,
  assetPasses,
  base,
  criticalJsBytes,
  documentByteRange: range(documentTotals),
  documentBytes: documentMedian,
  encodings: reference?.map((page) => ({
    encoding: page.encoding,
    route: page.route,
    status: page.status,
  })),
  errorList: errors,
  errors: errors.length,
  journeyBytes,
  label,
  largestAssets,
  routes,
  samples,
  signinJsBytes,
  ttfbByRoute,
  work,
};

if (out) await Bun.write(out, `${JSON.stringify(report, null, 2)}\n`);

console.log(
  `errors=${report.errors} work=${report.work} journeyBytes=${report.journeyBytes} documentBytes=${report.documentBytes} assetBytes=${report.assetBytes} criticalJsBytes=${report.criticalJsBytes} signinJsBytes=${report.signinJsBytes}`,
);
console.log(JSON.stringify(report));
if (report.errors > 0) process.exitCode = 1;
