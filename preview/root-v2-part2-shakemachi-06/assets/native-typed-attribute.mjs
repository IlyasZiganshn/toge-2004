// T.Attr is Float32BufferAttribute in the embedded native renderer. Never use
// it for packed integer indices or normalized integer attributes.
export function nativeTypedAttribute(T,array,size,normalized=false){
 if(!ArrayBuffer.isView(array)||!Number.isInteger(size)||size<=0||array.length%size)throw Error('Invalid native typed geometry buffer');
 const a=new (T.BufferAttr??T.Attr)(array,size,!!normalized);
 if(a.array.constructor!==array.constructor||a.array.length!==array.length||a.itemSize!==size||!!a.normalized!==!!normalized)throw Error('Native BufferAttribute binding changed source type');
 return a;
}
export function nativeIndexAttribute(T,array){if(!(array instanceof Uint16Array||array instanceof Uint32Array||array instanceof Uint8Array))throw Error('Native index requires unsigned integer array');return nativeTypedAttribute(T,array,1,false)}
