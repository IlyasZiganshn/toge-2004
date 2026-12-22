import {it,expect} from 'vitest';import{fitCapture}from'./recorder';
it('preserves the full camera rather than stretching or cropping at FHD',()=>{expect(fitCapture(640,360)).toEqual({x:0,y:0,width:1920,height:1080});expect(fitCapture(1024,768)).toEqual({x:240,y:0,width:1440,height:1080});expect(fitCapture(390,844)).toEqual({x:710,y:0,width:500,height:1080});});
