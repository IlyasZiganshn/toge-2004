import {it,expect} from 'vitest'
import {tokyoDate,race,raceId,grade} from './events'
import {route} from './road'
import {Vehicle} from './vehicle'
it("chooses the daily by the day in Japan regardless of the local profile",()=>{
 const d=tokyoDate(Date.parse("2026-12-21T15:00:00Z"))
 expect(d).toBe("2026-12-22")
 expect(race("daily",123,4,d)).toEqual(race("daily",1,0,d))
 expect(raceId(race("up",123,0))).not.toBe(raceId(race("down",123,0)))
 expect(grade(119,0)).toBe('S')
 expect(grade(119,1)).toBe('A')
})
it("rebuilds the stream on a new event and returns to the original line",()=>{
 const road=route(2004)
 const saved=road.point(460,-1.65)
 for(const kind of ['down','up'] as const){
  road.configure(211,kind)
  expect(road.height(2000)-road.height(0)).toBeCloseTo(kind==='up'?134:-134,6)
  let max=0,edge=1
  for(let s=0;s<2000;s++){
    const a=road.point(s),b=road.point(s+1)
    max=Math.max(max,Math.abs(b.y-a.y))
    edge=Math.min(edge,a.z-b.z)
  }
  expect(max).toBeLessThan(.11)
  expect(edge).toBeGreaterThan(.075)
 }
 road.configure(2004,"normal")
 expect(saved.distanceTo(road.point(460,-1.65))).toBeLessThan(.000001)
})
it.each(["up","down"] as const)("can complete %s with only public driving inputs",profile=>{
 const {angle,height}=route(2004,profile),car=new Vehicle()
 for(let i=0;car.s<2000&&i<230*120;i++){
   const {v,x,yaw,yawRate,s}=car
   const ahead=s+v*.38
   const k=angle(ahead+.5)-angle(ahead-.5)
   const steer=((2.55+.003*v*v)*k-.065*(x+1.65)-.72*yaw-.105*(yawRate-v*k))/(.034+.48/(1+.032*v*v))
   car.step(1/120,Math.min(1,Math.max(0,.12+.4*(12.5-v))),Math.min(1,Math.max(0,.28*(v-13))),steer,false,1,angle(s+.5)-angle(s-.5),height(s+.5)-height(s-.5))
 }
 expect(car.s).toBeGreaterThanOrEqual(2000)
 expect(car.hits).toBe(0)
})

it("keeps wet and dry Sprint records and ghost keys separate without rewriting legacy data",()=>{
 const wet=raceId(race("sprint",2004,0))
 const dry=raceId(race("sprint",2004,1))
 expect(wet).toBe("sprint-2004-0")
 expect(dry).toBe("sprint-2004-1")
 expect(wet).not.toBe(dry)
 expect(wet).not.toBe("2004")
})
