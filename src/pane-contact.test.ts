import {expect,it} from "vitest";
import {lipEdge,lipMounts,paneDepth,paneUV,swept} from "./pane-contact";
import {race,raceId} from "./events";
it("keeps both blade edges within 1 mm of the curved glazing throughout a sweep",()=>{
  for(const mount of lipMounts)for(let n=0;n<=100;n++)for(const p of Object.values(lipEdge(mount,1.46*n/100)))expect(Math.abs(p.z-paneDepth(p.x,p.y))).toBeLessThan(.00101);
});
it("clears the swept rubber interval, not its entire radial sector",()=>{
  const m=lipMounts[0], edge=(s:number)=>{const {inner,outer}=lipEdge(m,s);return {inner:paneUV(inner.x,inner.y),outer:paneUV(outer.x,outer.y)};};
  const quad={from:edge(.43),to:edge(.51)}, mid=edge(.47);
  expect(swept(quad,{x:(mid.inner.x+mid.outer.x)/2,y:(mid.inner.y+mid.outer.y)/2})).toBe(true);
  expect(swept(quad,paneUV(m.x,m.y))).toBe(false);
  expect(swept({from:mid,to:mid},mid.inner)).toBe(false);
});
it("keeps rain and dry Sprint ghost, ranking and best IDs apart",()=>{
 expect(raceId(race("sprint",2004,0))).not.toBe(raceId(race("sprint",2004,1)));
});
