export function attachProbe({ loop, sound, dust, planet, gems, fauna, minerals, basics, graphics, landscape, scoring, pursuit, tracks, atmosphere, eruption, session, controls, beacon, steering, observatory, alien }) {

  let saved;
  const hits=[];
  const original = sound.AudioEngine.playTerrain;
  sound.AudioEngine.playTerrain = (...args) => {
    hits.push([...args, Number(loop.time().toFixed(4)), Number(sound.AudioEngine.audioTime().toFixed(4))]);
    original(...args);
  };
  const dogCues=[];
  const dog=sound.AudioEngine.dogCue;
  sound.AudioEngine.dogCue=(...args)=>{dogCues.push(args[0]);dog(...args)};
  const routeLog=[];
  window.qa={
    setClock: v => loop.setManualClock(v),
    resetWalk: () => {
      loop.setManualClock(true);
      loop.resetTime();
      session.newMaze();
      hits.length = 0; dogCues.length = 0; routeLog.length = 0; routeLog.push(session.cur);
    },
    step: (dt = 1 / 60, count = 1) => {
      for (let i = 0; i < count; i++) {
        loop.step(dt, 1);
        if (routeLog.at(-1) !== session.cur) routeLog.push(session.cur);
      }
      return { sim: Number(loop.time().toFixed(4)), audio: Number(sound.AudioEngine.audioTime().toFixed(4)), cur: session.cur, to: session.to };
    },
    setKey: (dir, down) => { if (down) controls.keys.add(dir); else controls.keys.delete(dir); },
    clearKeys: () => controls.keys.clear(),
    walkLog: () => ({
      route: routeLog.slice(),
      hits: hits.slice(),
      dogCues: dogCues.slice(),
      simTime: Number(loop.time().toFixed(4)),
      audioTime: Number(sound.AudioEngine.audioTime().toFixed(4)),
      eruptCountdown: Number(eruption.eruptionCountdown.toFixed(4)),
      skyDelay: Number(atmosphere.skyDelay.toFixed(4))
    }),
    resetLog: () => { hits.length = 0; dogCues.length = 0; routeLog.length = 0; routeLog.push(session.cur); },
    seep: () => gems.seepage.getTrails().map(({ geodeIndex, cell, chain }) => ({
      geodeIndex, cell, chain,
      allOpen: chain.every((c, i) => i === 0 || planet.cells[chain[i - 1]].open.has(c))
    })),
    world: () => ({
      code: session.code,
      name: session.world?.name || null,
      rule: session.world?.rule || 'seepage',
      seepState: gems.seepage.getState(),
      pupFound: !!session.pupFound,
      maxBloomTier: typeof session.maxBloomTier === 'function' ? session.maxBloomTier() : 1,
      tier: scoring.planetNumber,
      tierBests: { ...scoring.tierBests }
    }),
    observatory: () => ({
      unlocked: !!observatory?.isUnlocked?.(),
      nodes: observatory?.nodes?.() || [],
      select: code => observatory?.select?.(code)
    }),
    temple: () => ({
      cell: session.temple?.cell ?? -1,
      approachCell: session.temple?.approachCell ?? -1,
      openDegree: session.temple?.cell >= 0 ? planet.cells[session.temple.cell].open.size : -1,
      state: session.temple?.state || 'idle',
      beginAscent: () => session.temple?.beginAscent?.(),
      riderHeight: Number(alien.rider.position.length().toFixed(3)),
      baseHeight: session.temple?.cell >= 0 ? Number(planet.heightAt(planet.cells[session.temple.approachCell].dir, 0).toFixed(3)) : 0
    }),
    contacts: () => {
      alien.rider.updateWorldMatrix(true, true);
      session.crystal.staff.updateWorldMatrix(true, true);
      const U = alien.rider.userData;
      // 1. Hand-to-cane surface contact
      const palm = basics.V(0, -0.038, 0.019).applyMatrix4(U.arms[0].wrist.matrixWorld);
      const grip = basics.V(0, 0, 0).applyMatrix4(session.crystal.staff.matrixWorld);
      const palmToStaff = Number(palm.distanceTo(grip).toFixed(4));
      // 2. Staff bottom tip clearance vs ground
      const tip = basics.V(0, -0.66, 0).applyMatrix4(session.crystal.staff.matrixWorld);
      const tipDir = tip.clone().normalize();
      const tipGround = planet.heightAt(tipDir, planet.pathDist(tipDir));
      const staffTipClearance = Number((tip.length() - tipGround).toFixed(4));
      // 3. Both feet vs actual stair tread top directly underneath each foot
      let leftFootClear = null, rightFootClear = null;
      if (session.temple?.root?.visible) {
        session.temple.root.updateWorldMatrix(true, false);
        const inv = session.temple.root.matrixWorld.clone().invert();
        const treadTop = z => {
          if (z <= 0.42) return 0.78;
          if (z >= 1.62) return 0;
          const idx = Math.min(5, Math.max(0, Math.floor((1.62 - z) / 0.20)));
          return (idx + 1) * (0.78 / 6);
        };
        const footClear = leg => {
          const sole = basics.V(0, -0.032, 0.03).applyMatrix4(leg.ankle.matrixWorld).applyMatrix4(inv);
          return Number((sole.y - treadTop(sole.z)).toFixed(4));
        };
        leftFootClear = footClear(U.legs[0]);
        rightFootClear = footClear(U.legs[1]);
      }
      return { palmToStaff, staffTipClearance, leftFootClear, rightFootClear, calls: graphics.renderer.info.render.calls };
    },
    setChaseAngle: (yaw, pitch, dist) => {
      session.chase = true;
      session.chaseYaw = yaw;
      session.chasePitch = pitch;
      session.chaseDist = dist;
      controls.snapCamera = true;
    },
    memory: () => ({
      visited: session.memory.exportList(),
      edges: session.memory.mesh.count,
      visible: session.memory.mesh.visible,
      hiddenGeodes: gems.geodes.filter(g => !g.collected && !g.wrap.visible).length
    }),
    front: () => ({
      active: eruption.front.active,
      arcDist: Number(eruption.front.arcDist.toFixed(4)),
      rumbleAt: Number(eruption.front.rumbleAt.toFixed(4)),
      frontAt: Number(eruption.front.frontAt.toFixed(4)),
      density: Number(eruption.front.density.toFixed(4)),
      fogDensity: graphics.scene.fog ? Number(graphics.scene.fog.density.toFixed(4)) : 0,
      log: eruption.front.log.slice()
    }),
    survey: () => ({
      surveyed: !!session.surveyed,
      surveyMotif: session.surveyMotif ? session.surveyMotif.slice() : null,
      unlockCount: session.surveyUnlockCount || 0,
      flags: session.flags,
      geodes: gems.geodesCollected,
      mistClear: Number((beacon.mistClear || 0).toFixed(3)),
      pingDuration: Number((beacon.pingDuration || 0).toFixed(2)),
      badge: basics.$('flagsBadge').textContent
    }),
    reachFlag: () => {
      session.cur = session.goal; session.to = -1; session.t = 0;
      steering.arrive();
    },
    collectGeode: index => {
      const gd = gems.geodes[index];
      if (!gd || gd.collected) return;
      session.cur = gd.cell; session.to = -1; session.t = 0;
      loop.step(1 / 60, 2);
    },
    poseAt: (cell, lookCell) => {
      session.cur = cell; session.to = -1; session.t = 0;
      const n = planet.cells[cell].dir;
      const tgt = planet.cells[lookCell].dir;
      session.fwd.copy(tgt).sub(n).projectOnPlane(n).normalize();
      session.camUp.copy(session.fwd);
      controls.snapCamera = true;
    },
    staffLight:()=>sound.AudioEngine.glow(),
    dogCues,
    hits,
    pools:()=>session.trail.sites.map(({a,b,t,kind,degree})=>[a,b,t,kind,degree]),
    wet:()=>session.trail.wet,
    mark:()=>{
      const surface=landscape.world.children.find(o=>o.geometry?.attributes.aMask);
      saved={surface, heights:surface.geometry.attributes.position.array.slice(), site:minerals.sites[0], animal:fauna.wildlife[0], items:gems.geodes, goal:session.goal};
    },
    shared:()=>({
      same: saved.surface.parent===landscape.world && saved.site===minerals.sites[0] && saved.animal===fauna.wildlife[0],
      closed:saved.heights.every((v,i)=>v===saved.surface.geometry.attributes.position.array[i]),
      survey:saved.items===gems.geodes && saved.goal===session.goal && gems.geodes[0].collected && !gems.geodes[0].wrap.visible && session.flags===2 && gems.geodesCollected===1,
      stone:session.cur===scoring.startCell && session.to<0,
      clears:session.clears
    }),
    progress:()=>({goal:session.goal,flags:session.flags,clears:session.clears,found:gems.geodes.filter(g=>g.collected&&!g.wrap.visible).map(g=>g.cell)}),
    discover:(index=0)=>{session.flags=2;session.cur=gems.geodes[index].cell;session.to=-1;session.t=0;},
    win:()=>{scoring.pelletsCollected=scoring.dustTarget()-1;session.cur=dust.pelletCells[0];session.to=-1;session.t=0;},

    identity:()=>({
      code:session.code, start:scoring.startCell, volcano:planet.volc,
      basin:planet.poolDir.toArray(), craters:planet.craters,
      paths:planet.edges, reserved:planet.bloomEdges,
      landmarks:minerals.sites.map(p=>p.toArray()),
      vents:minerals.fumaroles.map(f=>f.dir.toArray()),
      wildlife:fauna.wildlife.map(site=>[site.a, site.b, site.phase]),
      gems:gems.geodes.map(g=>g.cell), enemies:pursuit.enemies.map(e=>e.spawnCell)
    }),
    state:()=>({gameMode: session.gameMode,cur: session.cur,to: session.to,t: session.t,auto: session.auto,running: controls.running,chase: session.chase,arcade: controls.arcade,lives: scoring.lives,pelletsCollected: scoring.pelletsCollected,runScore: scoring.runScore,climateTime: atmosphere.climateTime,
      weather:atmosphere.weather.visible?atmosphere.weather.count:0,sky:atmosphere.skyEvent.visible,phase:atmosphere.skyEvent.material.uniforms.phase.value,
      pause:controls.pausePanel.open,end:controls.resultsPanel.open,region:landscape.lastRegion?.name,
      calls:graphics.renderer.info.render.calls,triangles:graphics.renderer.info.render.triangles,...graphics.renderer.info.memory,
      err:basics.$('err').offsetWidth ? basics.$('err').innerText : '',footprints:tracks.fpPool.filter(f=>f.life>0).length}),
    sky:night=>{atmosphere.skyEvent.visible=false;atmosphere.skyDelay=0;atmosphere.nextAurora=night;atmosphere.skyEvent.visible=true;
      atmosphere.skyEvent.material.uniforms.aurora.value=night;atmosphere.skyAge=night?5:1.6;},
    lose:()=>{scoring.lives=1;controls.running=true;scoring.invulnTimer=scoring.geodePowerTimer=session.celebrate=0;
      Object.assign(pursuit.enemies[0],{state:'active',cur: session.cur,to: session.to,t: session.t,release:Infinity})},
    restart:()=>{const start=performance.now();session.newMaze();session.switchMode(true);return performance.now()-start},
    eruption:()=>{eruption.eruptionCountdown=0},
    pad:n=>{navigator.getGamepads=()=>[{index:0,connected:true,mapping:'standard',axes:[0,0],
      buttons:Array.from({length:16},(_,i)=>({pressed:i===n}))}]}
  };

}
