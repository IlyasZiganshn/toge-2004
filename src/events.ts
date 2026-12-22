export type Profile="normal"|"up"|"down"
export type Race={type:"sprint"|"up"|"down"|"daily";seed:number;profile:Profile;date:string;weather:number}
export function tokyoDate(now=Date.now()){
 return new Date(now+9*3600_000).toISOString().slice(0,10)
}
export function race(type:string,seed:number,weather:number,date=tokyoDate()):Race{
 if(type==="daily"){
  const day=Math.floor(Date.parse(date+"T00:00:00Z")/86400000)
  const dailySeed=1+((day*7919+2004)%999999)
  return {type,date,seed:dailySeed,profile:day%2?"up":"down",weather:[1,2,0,3,4][day%5]}
 }
 if(type==="up"||type==="down")return {type,seed,weather,date:"",profile:type}
 return {type:"sprint",seed,weather,date:"",profile:"normal"}
}
export function timed(mode:string){
 return mode==="sprint"||mode==="daily"||mode==="up"||mode==="down"
}
export function raceId(r:Race){
 if(r.type==="sprint")return "sprint-"+r.seed+"-"+r.weather
 return r.type==="daily"?"daily-"+r.date:r.type+"-"+r.seed+"-"+r.weather
}
export function grade(time:number,hits:number){
 const score=time+hits*5
 return score<120?"S":score<145?"A":score<175?"B":score<215?"C":"D"
}
