import * as T from 'three';

export const travellerScale = 0.75 * 0.60;
// Draw the traveller's sun wheels on a single small swatch, shared by sleeves and tunic.
function brocade() {
  const tile=document.createElement('canvas');
  tile.width=512;tile.height=256;
  const c=tile.getContext('2d');
  c.fillStyle='#183751';c.fillRect(0,0,512,256);
  for(let row=0;row<3;row++)for(let i=-1;i<=6;i++){
    c.save();c.translate((i+(row%2)*0.5)*512/6,55+row*72);
    c.fillStyle='#27506a';
    for(let k=0;k<8;k++){
      c.rotate(Math.PI/4);c.beginPath();c.ellipse(0,20,5,10,0,0,Math.PI*2);c.fill();
    }
    c.fillStyle='#173046';c.beginPath();c.arc(0,0,15,0,Math.PI*2);c.fill();
    c.fillStyle='#508496';c.beginPath();c.arc(0,0,7,0,Math.PI*2);c.fill();
    c.restore();
  }
  for(const y of [0,235]){
    c.fillStyle='#517c88';c.fillRect(0,y,512,21);
    c.fillStyle='#15273b';c.fillRect(0,y+6,512,9);
  }
  const tex=new T.CanvasTexture(tile);tex.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:0.24,roughness:0.92});
}

