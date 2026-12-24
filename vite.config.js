import {defineConfig} from 'vite';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';
const models=[['Coupe','gunma-coupe','__COACHWORK_PATH__'],['Kaido','kaido-gunma','__KAIDO_PATH__'],['Crag','tanigawa-rock','__CRAG_PATH__']].map(([file,slug,key])=>{const bytes=readFileSync(new URL('./models/packed/'+file+'.glb',import.meta.url));return {bytes,path:'models/'+slug+'-'+createHash('sha256').update(bytes).digest('hex').slice(0,12)+'.glb',key};});
export default defineConfig({
  assetsInclude:['**/*.glb'],
  build:{rolldownOptions:{input:{main:'index.html',slice:'slice.html'}}},
  define:Object.fromEntries(models.map(x=>[x.key,JSON.stringify('./'+x.path)])),
  plugins:[{name:'independent-blender-models',generateBundle(){for(const m of models)this.emitFile({type:'asset',fileName:m.path,source:m.bytes});},configureServer(s){s.middlewares.use((req,res,next)=>{const m=models.find(x=>'/'+x.path===req.url?.split('?')[0]);if(!m)return next();res.setHeader('Content-Type','model/gltf-binary');res.end(m.bytes);});}}]
});
