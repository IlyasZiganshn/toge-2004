import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const bytes=readFileSync(new URL("./models/packed/Coupe.glb",import.meta.url));
const path="models/gunma-coupe-"+createHash("sha256").update(bytes).digest("hex").slice(0,12)+".glb";
export default defineConfig({assetsInclude:["**/*.glb"],define:{__COACHWORK_PATH__:JSON.stringify("./"+path)},plugins:[{
 name:"original-coupe-delivery",generateBundle(){this.emitFile({type:"asset",fileName:path,source:bytes});},
 configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url?.split("?")[0]==="/"+path){res.setHeader("Content-Type","model/gltf-binary");res.end(bytes);}else next();});}
}]});