export function dressTraveller(head,body,arms,legs){
  const fabric=brocade();
  const dye=color=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:0.21,roughness:0.8});
  const gold=dye(0x49677c), cream=dye(0xfff9db), leaf=dye(0x44804b);
  const leather=dye(0x382935), brass=dye(0xcb8737), cloth=dye(0xd34d26), hem=dye(0xffad40);
  function add(parent,geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  const oval=new T.SphereGeometry(1,10,8);
  function egg(parent,mat,x,y,z,a,b,c){
    const m=add(parent,oval,mat,x,y,z);m.scale.set(a,b,c);return m;
  }
  const cut=[[.155,-.065],[.152,-.019],[.13,.074],[.127,.095],[.141,.15],[.145,.23],[.128,.3],[.061,.345]];
  const coat=new T.LatheGeometry(cut.map(([x,y])=>new T.Vector2(x,y)),32);
  const p=coat.attributes.position;
  for(let i=0;i<p.count;i++) {
    const wave=Math.cos(Math.atan2(p.getX(i),p.getZ(i))*8);
    if(i%cut.length===0)p.setY(i,-0.072+wave*0.005);
    coat.attributes.uv.setY(i,(p.getY(i)+0.134)/0.48);
    p.setZ(i,p.getZ(i)*.93+Math.sin(i%cut.length*.45)*wave*.003);
  }
  coat.computeVertexNormals();
  add(body,coat,fabric,0,0,0);
  add(body,new T.CylinderGeometry(0.13,0.133,0.036,22),leather,0,0.087,0).scale.z=0.93;
  // Rolled collar and knotted scarf. Two separate hems share the same knot.
  const buckle=add(body,new T.TorusGeometry(.026,.006,6,14),brass,0,.088,.125);
  buckle.scale.set(1.3,.84,1);
  egg(body,brass,0,.088,.126,.011,.011,.008);
  egg(body,cloth,0,.334,0,.146,.056,.136).rotation.z=-.12;
  egg(body,cloth,0,.372,-.004,.121,.042,.116).rotation.z=.14;
  egg(body,hem,0,.356,.005,.133,.017,.126).rotation.z=.04;
  egg(body,cloth,.092,.353,-.084,.046,.044,.048);
  const tails=[.31,.22].map((len,j)=>{
    const g=new T.PlaneGeometry(1,1,4,12);
    const dye=cloth.clone();dye.side=T.DoubleSide;
    const m=add(body,g,dye,.09,.354,-.11);
    const colors=[];
    for(let i=0;i<65;i++){
      const c=i>=50 && i<55?hem.color:cloth.color;
      colors.push(c.r,c.g,c.b);
    }
    dye.color.setHex(0xffffff);dye.vertexColors=true;
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    m.frustumCulled=false;
    return (time,phase,walk)=>{
      const pos=g.attributes.position;
      for(let row=0;row<=12;row++){
        const t=row/12, wind=Math.sin(phase*1.4-t*4+j)*walk;
        const sail=0.42+walk*.64+j*.22+wind*.22+t*.24;
        for(let col=0;col<=4;col++){
          const w=(col-2)*.5;
          const span=t*(len-.04*Math.max(0,1-Math.abs(w))*t**9);
          const dx=w*(.019+t*.022)+span*(.28+j*.26+.15*Math.sin(time*2-t*3+j)+.25*wind);
          const dy=-span*Math.cos(sail)+.012*w*Math.sin(t*5+time*2);
          const dz=-span*Math.sin(sail)-.016*w*w;
          pos.setXYZ(5*row+col,dx,dy,dz);
        }
      }
      pos.needsUpdate=true;g.computeVertexNormals();
    };
  });
  for(const {shoulder,elbow} of arms){
    egg(shoulder,fabric,0,-0.052,0,0.071,0.125,0.071);
    egg(shoulder,cream,0,-0.167,0,0.058,0.048,0.058);
    egg(elbow,gold,0,-0.209,0,0.034,0.027,0.034);
  }
  for(const {hip,knee} of legs){
    hip.children[1].material=gold;
    knee.children[0].material=knee.children[1].material=gold;
    egg(knee,leather,0,-0.207,0,0.042,0.048,0.042);
  }
  // The small capsule is suspended from the staff once both have been built.
  const bag=new T.Group();
  egg(body,leather,0,0.196,-0.115,0.093,0.126,0.055);
  for(const side of [-1,1]){
    const strap=new T.CatmullRomCurve3([[.072,.13,-.134],[.091,.235,-.112],[.092,.31,-.069],
      [.086,.33,.04],[.082,.255,.108],[.051,.166,.123],[.036,.101,.116]].map(([x,y,z])=>new T.Vector3(side*x,y,z)));
    add(body,new T.TubeGeometry(strap,20,.012,6,false),leather,0,0,0);
    egg(body,brass,side*.07,.229,.119,.018,.014,.008);
  }
  const roll=add(body,new T.CapsuleGeometry(.039,.154,5,14),gold,0,.292,-.15);
  roll.rotation.z=Math.PI/2;
  for(const side of [-1,1])
    add(body,new T.TorusGeometry(.04,.008,6,16),leather,side*.063,.292,-.15).rotation.y=Math.PI/2;
  const trim=new T.MeshBasicMaterial({color:0x63e5e5});
  add(body,new T.TorusGeometry(0.047,0.006,5,18),trim,0,0.215,-0.166);
  egg(body,trim,0,0.215,-0.17,0.013,0.013,0.008);
  egg(bag,leather,0,0,0,0.103,0.097,0.075);
  egg(bag,gold,0,0.077,0,0.051,0.014,0.05);
  egg(bag,leather,0,0.103,0,0.059,0.033,0.04);
  for(let i=0;i<5;i++){
    const a=i*Math.PI*0.4;
    egg(bag,cream,0.026*Math.sin(a),0.02+0.026*Math.cos(a),-0.072,0.019,0.028,0.012).rotation.z=-a;
  }
  egg(bag,gold,0,0.02,-0.083,0.015,0.015,0.01);
  const pip=new T.MeshBasicMaterial({color:0x68ffff});
  add(bag,new T.BoxGeometry(0.115,0.021,0.016),pip,0,-0.036,-0.069);
  const wreath=add(head,new T.TorusGeometry(0.15,0.007,6,32),brass,0,0.213,-0.02);
  wreath.rotation.x=Math.PI/2-0.09;wreath.scale.y=.96;
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    egg(wreath,leaf,.15*Math.cos(a),.15*Math.sin(a),-.006,.016,.041,.011).rotation.set(.44,0,a-.35);
  }
  const sway=(time,phase,walk)=>{
    for(const flutter of tails)flutter(time,phase,walk);
    bag.rotation.z=0.05+walk*0.21*Math.sin(phase-0.5);
  };
  return {sway,bag};
}
