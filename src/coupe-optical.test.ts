import {describe,it,expect} from "vitest";
import {reflectorResponse as lamp,dippedDistribution as dipped} from "./coupe-optical";
describe("Gunma road coupe traffic reflector",()=>{
 it("keeps a physical near aperture, not a two metre disk",()=>{const r=lamp(4,3.6,.6,.3);expect(r.width).toBeLessThan(.4);expect(r.halo).toBeLessThan(.06);expect(r.face).toBeGreaterThan(.4)});
 it("has stronger on-axis light without blanking the wet road emitter",()=>{expect(lamp(35,0,0,35).halo).toBeGreaterThan(lamp(35,34,4,2).halo);expect(lamp(35,0,0,35).face).toBeGreaterThan(1)});
 it("has finite bounded continuous response through a passing vehicle",()=>{let last=0;for(let d=0;d<=160;d+=.25){const r=lamp(d,3.6,.49,d-2);expect(r.width).toBeLessThan(1.01);expect(Number.isFinite(r.halo)).toBe(true);if(d>0)expect(Math.abs(r.halo-last)).toBeLessThan(.03);last=r.halo}});
});

describe("oncoming dipped photometry",()=>{it("throws onto the road, not the other driver at eye height",()=>{expect(dipped(.02,.045)).toBeLessThan(dipped(.02,-.055)*.08);expect(dipped(0,-.055)).toBeGreaterThan(.75)});it("retains the left shoulder kick without lifting the opposite cutoff",()=>{expect(dipped(-.17,.004)).toBeGreaterThan(dipped(.17,.004)*3);for(const x of [-.45,0,.4])for(const y of [-.35,-.05,0,.18]){const a=dipped(x,y);expect(a).toBeGreaterThanOrEqual(0);expect(a).toBeLessThanOrEqual(1)}})});
