import * as T from 'three';

export function pup(){
  const root=new T.Group(), body=new T.Group(), head=new T.Group();
  root.add(body);body.add(head);
  const mat=c=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:0.18,roughness:0.88});
  const fur=mat(0xfff9e8), ink=mat(0x161523), pink=mat(0xd37b80), red=mat(0xd02327), gold=mat(0xffbc37);
  const shape=new T.SphereGeometry(1,10,8);
  function oval(group,m,x,y,z,w,h,d){
    const o=new T.Mesh(shape,m);o.position.set(x,y,z);o.scale.set(w,h,d);group.add(o);return o;
  }
  oval(body,fur,0,0,0,0.144,0.153,0.244);
  head.position.set(0,0.157,0.18);
  oval(head,fur,0,0,0,0.174,0.16,0.158);
  oval(head,fur,0,-0.041,0.126,0.118,0.074,0.107);
  oval(head,ink,0,-0.01,0.223,0.047,0.036,0.03);
  oval(head,pink,0,-0.11,0.175,0.028,0.055,0.018);
  const ears=[], feet=[];
  for(const s of [-1,1]){
    oval(head,ink,s*0.078,0.035,0.134,0.027,0.033,0.025);
    oval(head,fur,s*0.078-0.005,0.046,0.155,0.009,0.01,0.008);
    const ear=new T.Group();head.add(ear);ear.position.set(s*0.113,0.075,-0.035);
    oval(ear,fur,0,0.096,0,0.074,0.151,0.043);
    oval(ear,pink,0,0.103,0.028,0.042,0.104,0.022);
    ears.push(ear);
    for(let i=0;i<3;i++){
      const foot=oval(body,fur,s*0.093,-0.144,(i-1)*0.14,0.051,0.098,0.061);
      feet.push(foot);
      oval(body,fur,s*0.09,0.085,0.1-i*0.076,0.043,0.05,0.09).rotation.x=0.62;
    }
  }
  const collar=new T.Mesh(new T.TorusGeometry(0.131,0.026,6,18),red);
  collar.rotation.x=1.02;collar.position.set(0,0.072,0.136);body.add(collar);
  oval(body,gold,0,-0.016,0.257,0.037,0.044,0.017);
  const tail=new T.Group();body.add(tail);tail.position.set(0,0.045,-0.20);
  oval(tail,fur,0,0.093,-0.052,0.052,0.145,0.059).rotation.x=-0.55;
  oval(tail,fur,0,0.209,-0.081,0.058,0.068,0.06);
  const shadow=new T.Mesh(new T.CircleGeometry(0.2,20),new T.MeshBasicMaterial({color:0x192031,transparent:true,opacity:0.32,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=0.01;root.add(shadow);
  function pose(t,run,air,turn,cycle=t*15,sniff=0){
    shadow.visible=!air;
    body.position.y=0.24+run*Math.abs(Math.sin(cycle))*0.088+0.01*Math.sin(t*4);
    head.rotation.set(-0.14+sniff*0.67+Math.sin(t*4)*0.1,turn,0.12*Math.sin(t*3)+turn*0.24);
    ears.forEach((o,i)=>{o.rotation.set(-0.28-run*0.5+run*Math.sin(cycle)*0.34,0,(i?-1:1)*(0.62+0.12*Math.sin(t*6)))});
    feet.forEach((f,i)=>{f.rotation.x=run*Math.sin(cycle+i*2.4)*0.88;f.position.y=-0.144+run*0.028*Math.sin(cycle+i*2.4)});
    tail.rotation.z=Math.sin(t*10+sniff*1.3)*0.92;
  }
  return {root,pose};
}
