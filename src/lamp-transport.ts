// A transparent aperture can admit an exterior lamp; roof steel, dashboard
// bulkhead and lower door cannot. Flight of light in the driver's rig frame.
// Dimensions in metres, feathered inside the frames for finite apertures.
export const CABIN_TRANSPORT = `
uniform mat4 uViewToCabin;
float kasBox(float v,float a,float b,float seam){return smoothstep(a-seam,a+seam,v)*(1.-smoothstep(b-seam,b+seam,v));}
float kasCabin(vec3 viewPoint, vec3 source){
 vec3 p=(uViewToCabin*vec4(viewPoint,1.)).xyz, l=(uViewToCabin*vec4(source,1.)).xyz, d=l-p;
 if(l.x> -1.15&&l.x<.57&&l.y>-.83&&l.y<.39&&l.z> -1.08&&l.z<1.6)return 1.;
 float transmission=.018;
 float df=d.z-.611*d.y;
 if(df < -.0001){float t=(-.945+.611*p.y-p.z)/df;
  if(t>=0.&&t<=1.){vec3 q=p+t*d;float wrap=pow((q.x+.35)/.95,2.);
    float open=kasBox(q.x,-1.22,.54,.025)*kasBox(q.y,-.30,.35-.075*wrap,.034);
    transmission=max(transmission,.68*open);}}
 if(abs(d.x)>.0001){float t=((d.x>0.?.55:-1.19)-p.x)/d.x;
  if(t>=0.&&t<=1.){vec3 q=p+t*d;float front=smoothstep(-.88,-.46,q.z);
    float open=kasBox(q.z,-.86,1.27,.05)*kasBox(q.y,-.24,.08+.235*front,.045);
    transmission=max(transmission,.54*open);}}
 if(d.z>.0001){float t=(1.62-p.z)/d.z;if(t>=0.&&t<=1.){vec3 q=p+t*d;transmission=max(transmission,.32*kasBox(q.x,-.99,.36,.04)*kasBox(q.y,-.08,.28,.05));}}
 return transmission;
}`;
// Beam cross-section in the first few metres is finite. A long-range
// candela projector and a delta emitter on a smooth nearby sheet otherwise
// yield a numerically singular reflection. Only THIS material/beam receives
// the response, not the output exposure, wet road, sun or lamp emission.
export const GUARDRAIL_INPUT=`
#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
{ float ksDistance=length(spotLight.position-geometryPosition);
float ksPeak=max(max(directLight.color.r,directLight.color.g),directLight.color.b);
float ksNear=1.-smoothstep(2.0,13.0,ksDistance);
directLight.color*=mix(1.,1./(1.+ksPeak/4.8),ksNear); }
#endif
`;
