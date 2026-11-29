import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { Glob } from "bun";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(name);
  return at !== -1 && args[at + 1] ? args[at + 1] : fallback;
};
const command = flag("--command", "bun run build");
const out = flag("--out", "perf-baseline.json");
const sourceRoots = ["app", "lib", "tests"];

async function walk(dir) {
  const files = [];
  const glob = new Glob("**/*");
  try {
    for await (const file of glob.scan({ cwd: dir, dot: true, onlyFiles: true })) {
      files.push(join(dir, file));
    }
  } catch {
    return [];
  }
  return files;
}

async function countSourceLines() {
  let lines = 0;
  for (const sourceRoot of sourceRoots) {
    for (const file of await walk(join(root, sourceRoot))) {
      if (/\.(ts|tsx|mjs|js)$/.test(file))
        lines += (await Bun.file(file).text()).split("\n").length;
    }
  }
  return lines;
}

async function dirBytes(dir) {
  const files = await walk(dir);
  return files.reduce((sum, file) => sum + Bun.file(file).size, 0);
}

async function peakRssKb(file) {
  if (!(await Bun.file(file).exists())) return 0;
  const values = (await Bun.file(file).text()).split("\n").filter(Boolean).map(Number);
  return Math.max(0, ...values);
}

const rssFile = join(tmpdir(), `perf-rss-${process.pid}.txt`);
const preload = join(tmpdir(), `perf-rss-preload-${process.pid}.mjs`);
await Bun.write(
  preload,
  `import { appendFileSync } from "node:fs";
process.on("exit", () => {
  try {
    appendFileSync(process.env.PERF_RSS_FILE, String(process.resourceUsage().maxRSS) + "\\n");
  } catch {}
});
`,
);

const started = Date.now();
const parts = command.split(/\s+/).filter(Boolean);
const bunCommand = parts[0] === "bun" ? parts.slice(1) : null;
const child = bunCommand
  ? Bun.spawn(["bun", "--preload", preload, ...bunCommand], {
      cwd: root,
      env: { ...process.env, PERF_RSS_FILE: rssFile },
      stderr: "inherit",
      stdout: "inherit",
    })
  : Bun.spawn(["sh", "-c", command], {
      cwd: root,
      env: { ...process.env, PERF_RSS_FILE: rssFile },
      stderr: "inherit",
      stdout: "inherit",
    });
const code = await child.exited;
if (code) process.exitCode = code;

const report = {
  buildMs: Date.now() - started,
  command,
  generatedAt: new Date().toISOString(),
  peakRssKb: await peakRssKb(rssFile),
  serverOutputBytes: await dirBytes(join(root, ".next", "server")),
  sourceLines: await countSourceLines(),
  staticClientBytes: await dirBytes(join(root, ".next", "static")),
};
await Bun.write(join(root, out), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report));
await Bun.file(preload).delete();
await Bun.file(rssFile).delete();
