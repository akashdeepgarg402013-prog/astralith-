// Deliberately compressed world units, not astronomical distances or ephemerides.
export const layout=[
 ['sun',0,34,0],['mercury',110,5,.4],['venus',180,9,1.3],['earth',260,10,2.2],['mars',350,7,3.1],['jupiter',490,27,4],['saturn',650,23,4.8],['uranus',800,17,5.7],['neptune',950,16,6.5],
 ['elysian',1250,12,2.6],['cinder',1450,11,3.5],['nivalis',1650,13,4.4]
].map(([id,orbit,radius,angle])=>({id,orbit,radius,position:{x:Math.cos(angle)*orbit,y:0,z:Math.sin(angle)*orbit}}));
export function nearestBody(position){let best=null;for(const body of layout){const distance=Math.hypot(position.x-body.position.x,position.y-body.position.y,position.z-body.position.z)-body.radius;if(!best||distance<best.altitude)best={...body,altitude:distance};}return best;}
export function canLand(position){const b=nearestBody(position);return b.id!=='sun'&&b.altitude<=14;}
// Swept sphere collision prevents a boosted craft tunnelling through a planet.
export function safeFlightStep(start,delta){let fraction=1;for(const b of layout){const x=start.x-b.position.x,y=start.y-b.position.y,z=start.z-b.position.z,r=b.radius+2;const a=delta.x**2+delta.y**2+delta.z**2;if(a===0)continue;const c=x*x+y*y+z*z-r*r,dot=x*delta.x+y*delta.y+z*delta.z;if(c<=.001){if(dot<0)fraction=0;continue;}const disc=dot*dot-a*c;if(disc>=0){const t=(-dot-Math.sqrt(disc))/a;if(t>=0&&t<fraction)fraction=Math.max(0,t-.00001);}}return {x:start.x+delta.x*fraction,y:start.y+delta.y*fraction,z:start.z+delta.z*fraction};}
