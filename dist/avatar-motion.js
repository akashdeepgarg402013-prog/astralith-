import * as T from './vendor/three.module.js';
export function createAvatarMotion(root){
 const bones=new Map();root.traverse(o=>{if(o.isBone)bones.set(o.name,{bone:o,rest:o.quaternion.clone()});});
 const v=new T.Vector3(),target=new T.Vector3(),parentQ=new T.Quaternion(),delta=new T.Quaternion(),rootQ=new T.Quaternion();
 function aim(name,childName,direction){const b=bones.get(name)?.bone,c=bones.get(childName)?.bone;if(!b||!c)return;root.updateWorldMatrix(true,true);root.getWorldQuaternion(rootQ);b.parent.getWorldQuaternion(parentQ);target.copy(direction).applyQuaternion(rootQ).applyQuaternion(parentQ.invert()).normalize();v.copy(c.position).applyQuaternion(b.quaternion).normalize();delta.setFromUnitVectors(v,target);b.quaternion.premultiply(delta);b.updateWorldMatrix(false,true);}
 let blend=0,phase=0,runBlend=0,airBlend=0,wasAir=false,landing=0;
 return {bones,update(dt,{moving=false,running=false,jumping=false,speed=moving?(running?5.5:2.6):0,time=0}={}){
 blend=T.MathUtils.lerp(blend,moving?1:0,1-Math.exp(-dt*10));runBlend=T.MathUtils.lerp(runBlend,running?1:0,1-Math.exp(-dt*7));airBlend=T.MathUtils.lerp(airBlend,jumping?1:0,1-Math.exp(-dt*15));if(wasAir&&!jumping)landing=1;wasAir=jumping;landing=Math.max(0,landing-dt*5);phase+=dt*(speed/(2.0+runBlend*.8))*Math.PI*2;for(const {bone,rest} of bones.values())bone.quaternion.copy(rest);
 const amplitude=(.6+runBlend*.22)*blend;
 for(let i=0;i<2;i++){const side=i===0?'Left':'Right',sign=i===0?1:-1,swing=Math.sin(phase+i*Math.PI)*amplitude;const leg=T.MathUtils.lerp(swing,.35,airBlend)-landing*.15,knee=T.MathUtils.lerp(Math.max(0,swing)*1.4+.08*blend,.85,airBlend)+landing*.35;
 aim(side+'UpLeg',side+'Leg',new T.Vector3(sign*.16,-Math.cos(leg),Math.sin(leg)));
 aim(side+'Leg',side+'Foot',new T.Vector3(sign*.045,-Math.cos(leg-knee),Math.sin(leg-knee)));
 const arm=T.MathUtils.lerp(-swing*1.05,.6,airBlend);
 aim(side+'Arm',side+'ForeArm',new T.Vector3(sign*(jumping?.35:.24),-Math.cos(arm),Math.sin(arm)));
 aim(side+'ForeArm',side+'Hand',new T.Vector3(sign*.14,-Math.cos(arm+.3+runBlend*.5),Math.sin(arm+.3+runBlend*.5)));
 aim(side+'Foot',side+'ToeBase',new T.Vector3(sign*.07,-.14,1));
 }
 const spine=bones.get('Spine2')?.bone;if(spine){spine.rotateY(Math.sin(phase)*.07*blend);}
 const head=bones.get('Head')?.bone;if(head)head.rotateY(Math.sin(time*.7)*.025*(1-blend));root.updateWorldMatrix(true,true);
 }};
}
