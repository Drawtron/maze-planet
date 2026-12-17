import * as T from 'three';

export const duration=9.6;
const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const mix=T.MathUtils.lerp;
// The staff speaks with the same pitch as its distant call.
export function rescueCues(from,to,audio){
  for(const [at,level,length] of [[0.62,0.045,0.42],[1.78,0.13,1.6],[2.73,0.09,1.15],[5.49,0.062,1.45],[8.65,0.056,0.86]]){
    if(from<at && to>=at)audio.brace(level,length);
  }
  if(from<4.68 && to>=4.68)audio.dogCue('tag',-0.33);
  if(from<7.27 && to>=7.27)audio.dogCue('far');
}

export function rescuePose(rider,staff,dog){
  const U=rider.userData, [grip,free]=U.arms;
  const hand=new T.Vector3(), foot=new T.Vector3(), contact=new T.Vector3();
  const core=staff.getObjectByName('crystal');
  return function pose(t,clock,start,yaw,reduce){
    const s=(a,b)=>smooth(t,a,b);
    const peek=s(0,0.66)-s(0.66,1.05), slip=s(0.91,1.79);
    const hang=s(1.75,2.32)-s(2.64,3.54);
    const haul=s(2.64,3.63), land=s(3.45,3.94);
    const look=s(4.19,5.18)-s(8.28,9.12);
    const reach=slip-land, nod=s(8.36,8.72)-s(8.72,9.04);
    const struggle=reduce?0:hang*Math.sin(21*t);
    U.shadowDecal.visible=t<1.28 || t>3.87;
    U.pelvisGroup.position.y=0.56-0.085*(s(3.7,3.94)-s(3.94,4.35));
    U.pelvisGroup.rotation.set(0,0,0);
    U.torsoGroup.rotation.set(0,0,0);
    U.head.rotation.set(-0.12+0.23*peek+0.29*slip-0.29*haul+0.76*look,
      -0.56*peek-0.33*hang+0.32*look-0.61*s(8.3,9.1),0.14*peek);
    U.jawGroup.rotation.x=0.1+reach*0.42+look*0.22;
    U.legs.forEach((leg,i)=>{
      leg.hip.rotation.x=(i?1:-1)*(0.35*struggle+0.18*hang);
      leg.knee.rotation.x=0.35*hang+(i?0.1:-0.1)*struggle;
    });
    free.shoulder.rotation.set(-0.8*look,0,0.12+reach*2.14+0.45*struggle);
    free.elbow.rotation.set(-0.44*look,0,0.12+0.4*struggle);
    grip.shoulder.rotation.set(-0.66*peek+0.6*reach+1.6*hang+0.71*(haul-land)-0.26*land,0,
      -0.12-0.42*peek-0.12*reach-0.71*land);
    grip.elbow.rotation.set(-0.57*peek-1.42*land,0,-0.14);
    grip.wrist.rotation.z=0;
    rider.rotation.set(0.22*peek+0.7*reach-0.49*hang-0.79*(haul-land)+0.28*look,0,0);
    rider.position.set(0,0,-0.55+0.42*slip-0.30*land+0.14*look);
    // Flinch, turn back, brace, then lever the traveller onto the ledge.
    const alarm=s(0.34,0.82)-s(0.93,1.37);
    const brace=s(1.07,1.58);
    const pitch=-0.44*alarm+0.54*s(1.26,1.78)+0.87*hang-1.05*haul+0.57*land+0.46*look+0.23*nod;
    staff.rotation.set(pitch,0,0.06+0.34*alarm-0.06*brace-0.14*nod-0.13*land);
    foot.set(mix(-0.39,-0.17,brace),0.008+0.112*Math.sin(Math.PI*brace),mix(-0.19,-0.14,brace));
    staff.position.set(0,0.73*staff.scale.y,0).applyQuaternion(staff.quaternion).add(foot);
    grip.wrist.updateWorldMatrix(true,false);
    hand.set(0,-0.038,0.006).applyMatrix4(grip.wrist.matrixWorld);
    const hold=s(1.49,1.78)-land;
    // Anchor the root to the grip, so even a kicking or swinging body cannot slide off.
    const slot=0.24*(1-land);
    contact.set(0.01*(1-land),slot*staff.scale.y,0).applyQuaternion(staff.quaternion).add(staff.position);
    rider.position.addScaledVector(contact.sub(hand),hold);
    // Transfer the remaining correction to the staff as its foot lifts off.
    if(land>0)staff.position.addScaledVector(contact,-land);
    const pulse=at=>t<at?0:Math.exp(-4*(t-at));
    core.material.emissiveIntensity=0.6+alarm+hang*1.8+(reduce?1:5)*(pulse(0.62)+pulse(1.78)+pulse(2.73)+pulse(5.49)+pulse(8.65));
    // A moment of weightlessness, then accelerating descent into the cloud bank.
    const dash=s(3.58,4.7), fall=Math.max(0,t-4.7);
    dog.root.position.set(mix(start.x,0.42,s(3.57,4.36)),1.04*fall-1.66*fall*fall,
      mix(start.z,-0.055,dash*dash)+1.43*fall);
    dog.root.rotation.set(0.9*s(5.02,6.5),yaw*(1-s(0,0.35))-1.06*s(5.13,6.2),0.27*s(5.2,6.62));
    dog.root.visible=fall<2.87;
    dog.pose(clock,0.26+0.74*s(3.56,4.14),fall>0,-0.54*(s(0.2,1)-s(3.55,4.18))-0.68*s(5.1,5.72));
  };
}

export function rescueCamera(camera,scene,t,narrow,reduce,dog){
  const s=(a,b)=>smooth(t,a,b);
  const push=s(0,1.35), drop=s(4.74,5.82), back=s(7.1,8.31);
  const weight=reduce?0.24:1;
  const focus=drop*(1-back)*weight;
  const depth=Math.max(-6.9,dog.root.position.y);
  const along=Math.min(3.37,dog.root.position.z);
  const distance=(2.2+1.68*narrow)*(1+0.22*(s(1.56,2.3)-s(2.7,3.85)));
  const eye=new T.Vector3(-distance,0.91,0.38);
  const aim=new T.Vector3(0,0.36-0.38*(s(1.55,2.25)-s(2.67,3.63)),0.02+0.24*narrow*(s(1.34,1.85)-s(3.2,3.82)+s(4.35,5.25)));
  eye.lerp(new T.Vector3(-1.34-0.62*narrow,depth+0.72,along+0.76),focus);
  aim.lerp(new T.Vector3(0.36,depth+0.12,along),focus);
  camera.position.lerp(eye,push);
  aim.lerp(new T.Vector3(0,0.84,0.05),1-push);
  camera.lookAt(aim);
  scene.fog.density=0.062+0.98*(s(6.58,7.41)-s(7.56,8.48))+0.6*s(9.19,duration);
}
