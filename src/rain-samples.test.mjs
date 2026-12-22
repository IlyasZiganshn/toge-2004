import{describe,it,expect}from'vitest';import{rainSamples}from'./rain-samples';
describe('boot-safe rain plates',()=>{it('yields repeatedly, caps rate, produces finite stereo PCM without any browser audio graph',async()=>{
 for(const glass of [false,true]){let t=0,turns=0;const p=await rainSamples(glass,192000,async()=>{turns++},()=>t+=.4);expect(turns).toBeGreaterThan(5);expect(p.sr).toBe(24000);expect(p.a.length).toBe(Math.round(p.sr*(glass?5.7:6.9)));let aa=0,bb=0,ab=0;for(let i=0;i<p.N;i++){aa+=p.a[i]*p.a[i];bb+=p.b[i]*p.b[i];ab+=p.a[i]*p.b[i]}expect(aa/p.N).toBeGreaterThan(.00005);expect(bb/p.N).toBeGreaterThan(.00005);expect(ab/Math.sqrt(aa*bb)).toBeLessThan(.999);expect(p.maxSlice).toBeLessThan(5)}
})})
