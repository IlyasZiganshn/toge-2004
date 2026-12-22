import {it,expect} from "vitest";
import * as T from "three";
import {beam,guardrails,support} from "./barrier";
import {roadEdge} from "./roadside";
import {route} from "./road";
import {Vehicle} from "./vehicle";

it("keeps the parking taper on the physical rail line on successive loops",()=>{
  const car=new Vehicle();
  const {point}=route(2004);
  for(const loop of [0,640]){
    const start=loop+192;
    const geometry=beam(point,start,start+64,-1);
    const positions=geometry.getAttribute("position");
    const stride=positions.count/65;
    car.x=-2;
    for(let i=0;i<=64;i++){
      car.s=start+i;
      const visible=new T.Vector3().fromBufferAttribute(positions,i*stride+3);
      visible.y-=.5;
      expect(visible.distanceTo(point(car.s,-(car.clearance()+.86)))).toBeLessThan(.0001);
      expect(roadEdge(car.s,1)).toBe(4.36);
    }
    expect(roadEdge(start,-1)).toBe(4.36);
    expect(roadEdge(start+32,-1)).toBeCloseTo(7.41);
    expect(roadEdge(start+64,-1)).toBe(4.36);
  }
});

it("shares post geometry across streaming chunks and releases the individual span",()=>{
  const rails=guardrails(route(2004).point,new T.Texture());
  const group=new T.Group();
  rails.build(group,0,64,1);
  rails.build(group,64,128,1);
  const [span,post,,next]=group.children as T.Mesh[];
  let disposed=0;
  span.geometry.addEventListener("dispose",()=>disposed++);
  post.geometry.addEventListener("dispose",()=>disposed++);
  expect(post.geometry).toBe(next.geometry);
  rails.release(span);
  rails.release(post);
  expect(disposed).toBe(1);
  rails.update(90);
  expect(post.geometry).not.toBe(next.geometry);
  expect(support(false).index!.count).toBeLessThan(support(true).index!.count/3);
});
