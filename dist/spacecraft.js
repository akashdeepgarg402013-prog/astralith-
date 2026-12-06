import * as T from './vendor/three.module.js';
import {mesh,rod,batchGroup,createEngineeringMaterials} from './model-kit.js';
export function createSpacecraft(){
 const root=new T.Group();root.name='Odyssey expedition lander';const parts=Array.from({length:6},(_,i)=>{const p=new T.Group();p.name=['Chassis','Reactor','Thrusters','Cabin','Heat shield','Navigation'][i];root.add(p);return p;});const m=createEngineeringMaterials();
 const lathe=(profile,mat,p,pos=[0,0,0])=>mesh(new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),40),mat,p,pos),box=(size,mat,p,pos)=>mesh(new T.BoxGeometry(...size),mat,p,pos);
 const ring=(r,t,mat,p,y,x=0,z=0)=>{const o=mesh(new T.TorusGeometry(r,t,6,40),mat,p,[x,y,z]);o.rotation.x=Math.PI/2;return o;};
 lathe([[1.05,1.25],[1.25,1.6],[1.28,3.6],[1.08,4.8],[.94,5.1]],m.ceramic,parts[0]);
 for(const y of [1.6,2.7,3.65,4.8])ring(y>4?1.08:1.28,.035,m.alloy,parts[0],y);
 box([.68,1.8,.16],m.dark,parts[0],[0,3.05,-1.28]);for(let i=0;i<6;i++){const a=i*Math.PI/3;rod([Math.sin(a)*1.28,1.65,Math.cos(a)*1.28],[Math.sin(a)*1.13,4.5,Math.cos(a)*1.13],.025,m.alloy,parts[0]);}
 box([.65,1.12,.16],m.dark,parts[0],[0,3.6,1.25]);box([.52,.96,.18],m.ceramic,parts[0],[0,3.6,1.3]);for(const x of [-.32,.32])rod([x,1,1.4],[x,3.1,1.4],.035,m.alloy,parts[0]);for(let i=0;i<7;i++)rod([-.32,1.2+i*.29,1.4],[.32,1.2+i*.29,1.4],.03,m.alloy,parts[0]);
 for(const side of [-1,1]){mesh(new T.CapsuleGeometry(.42,1.65,6,18),m.foil,parts[1],[side*1.45,3.55,-.35]);for(const y of [2.85,4.25])ring(.43,.045,m.dark,parts[1],y,side*1.45,-.35);rod([side*1.45,2.5,-.35],[side*1.45,1.5,0],.065,m.copper,parts[1]);box([.36,.3,.45],m.alloy,parts[1],[side*1.35,2.35,-.25]);}ring(1.15,.14,m.foil,parts[1],2.05);
 for(const side of [-1,1]){const x=side*1.45;lathe([[.65,.55],[.58,.65],[.38,1.12],[.23,1.55],[.28,1.75],[.39,1.88]],m.dark,parts[2],[x,0,0]);lathe([[.60,.56],[.53,.68],[.34,1.14],[.20,1.5]],new T.MeshStandardMaterial({color:'#644331',metalness:.65,roughness:.6,side:T.BackSide}),parts[2],[x,0,0]);for(let i=0;i<5;i++)ring(.31+i*.05,.018,m.copper,parts[2],1.4-i*.13,x,0);mesh(new T.CylinderGeometry(.36,.36,.5,18),m.alloy,parts[2],[x,2,0]);rod([side*.7,2.8,0],[x,2.1,0],.11,m.dark,parts[2]);rod([x,2.3,.3],[x,1.4,.3],.035,m.copper,parts[2]);}
 lathe([[.94,4.9],[1.17,5.3],[1.1,6.15],[.72,6.8]],m.ceramic,parts[3]);
 // Keep the window shell outside the pressure hull to prevent overlapping surfaces.
 mesh(new T.CylinderGeometry(1.17,1.21,.52,40,1,true,Math.PI*.62,Math.PI*1.5),m.glass,parts[3],[0,5.68,0]);
 for(const y of [5.4,5.96])ring(y<5.5?1.21:1.17,.04,m.alloy,parts[3],y);
 for(let i=0;i<7;i++){const a=Math.PI*.62+i*Math.PI*1.5/6;rod([Math.sin(a)*1.215,5.42,Math.cos(a)*1.215],[Math.sin(a)*1.175,5.94,Math.cos(a)*1.175],.032,m.ceramic,parts[3]);}for(const side of [-1,1])box([.12,.12,.12],m.light,parts[3],[side*.7,5.1,.9]);
 lathe([[.72,6.8],[.68,7.05],[.48,7.4],[.15,7.62],[0,7.65]],m.ceramic,parts[4]);lathe([[1.3,1.3],[1.36,1.43],[1.34,1.64]],m.heat,parts[4]);ring(.72,.055,m.dark,parts[4],6.8);
 for(const side of [-1,1]){box([.07,1.9,1.45],m.dark,parts[5],[side*1.48,3.65,.7]);for(let i=0;i<9;i++)box([.09,.025,1.4],m.alloy,parts[5],[side*1.53,2.8+i*.21,.7]);}rod([0,7.55,0],[0,8.35,0],.028,m.alloy,parts[5]);const dish=lathe([[0,0],[.2,.04],[.4,.17],[.48,.27]],m.ceramic,parts[5],[.52,6.9,-.25]);dish.rotation.z=-.75;mesh(new T.SphereGeometry(.07,12,8),m.red,parts[5],[0,8.38,0]);parts.forEach(batchGroup);
 const gear=[];for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2,hinge=new T.Group();hinge.position.set(Math.sin(a)*1.05,1.65,Math.cos(a)*1.05);hinge.rotation.y=a;parts[0].add(hinge);rod([0,0,0],[0,-1.48,1.35],.075,m.dark,hinge);rod([0,-.15,.12],[0,-1,1],.045,m.alloy,hinge);for(const x of [-.32,.32])rod([x,0,-.1],[0,-1.3,1.2],.045,m.alloy,hinge);mesh(new T.CylinderGeometry(.35,.42,.12,12),m.dark,hinge,[0,-1.5,1.35]);batchGroup(hinge);gear.push(hinge);}
 let extension=1;return {root,parts,gear,updateHeat(value){m.heat.emissive.set('#ff3e08');m.heat.emissiveIntensity=Math.max(0,value-.25)*2;m.ceramic.emissive.set('#e3410d');m.ceramic.emissiveIntensity=Math.max(0,value-.6)*.5;},updateGear(dt,deployed){extension=T.MathUtils.damp(extension,deployed?1:0,4,dt);gear.forEach(g=>g.rotation.x=(1-extension)*1.9);},get extension(){return extension;}};
}
