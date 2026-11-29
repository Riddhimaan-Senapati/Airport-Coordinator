import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

import tailwind from "@tailwindcss/postcss";
import { transform } from "lightningcss";
import postcss from "postcss";

const result = await postcss([tailwind()]).process(readFileSync("app/public-entry.css"), {
  from: "app/public-entry.css",
});
const minified = transform({
  filename: "public.css",
  code: Buffer.from(reduce(result.css)),
  minify: true,
});
mkdirSync("public", { recursive: true });
writeFileSync("public/public.css", minified.code);
console.log(`public.css raw=${minified.code.length} gzip=${gzipSync(minified.code).length}`);

function reduce(css) {
  const text = String(css);
  const properties = slice(text, "@layer properties", "@layer theme");
  const theme = slice(text, "@layer theme", "@layer base");
  const utilitiesAt = text.indexOf("@layer utilities");
  if (utilitiesAt < 0) throw new Error("Missing @layer utilities in compiled CSS.");
  const rules = text.slice(utilitiesAt);
  const reset =
    "@layer base{*,:before,:after{box-sizing:border-box;border:0 solid;margin:0;padding:0}html{line-height:1.5}body{margin:0;background:#f8fafc;color:#0f172a;font-family:Arial,Helvetica,sans-serif}h1,h2,h3,h4,h5,h6{font-size:inherit;font-weight:inherit}a{color:inherit;text-decoration:inherit}svg{display:block;vertical-align:middle}button,input,select{font:inherit;color:inherit;background-color:transparent;border-radius:0}}";
  return `${properties}${theme}${reset}${rules}`;
}

function slice(text, start, end) {
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from < 0 || to < 0 || to <= from) throw new Error(`Missing ${start} in compiled CSS.`);
  return text.slice(from, to);
}
