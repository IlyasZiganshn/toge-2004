import {expect,it} from 'vitest';import{FrameWindow}from'./frame-profile';
it('uses a bounded rolling frame history and nearest-rank percentiles',()=>{const w=new FrameWindow(4);[0,NaN,8,16,21,110].forEach(x=>w.add(x));expect(w.read()).toEqual({n:4,p50:16,p95:110,p99:110,over33:1});[12,14,16,16].forEach(x=>w.add(x));expect(w.read().p99).toBe(16);w.reset();expect(w.read().n).toBe(0)});
