import * as T from './vendor/three.module.js';
import {layout} from './solar-system.js';
import {heightAt} from './environments.js';
import {batchGroup} from './model-kit.js';

export const fieldSites={station:[18,18],lander:[-15,-18],sediments:[-22,-26],pressure:[-40,20]};
export function satellitePosition(){const p=layout.find(b=>b.id==='earth').position;return new T.Vector3(p.x-8,9,p.z+38);}

function kit(){
 const root=new T.Group();
 const metal=new T.MeshStandardMaterial({color:'#bdc2bb',metalness:.65,roughness:.4});
 const foil=new T.MeshStandardMaterial({color:'#b59241',metalness:.7,roughness:.5});
 const dark=new T.MeshStandardMaterial({color:'#293b40',metalness:.45,roughness:.6});
 const solar=new T.MeshStandardMaterial({color:'#244e78',metalness:.5,roughness:.3});
 const signal=new T.MeshBasicMaterial({color:'#eec67d'});
 function mesh(geo,mat,x=0,y=0,z=0,parent=root){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
 const box=(w,h,d,mat,x,y,z,parent)=>mesh(new T.BoxGeometry(w,h,d),mat,x,y,z,parent);
 const rod=(a,b,r=.04,mat=metal,parent=root)=>{const p=new T.Vector3(...a),q=new T.Vector3(...b),o=mesh(new T.CylinderGeometry(r,r,p.distanceTo(q),8),mat,0,0,0,parent);o.position.copy(p).add(q).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());return o;};
 return {root,metal,foil,dark,solar,signal,mesh,box,rod};
}
export function createRelay(){
 const k=kit(),{root,metal,foil,dark,solar,signal,mesh,box,rod}=k;
 box(1.4,1.8,1.3,foil,0,0,0);
 box(1.5,.15,1.4,dark,0,.96,0);box(1.5,.15,1.4,dark,0,-.96,0);
 for(const side of [-1,1]){
  rod([0,0,0],[side*3.2,0,0],.07);
  box(3,.08,2,solar,side*2.5,0,0);
  for(let i=0;i<7;i++)box(.025,.012,2.02,metal,side*2.5-1.4+i*.47,.05,0);
  box(3,.012,.025,metal,side*2.5,.05,0);
 }
 rod([0,1,0],[0,2,0],.05);
 const dish=mesh(new T.SphereGeometry(.7,16,8,0,Math.PI*2,0,Math.PI*.35),metal,0,1.5,0);dish.rotation.z=.65;
 box(.5,.45,.2,dark,0,0,.72);mesh(new T.SphereGeometry(.09,8,6),signal,.32,0,.86);
 batchGroup(root);root.position.copy(satellitePosition());root.rotation.set(.25,0,.12);
 return {root,update(t,recovered){root.visible=!recovered;root.rotation.y=t*.045;signal.color.setHSL(.1,.8,.5+.15*Math.sin(t*3));}};
}
export function createFieldEquipment(body,parent){
 if(!['mars','venus'].includes(body))return null;
 const k=kit(),{root,metal,foil,dark,solar,signal,mesh,box,rod}=k;
 const site=body==='mars'?fieldSites.station:fieldSites.lander;
 root.position.set(site[0],heightAt(body,...site),site[1]);parent.add(root);
 const ring=mesh(new T.RingGeometry(2.6,2.67,48),new T.MeshBasicMaterial({color:'#eec67d',side:T.DoubleSide,transparent:true,opacity:.65}),0,.06,0);ring.rotation.x=-Math.PI/2;ring.castShadow=false;
 let deploy=null,panels=[];
 if(body==='mars'){
  box(1.2,.5,.9,foil,0,.35,0);box(1.3,.08,1,dark,0,.64,0);
  deploy=new T.Group();root.add(deploy);deploy.position.y=.62;
  rod([0,0,0],[0,2.5,0],.05,metal,deploy);
  for(let a=0;a<3;a++){const th=a*Math.PI*2/3;rod([0,.7,0],[Math.cos(th)*1.1,-.6,Math.sin(th)*1.1],.035,metal,deploy);}
  box(.5,.2,.3,metal,0,2.4,0,deploy);
  rod([-.55,2.55,0],[.55,2.55,0],.025,metal,deploy);
  for(const x of [-.55,.55])mesh(new T.SphereGeometry(.12,8,6),dark,x,2.55,0,deploy);
  for(const s of [-1,1]){const hinge=new T.Group();hinge.position.set(s*.6,.6,0);root.add(hinge);box(1.2,.05,.9,solar,s*.6,0,0,hinge);panels.push({hinge,side:s});}
  mesh(new T.SphereGeometry(.07,8,6),signal,.48,.5,.47);
 }else{
  const hull=mesh(new T.CylinderGeometry(.7,1,1.3,12),foil,0,1,0);hull.rotation.z=.2;
  box(1.9,.15,1.9,dark,0,.4,0);
  for(const x of [-1,1])for(const z of [-1,1])rod([x*.5,1,z*.5],[x*1.5,.05,z*1.5],.06);
  rod([0,1.7,0],[.65,2.8,0],.04);
  const dish=mesh(new T.SphereGeometry(.6,16,8,0,Math.PI*2,0,Math.PI*.4),metal,.65,2.75,0);dish.rotation.z=1.3;
  box(.6,.4,.35,dark,0,1,1);mesh(new T.SphereGeometry(.09,8,6),signal,.2,1,1.2);
 }
 // Keep moving assemblies separate while batching stationary details.
 if(deploy){root.remove(deploy,...panels.map(p=>p.hinge));batchGroup(root);batchGroup(deploy);panels.forEach(p=>batchGroup(p.hinge));root.add(deploy,...panels.map(p=>p.hinge));}else batchGroup(root);
 return {root,update(progress=0){
  if(deploy){const p=Math.max(0,Math.min(1,progress));deploy.scale.y=.08+.92*p;panels.forEach(({hinge,side})=>hinge.rotation.z=side*(1-p)*1.4);}
  signal.color.set(progress>=1?'#9be5ba':'#eec67d');
 }};
}
