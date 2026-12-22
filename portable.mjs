// Create a classic deferred entry for file://, where module scripts require CORS.
import { readFile, writeFile, readdir } from "node:fs/promises";
const html = await readFile("dist/index.html", "utf8");
const entry = html.match(
  /<script type="module" crossorigin src="(.+?)"><\/script>/,
);
if (!entry) throw Error("Expected a single Vite module entry");
const js = await readFile("dist/" + entry[1], "utf8");
// Local origins cannot upload external file:// images to WebGL. Embed the same licensed
// textures for double-click Play.html only, without increasing the hosted module download.
const textures=Object.fromEntries(await Promise.all((await readdir("dist/textures")).filter(n=>/\.(jpg|webp|png)$/.test(n)).map(async n=>["./textures/"+n,"data:image/"+(n.endsWith(".jpg")?"jpeg":n.split(".").pop())+";base64,"+(await readFile("dist/textures/"+n)).toString("base64")])));
const classic = "globalThis.togePortableTextures="+JSON.stringify(textures)+";\n"+'(async()=>{"use strict";\n' + js + "\n})();";
new Function(classic);
await writeFile("dist/assets/portable.js", classic);
await writeFile(
  "dist/Play.html",
  html
    .replace(entry[0], '<script defer src="./assets/portable.js"></script>')
    .replace('stylesheet" crossorigin', 'stylesheet"'),
);
