import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "./bundle.mjs";
import { VISUAL_TOKENS, DARK_TOKENS } from "../src/js/browser/visual-tokens.js";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const templatePath = resolve(projectRoot, "src/html/index.template.html");
const cssPath = resolve(projectRoot, "src/css/main.css");
const jsPath = resolve(projectRoot, "src/js/main.js");
const outputPath = resolve(projectRoot, "dist/mind-mapper.html");

const [template, css, js] = await Promise.all([
  readFile(templatePath, "utf8"),
  readFile(cssPath, "utf8"),
  bundle(jsPath, resolve(projectRoot, "src/js")),
]);

function replaceExactlyOnce(source, marker, value) {
  const first = source.indexOf(marker);
  if (first < 0 || source.indexOf(marker, first + marker.length) >= 0) {
    throw new Error("Expected exactly one " + marker + " marker in HTML template");
  }
  return source.slice(0, first) + value + source.slice(first + marker.length);
}

// tab-guard (JS-modules, vendored unchanged) runs ahead of the app and keeps one tab in charge of the saved copy.
const tabGuard = "/* tab-guard 2.0.0, Copyright (c) 2026 LFC Foundry, MIT */\n" + (await readFile(resolve(projectRoot, "vendor/tab-guard/tab-guard.js"), "utf8")).replace(/\/\*[\s\S]*?\*\//g, ""); // its long header holds web addresses, which the built file may not

const cssVars = (tokens) => Object.entries(tokens).map(([role, value]) =>
  `  --${role.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())}: ${value};`).join('\n');
const tokenCss = ':root {\n' + cssVars(VISUAL_TOKENS) + '\n}\n:root[data-theme=dark] {\n' + cssVars(DARK_TOKENS) + '\n}';
const themedCss = replaceExactlyOnce(css, '/*__VISUAL_TOKENS__*/', tokenCss);
const html = replaceExactlyOnce(
  replaceExactlyOnce(template, "/*__APP_CSS__*/", themedCss.replace(/<\/style/gi, "<\\/style")),
  "/*__APP_JS__*/",
  (tabGuard + "\n" + js).replace(/<\/script/gi, "<\\/script"),
);

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, html, "utf8");
process.stdout.write("Built " + outputPath + "\n");
