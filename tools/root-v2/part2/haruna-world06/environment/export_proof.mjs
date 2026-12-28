// Only analytic geometry present in the game; no external/model/library image inputs.
import {geometry,SURFACES} from './boathouse-geometry.mjs';import {OBJECTS} from './lake-lot.mjs';
console.log(JSON.stringify({surfaces:SURFACES,objects:OBJECTS.map(o=>({...o,mesh:geometry(o.key,0)}))}));
