import * as T from 'three';
import {initAlien} from '../src/alien.js';
import {initFields} from '../src/fields.js';
import {initTextures} from '../src/textures.js';
import {createCrystal} from '../src/crystal.js';
import {createPrints} from '../src/prints.js';
const v=()=>new T.Vector3(),noop=()=>{},scene=new T.Scene(),alien={};
const session={hasStaff:true,stone:{root:{}},trail:{root:{}},nrm:v().set(0,1,0),fwd:v().set(0,0,1),pos:v()};
const landscape={groundPoint:p=>p};
const prints=createPrints(scene,landscape);
const options={alien,session,fields:{},textures:{},landscape,
  graphics:{scene,lamp:new T.Object3D()},tracks:{stampFootprint:prints.stamp},
  gems:{group:{},geodeCoreMats:[],geodesCollected:0},controls:{syncControls:noop},
  sound:{AudioEngine:{setSeeking:noop,glow:()=>0,playFootstep:noop}},basics:{R:12.5},beacon:{flag:{}},
  dust:{pickupAge:1},planet:{poolDir:v().set(1,0,0),volcDir:v().set(0,0,-1),PB:.25,VB:.22,pathDist:()=>0,heightAt:()=>0}};
initFields(options);initTextures(options);initAlien(options);
const staff=createCrystal(options);staff.sync();
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(480,360);
const camera=new T.OrthographicCamera(-.79,.79,.64,-.545,.1,18);
scene.background=new T.Color(0x29314c);
const light=new T.DirectionalLight(0xffecd4,2.2);light.position.set(1,3,3);
scene.add(new T.HemisphereLight(0xffffff,0xd5dcff,1.65),light);
const floor=new T.Mesh(new T.PlaneGeometry(3,20).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x958a99}));
scene.add(floor);
const marks=new T.MeshBasicMaterial({color:0x675e73});
for(let i=-6;i<40;i++){
 const line=new T.Mesh(new T.BoxGeometry(1.8,.001,.005),marks);
 line.position.set(0,0,i*.2);scene.add(line);
}
let time=0;
window.frame=()=>{
 for(let k=0;k<2;k++){
  const dt=1/48;time+=dt;
  const moving=time>.28 && time<2.42;
  if(moving)session.pos.z+=2.65*dt;
  alien.rider.position.copy(session.pos);
  alien.animateAlien(dt,time,moving,0,1,1,0,v(),0);
  staff.update(dt,time);prints.update(dt);
 }
 camera.position.set(3.4,1.24,session.pos.z+.98);camera.lookAt(0,.37,session.pos.z);
 renderer.render(scene,camera);
 return renderer.domElement.toDataURL('image/jpeg',.94);
};
