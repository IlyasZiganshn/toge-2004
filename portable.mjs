// Create a classic deferred entry for file://, where module scripts require CORS.
import { readFile, writeFile } from "node:fs/promises";
const html = await readFile("dist/index.html", "utf8");
const entry = html.match(
  /<script type="module" crossorigin src="(.+?)"><\/script>/,
);
if (!entry) throw Error("Expected a single Vite module entry");
const js = await readFile("dist/" + entry[1], "utf8");
const classic = '(async()=>{"use strict";\n' + js + "\n})();";
new Function(classic);
await writeFile("dist/assets/portable.js", classic);
await writeFile(
  "dist/Play.html",
  html
    .replace(entry[0], '<script defer src="./assets/portable.js"></script>')
    .replace('stylesheet" crossorigin', 'stylesheet"'),
);
