import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

let hrefs: string[] | undefined;

export function stylesheetHrefs() {
  if (hrefs) return hrefs;
  const root = join(process.cwd(), ".next/static");
  const found = walkCss(root).map(
    (file) => `/_next/static/${relative(root, file).split(sep).join("/")}`,
  );
  if (found.length === 0) throw new Error("Compiled CSS chunk is missing.");
  hrefs = found;
  return hrefs;
}

function walkCss(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walkCss(path));
    else if (entry.name.endsWith(".css")) found.push(path);
  }
  return found;
}
