import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,meshopt} from '@gltf-transform/functions';import {MeshoptEncoder} from 'meshoptimizer';
await MeshoptEncoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const d=await io.read('models/kaido/Kaido.glb');await d.transform(weld(),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:14,quantizeTexcoord:14}));await io.write('models/packed/Kaido.glb',d);
