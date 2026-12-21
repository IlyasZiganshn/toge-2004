import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js"
import {MeshoptDecoder} from "meshoptimizer/decoder"
import type {Group} from "three"
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const models=new Map<string,Promise<Group>>()
export function asset(source:string){
 if(!models.has(source))models.set(source,loader.loadAsync(source).then(g=>g.scene))
 return models.get(source)!
}
