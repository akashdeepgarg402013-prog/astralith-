export function transitPose(kind,time,duration=4.8){const p=Math.min(1,Math.max(0,time/duration)),second=p>=.5,q=second?(p-.5)*2:p*2,ease=q*q*(3-2*q);return {p,second,done:p===1,fade:Math.max(0,1-Math.abs(p-.5)/.1),height:kind==='launch'?18*ease:18*(1-ease),thrust:kind==='launch'?.4+.6*ease:1-.5*ease};}

// Final half of arrival: brake above the pad, settle, then shut down.
export function landingPose(q){
 q=Math.max(0,Math.min(1,q));const travel=Math.min(1,q/.88),remaining=1-travel;
 return {height:42*remaining**2,offset:12*remaining**3,tilt:-.13*remaining,
 thrust:q<.88?.45+.5*Math.sin(travel*Math.PI):Math.max(0,(1-q)/.12)*.45,
 dust:Math.max(0,1-(42*remaining**2)/9)*(1-Math.max(0,(q-.88)/.12)*.6),
 settle:q>=.88?-.12*Math.sin((q-.88)/.12*Math.PI):0};
}
