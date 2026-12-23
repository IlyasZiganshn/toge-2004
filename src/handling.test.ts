import {it,expect} from 'vitest'
import {Vehicle} from './vehicle'
const dt=1/120
it("keeps reverse progressive and reports absolute speed",()=>{
 const c=new Vehicle()

 for(let i=0;i<240;i++){
   const prev=c.v
   c.step(dt,0,1,0,false,0,0,0)
   expect(prev-c.v).toBeLessThan(.025)
 }
 expect(c.gear).toBe(0)
 expect(c.s).toBeLessThan(-1)
 expect(c.v).toBeLessThan(-1)
 expect(c.indicatedSpeed).toBeLessThan(12)
 for(let i=0;i<480;i++)c.step(dt,0,1,0,false,0,0,0)
 expect(c.indicatedSpeed).toBeCloseTo(18.72,1)
})
it("responds promptly to turn in and opposite lock",()=>{
 const c=new Vehicle()
 for(let i=0;i<15;i++)c.step(dt,0,0,1,false,0,0,0)
 expect(c.steer).toBeGreaterThan(.65)
 for(let i=0;i<6;i++)c.step(dt,0,0,-1,false,0,0,0)
 expect(c.steer).toBeLessThan(0)
})
it("locks the rear, holds a slide and recovers with opposite lock",()=>{
 const c=new Vehicle()
 c.v=15;c.gear=2;c.rpm=3750;c.auto=false
 let peak=0, held=0, slip=0
 for(let i=0;i<250;i++){
  c.step(dt,i<76?.08:i<126?.88:.34,0,i<82?.94:i<153?-.72:.4,i>=20&&i<76,.8,.018,0)
  slip=Math.abs(Math.atan2(c.lateral,c.v)*180/Math.PI)
  peak=Math.max(peak,slip)
  if(slip>10)held+=dt
  if(i===60) expect(c.wheels[2].slipRatio).toBeLessThan(-.7)
 }
 expect(peak).toBeGreaterThan(15)
 expect(held).toBeGreaterThan(.5)
 expect(slip).toBeLessThan(2)
 expect(c.hits).toBe(0)
})
it.each([0,1])("measures acceleration and gear transitions at wetness %i",wet=>{
 const c=new Vehicle()
 let hundred=0, shifts=0
 for(let i=1;i<=1440;i++){
  const gear=c.displayedGear
  c.step(dt,1,0,0,false,wet,0,0)
  if(gear!==c.displayedGear){shifts++;expect(c.shiftTime).toBeLessThan(.24)}
  expect(Math.abs(c.indicatedSpeed-c.v*3.6)).toBeLessThan(1.5)
  if(!hundred && c.v*3.6>=100)hundred=i/120
 }
 console.log('sprint',wet,hundred,c.v*3.6,c.rpm)
 expect(shifts).toBeGreaterThanOrEqual(2)
 expect(hundred).toBeGreaterThan(4)
 expect(Math.abs(c.indicatedSpeed-c.v*3.6)).toBeLessThan(2)
})

it("waits for reverse engagement before moving and turns wheels backwards",()=>{
 const c=new Vehicle()
 c.shift(-1)
 for(let i=0;i<30;i++)c.step(dt,0,1,0,false,0,0,0)
 expect(c.s).toBe(0)
 for(let i=0;i<90;i++)c.step(dt,0,1,0,false,0,0,0)
 expect(c.wheels.every(w=>(w.omega??0)<0)).toBe(true)
})

it("blips the intake during a downshift without driving through the open clutch",()=>{
 const c=new Vehicle()
 c.auto=false;c.gear=3;c.v=20;c.rpm=3400
 c.shift(-1)
 let peak=0
 for(let i=0;i<60;i++){
   c.step(dt,0,0,0,false,0,0,0)
   if(c.clutch===0)peak=Math.max(peak,c.engineLoad)
 }
 expect(peak).toBeGreaterThan(.35)
 expect(c.engineLoad).toBe(0)
 expect(c.rpm).toBeGreaterThan(4400)
})
