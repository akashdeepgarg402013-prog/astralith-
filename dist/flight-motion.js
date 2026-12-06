import * as T from './vendor/three.module.js';
// Assisted flight: smooth controls with automatic braking, not orbital physics.
export function createFlightMotion(){
 const velocity=new T.Vector3(),direction=new T.Vector3(0,0,-1),orientation=new T.Quaternion();
 let yaw=0,pitch=0,bank=0;
 const attitude=()=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,bank,'YXZ')).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2));
 return {velocity,direction,orientation,reset(y=0,p=0){yaw=y;pitch=p;bank=0;velocity.set(0,0,0);orientation.copy(attitude());},update(dt,input){
 const turn=Math.atan2(Math.sin(input.yaw-yaw),Math.cos(input.yaw-yaw));
 yaw+=turn*(1-Math.exp(-dt*5));pitch=T.MathUtils.lerp(pitch,input.pitch,1-Math.exp(-dt*5));
 direction.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
 bank=T.MathUtils.lerp(bank,T.MathUtils.clamp(turn*.7-input.strafe*.18,-.45,.45),1-Math.exp(-dt*6));orientation.copy(attitude());
 const right=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 const target=direction.clone().multiplyScalar(input.thrust).addScaledVector(right,input.strafe*.65);target.y+=input.lift*.65;
 if(target.length()>1)target.normalize();target.multiplyScalar(input.boost?160:35);
 if(input.brake)target.set(0,0,0);
 velocity.lerp(target,1-Math.exp(-dt*(input.brake?8:target.lengthSq()?2.2:5)));
 if(velocity.length()<.02)velocity.set(0,0,0);
 return velocity.clone().multiplyScalar(dt);
 }};
}
