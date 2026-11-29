import { writeFileSync, mkdirSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { dirname } from "node:path";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";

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
  if (encoding.includes("gzip")) return gunzipSync(body);
  if (encoding.includes("deflate")) return inflateSync(body);
  return body;
}

function fetchUrl(url, redirects = 0, startedAt = performance.now()) {
  const parsed = new URL(url);
  const request = parsed.protocol === "https:" ? httpsRequest : httpRequest;

  return new Promise((resolve) => {
    const req = request(
      parsed,
      {
        headers: {
          accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "accept-encoding": "gzip, deflate, br",
        },
        timeout: 10000,
      },
      (res) => {
        const chunks = [];
        let ttfbMs = null;
        res.on("data", (chunk) => {
          if (ttfbMs === null) ttfbMs = performance.now() - startedAt;
          chunks.push(chunk);
        });
        res.on("end", () => {
          const wire = Buffer.concat(chunks);
          if (ttfbMs === null) ttfbMs = performance.now() - startedAt;
          const status = res.statusCode ?? 0;
          const location = res.headers.location;
          if (location && status >= 300 && status < 400 && redirects < 5) {
            const nextUrl = new URL(location, url).href;
            void fetchUrl(nextUrl, redirects + 1, startedAt).then((followed) => {
              resolve({
                ...followed,
                wireBytes: wire.length + followed.wireBytes,
                redirects: redirects + 1 + (followed.redirects ?? 0),
              });
            });
            return;
          }

          const encoding = String(res.headers["content-encoding"] ?? "");
          let body = wire;
          let decodeError = null;
          try {
            body = decode(wire, encoding);
          } catch (error) {
            decodeError = error instanceof Error ? error.message : "decode failed";
          }

          resolve({
            ok: status >= 200 && status < 300 && decodeError === null,
            status,
            wireBytes: wire.length,
            decodedBytes: body.length,
            ttfbMs,
            totalMs: performance.now() - startedAt,
            encoding,
            body,
            decodeError,
            redirects,
          });
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (error) => {
      resolve({
        ok: false,
        status: 0,
        wireBytes: 0,
        decodedBytes: 0,
        ttfbMs: performance.now() - startedAt,
        totalMs: performance.now() - startedAt,
        encoding: "",
        body: Buffer.alloc(0),
        decodeError: error.message,
        redirects,
      });
    });
    req.end();
  });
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

for (let sample = 0; sample < samples; sample += 1) {
  const pages = [];
  for (const route of routes) {
    const url = new URL(route, `${base}/`).href;
    const result = await fetchUrl(url);
    const html = result.body.toString("utf8");
    const expected = defaultExpect[route];
    const matched = expected ? html.includes(expected) : result.ok;
    if (!result.ok || !matched) {
      errors.push({
        kind: "document",
        route,
        sample,
        status: result.status,
        decodeError: result.decodeError,
        matched,
      });
    }
    pages.push({ route, ...result, html, matched });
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
        kind: "asset",
        href,
        pass,
        status: result.status,
        decodeError: result.decodeError,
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
    path: new URL(href).pathname,
    wireBytes,
    kind: assetMap.get(href)?.kind ?? "other",
  }))
  .sort((a, b) => b.wireBytes - a.wireBytes);

const report = {
  label,
  base,
  routes,
  samples,
  assetPasses,
  errors: errors.length,
  errorList: errors,
  work,
  journeyBytes,
  documentBytes: documentMedian,
  assetBytes: assetMedian,
  assetByteRange: range(assetPassTotals),
  documentByteRange: range(documentTotals),
  criticalJsBytes,
  signinJsBytes,
  assetCount: assetMap.size,
  ttfbByRoute,
  encodings: reference?.map((page) => ({
    route: page.route,
    encoding: page.encoding,
    status: page.status,
  })),
  largestAssets,
};

if (out) {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
}

console.log(
  `errors=${report.errors} work=${report.work} journeyBytes=${report.journeyBytes} documentBytes=${report.documentBytes} assetBytes=${report.assetBytes} criticalJsBytes=${report.criticalJsBytes} signinJsBytes=${report.signinJsBytes}`,
);
console.log(JSON.stringify(report));
if (report.errors > 0) process.exitCode = 1;
