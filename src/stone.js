import * as THREE from 'three';

// A single, reusable mineral dais at the original MP1 spawn.
export function createStone({ world }, basics) {
  const root = new THREE.Group();
  world.add(root);
  const basalt = new THREE.MeshStandardMaterial({color:0x31234d, flatShading:true, roughness:0.68});
  const light = new THREE.MeshBasicMaterial({color:0x7affef});
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.48,0.55,0.12,10), basalt);
  slab.position.y = -0.028;
  root.add(slab);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.36,0.398,40).rotateX(-Math.PI/2), light);
  ring.position.y = 0.036;
  root.add(ring);
  const shard = new THREE.OctahedronGeometry(1);
  for (let i=0; i<8; i++) {
    const a = i * Math.PI / 4;
    const tooth = new THREE.Mesh(shard, light);
    tooth.position.set(0.435*Math.sin(a),0.05,0.435*Math.cos(a));
    tooth.scale.set(0.035,i%2 ? 0.075 : 0.15,0.035);
    root.add(tooth);
  }
  const wave = new THREE.Mesh(ring.geometry, new THREE.MeshBasicMaterial({
    transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide
  }));
  wave.position.y = 0.08;
  root.add(wave);
  let age = 1;
  return {root,
    place(p, height) {
      root.position.copy(p).multiplyScalar(height);
      root.quaternion.setFromUnitVectors(basics.up,p);
      light.color.setHex(0x7affef);
      age = 1;
    },
    pulse(active) {
      light.color.setHex(active ? 0xff83cf : 0x7affef);
      wave.material.color.copy(light.color);
      age = basics.reduce ? 1 : 0;
    },
    update(dt,time) {
      ring.scale.setScalar(basics.reduce ? 1 : 1 + 0.055*Math.sin(time*3));
      age = Math.min(1,age+dt*1.3);
      wave.visible = age < 1;
      wave.scale.setScalar(1+age*5);
      wave.material.opacity = (1-age)*0.86;
    }
  };
}
