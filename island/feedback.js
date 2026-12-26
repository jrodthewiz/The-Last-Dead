import * as T from '../vendor/three.module.js';
import {groundHeight} from './data.js';
import {createGroundBlood} from './ground-blood.js';

// A bounded pool: no geometry, materials or scene objects are allocated per shot.
export function createFeedback(scene,floorAt=groundHeight){
  const splashShape=new T.Shape();for(let i=0;i<18;i++){const a=i/18*Math.PI*2,r=[1,.58,.87,.63,.95,.46][i%6],x=Math.cos(a)*r,y=Math.sin(a)*r;if(i===0)splashShape.moveTo(x,y);else splashShape.lineTo(x,y);}splashShape.closePath();const splashGeometry=new T.ShapeGeometry(splashShape);
  const surfaceCount=32,surfaces=new T.InstancedMesh(splashGeometry,new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,depthWrite:false}),surfaceCount),surfaceMarks=Array.from({length:surfaceCount},()=>({life:0,p:new T.Vector3(),q:new T.Quaternion(),size:0,aspect:1}));surfaces.frustumCulled=false;scene.add(surfaces);let nextSurface=0;const surfaceNormal=new T.Vector3(),zAxis=new T.Vector3(0,0,1),spin=new T.Quaternion(),scarOffset=new T.Vector3();
  const count=96,mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({vertexColors:false,flatShading:true}),count);
  mesh.frustumCulled=false;scene.add(mesh);const dummy=new T.Object3D(),particles=Array.from({length:count},()=>({life:0,p:new T.Vector3(),v:new T.Vector3()}));let next=0;
  const groundBlood=createGroundBlood(scene,floorAt),stain=(point,size,limit)=>groundBlood.mark(point,size,limit);
  const colour=new T.Color(),velocity=new T.Vector3(),origin=new T.Vector3();
  const dustCount=12,dustCenters=new Float32Array(dustCount*3),dustPhases=new Float32Array(dustCount).fill(1);
  const dustGeometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
  // A single instanced plume pass replaces rigid debris as the only surface cue.
  dustGeometry.instanceCount=dustCount;
  const dustPosition=new T.InstancedBufferAttribute(dustCenters,3).setUsage(T.DynamicDrawUsage);
  const dustPhase=new T.InstancedBufferAttribute(dustPhases,1).setUsage(T.DynamicDrawUsage);
  dustGeometry.setAttribute('dustPosition',dustPosition);dustGeometry.setAttribute('dustPhase',dustPhase);
  const dust=new T.Mesh(dustGeometry,new T.ShaderMaterial({transparent:true,depthWrite:false,
   vertexShader:`attribute vec3 dustPosition; attribute float dustPhase;
    varying vec2 puffUV; varying float puffAge;
    void main(){
      puffUV=uv*2.-1.;puffAge=dustPhase;
      vec4 p=viewMatrix*vec4(dustPosition,1.);
      p.xy+=position.xy*(.025+dustPhase*.21)*step(.001,dustPhase);
      gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`varying vec2 puffUV; varying float puffAge;
    void main(){
      vec2 p=puffUV;
      float r=length(p),a=atan(p.y,p.x);
      float ragged=r+.08*sin(a*6.+r*11.-puffAge*5.)+.05*sin(a*9.-r*12.);
      float alpha=(1.-smoothstep(.13,.88,ragged))*(1.-smoothstep(.12,1.,puffAge))*.29;
      gl_FragColor=vec4(vec3(.40,.37,.31),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  dust.name='Surface impact dust';dust.frustumCulled=false;dust.visible=false;scene.add(dust);
  const puffs=Array.from({length:dustCount},()=>({age:1,p:new T.Vector3(),v:new T.Vector3()}));let nextDust=0;
  function puff(hit){const slot=nextDust++%dustCount,p=puffs[slot];p.age=.015;p.p.fromArray(hit.point).addScaledVector(surfaceNormal,.035);p.v.copy(surfaceNormal).multiplyScalar(.23);p.v.y+=.17;p.p.toArray(dustCenters,slot*3);dustPhases[slot]=p.age;dustPosition.needsUpdate=dustPhase.needsUpdate=dust.visible=true;}
  // Brief, opaque facets retain the cartridge-era palette without a screen-red
  // overlay. Geometry, colours and tangent vectors are prepared before combat.
  const fanShape=new T.Shape(),lobes=[.92,.90,.48,.55,.82,1,.62,.40,.76,.81,.57,.45,.85,.92,.61,.35,.72,.65];for(let i=0;i<lobes.length;i++){const a=i/lobes.length*Math.PI*2,x=Math.cos(a)*lobes[i],y=Math.sin(a)*lobes[i];if(i===0)fanShape.moveTo(x,y);else fanShape.lineTo(x,y);}fanShape.closePath();
  const burstCount=12,bursts=new T.InstancedMesh(new T.ShapeGeometry(fanShape),new T.MeshLambertMaterial({color:0x85352c,side:T.DoubleSide,depthWrite:false}),burstCount),fans=Array.from({length:burstCount},()=>({life:0,duration:0,p:new T.Vector3(),q:new T.Quaternion(),n:new T.Vector3(),size:0}));bursts.frustumCulled=false;scene.add(bursts);let nextBurst=0;const axis=new T.Vector3(),tangent=new T.Vector3(),bitangent=new T.Vector3(),up=new T.Vector3(0,1,0);

  // Both pieces use the same origin and a fixed pool. Vertex tones darken
  // the open throat and put a narrow highlight on the rim in a fast tumble.
  const caseCount=24;
  function lathedCase(profile,name){
    const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),16);
    const tint=[];
    for(let i=0;i<g.attributes.position.count;i++){
      const t=profile[i%profile.length][2];tint.push(t,t,t);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
    const material=new T.MeshPhongMaterial({vertexColors:true,specular:0xa98950,shininess:31});
    const batch=new T.InstancedMesh(g,material,caseCount);
    batch.name=name;batch.frustumCulled=false;scene.add(batch);
    return batch;
  }
  const cases=lathedCase([[.99,-1.38,.47],[1,-1.26,.76],[.94,.99,1],[.76,1.30,.8],
    [.76,1.65,1.15],[.72,1.70,1.5],[.60,1.70,.78],[.59,1.58,.12],[0,.64,.01]],'Spent cases');
  const caps=lathedCase([[0,-1.71,.33],[.37,-1.71,.34],[.43,-1.75,.87],[.98,-1.75,1],
    [1.09,-1.69,1.3],[1.09,-1.54,.94],[.88,-1.51,.40],[.88,-1.41,.41],[1,-1.38,.83]],'Case rims');
  caps.material.color.setHex(0xd49d50);
  const shells=Array.from({length:caseCount},()=>({life:0,p:new T.Vector3(),v:new T.Vector3(),
    rotation:new T.Vector3(),size:.018,bounced:false,colour:new T.Color(),spin:0}));
  const casePoint=new T.Vector3(),caseVelocity=new T.Vector3();
  let nextCase=0;
  function cartridge(point,velocity,shotgun=false){
    const i=nextCase++%caseCount,p=shells[i];
    p.p.copy(point);p.v.copy(velocity);
    p.rotation.set(.61+i*.74,i*1.3,.66);p.spin=10+(i*13)%9;
    p.life=1.5;p.size=shotgun?.019:.011;p.bounced=false;
    p.colour.setHex(shotgun?0x924532:0xbf8844);
    updateCases(0);
  }
  const emit=(point,velocity,size,color,life,blood=false,pooling=false)=>{const i=next++%count,p=particles[i];p.p.copy(point);p.v.copy(velocity);p.size=size;p.life=life;p.age=0;p.blood=blood;p.pooling=pooling;mesh.setColorAt(i,colour.setHex(color));mesh.instanceColor.needsUpdate=true;writeParticle(i,p);mesh.instanceMatrix.needsUpdate=true;};
  const trailPositions=new Float32Array(12*6),trailColors=new Float32Array(12*6),trailLife=new Float32Array(12),trailGeometry=new T.BufferGeometry();trailGeometry.setAttribute('position',new T.BufferAttribute(trailPositions,3));trailGeometry.setAttribute('color',new T.BufferAttribute(trailColors,3));const trails=new T.LineSegments(trailGeometry,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.7}));trails.frustumCulled=false;scene.add(trails);let nextTrail=0;
  // These pools change colour on every impact. Allocate their colour attributes
  // before shader preparation so the first shot cannot introduce a new variant.
  for(const pool of [mesh,cases,surfaces])pool.instanceColor=new T.InstancedBufferAttribute(new Float32Array(pool.count*3).fill(1),3);
  const flightDirection=new T.Vector3();
  function writeParticle(i,p){dummy.position.copy(p.p);if(p.life>0){flightDirection.copy(p.v);if(flightDirection.lengthSq()<.0001)flightDirection.copy(up);dummy.quaternion.setFromUnitVectors(up,flightDirection.normalize());const size=p.size*Math.max(0,Math.min(1,p.life*8)),stretch=p.blood?1+Math.max(0,1-p.age/.14)*1.4:1.8;dummy.scale.set(size*.8,size*stretch,size*.8);}else dummy.scale.setScalar(0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}
  function updateCases(dt){
    let active=0;
    for(const p of shells){
      if(p.life<=0)continue;
      p.life-=dt;
      if(p.life<=0)continue;
      if(dt>0){
        p.p.addScaledVector(p.v,dt);p.p.y-=4.905*dt*dt;p.v.y-=9.81*dt;
        const floor=floorAt(p.p.x,p.p.z)+p.size;
        if(p.p.y<floor){
          p.p.y=floor;
          p.v.y=p.bounced?0:Math.abs(p.v.y)*.27;
          p.v.x*=.64;p.v.z*=.64;p.bounced=true;
        }
        if(!p.bounced||p.v.y>.1){
          p.rotation.x+=dt*p.spin;p.rotation.z+=dt*6;
        }else{
          p.rotation.x=0;p.rotation.z=Math.PI*.5;
        }
      }
      dummy.position.copy(p.p);dummy.rotation.set(p.rotation.x,p.rotation.y,p.rotation.z);
      dummy.scale.setScalar(p.size*Math.min(1,p.life*6));dummy.updateMatrix();
      cases.setColorAt(active,p.colour);cases.setMatrixAt(active,dummy.matrix);
      caps.setMatrixAt(active++,dummy.matrix);
    }
    cases.count=caps.count=active;
    if(active)cases.instanceColor.needsUpdate=cases.instanceMatrix.needsUpdate=caps.instanceMatrix.needsUpdate=true;
  }
  function writeSurface(i,p){const size=p.life>0?p.size*Math.min(1,p.life/3):0;dummy.position.copy(p.p);dummy.quaternion.copy(p.q);dummy.scale.set(size,size*p.aspect,1);dummy.updateMatrix();surfaces.setMatrixAt(i,dummy.matrix);}
  function writeFan(i,p){const t=p.duration?1-p.life/p.duration:1,size=p.life>0?p.size*(.2*(1-t)+.9*Math.sin(Math.PI*t)**.65):0;dummy.position.copy(p.p).addScaledVector(p.n,t*.035);dummy.quaternion.copy(p.q);dummy.scale.set(size,size*(p.aspect||1),1);dummy.updateMatrix();bursts.setMatrixAt(i,dummy.matrix);}
  const api={
    arterial(point,direction,strength=1){axis.copy(direction).normalize();tangent.crossVectors(axis,Math.abs(axis.y)>.95?zAxis:up).normalize();bitangent.crossVectors(axis,tangent);for(let i=0;i<6;i++){const a=i*2.4;velocity.copy(axis).multiplyScalar((2.2+i*.2)*strength).addScaledVector(tangent,Math.cos(a)*.22).addScaledVector(bitangent,Math.sin(a)*.22);emit(point,velocity,.014,i%2?0x8e352e:0x602921,.50+i*.035,true);}},
    drip(point,direction){origin.copy(point).addScaledVector(direction,.065);for(let i=0;i<2;i++){velocity.copy(direction).multiplyScalar(.16+i*.08);velocity.y=-.35-i*.08;emit(origin,velocity,.018,i?0x8e352e:0x602921,1.1,true,true);}},
    impact(point,organic,direction=null,heavy=false,strength=1,weapon=''){strength=T.MathUtils.clamp(strength,.75,1.45);axis.copy(direction||up);if(axis.lengthSq()<.0001)axis.copy(up);axis.normalize();tangent.crossVectors(axis,Math.abs(axis.y)>.95?zAxis:up).normalize();bitangent.crossVectors(axis,tangent);const shear=organic&&weapon==='sword',crush=organic&&weapon==='hammer',pipe=organic&&weapon==='pipe';const total=organic?(heavy?14:8):heavy?9:5;if(organic){const slot=nextBurst++%burstCount,f=fans[slot];f.p.copy(point);f.n.copy(axis).negate();f.q.setFromUnitVectors(zAxis,f.n).multiply(spin.setFromAxisAngle(zAxis,(shear?-.72:pipe?.28:nextBurst*2.4)));f.aspect=shear?.24:pipe?.55:crush?.80:1;f.duration=f.life=heavy?.15:.12;f.size=(heavy?.125:.08)*strength;writeFan(slot,f);bursts.instanceMatrix.needsUpdate=true;}for(let i=0;i<total;i++){const a=i*2.399+next*.17,spread=organic?.35+(i%4)*.16:.6;velocity.copy(tangent).multiplyScalar(Math.cos(a)*spread).addScaledVector(bitangent,Math.sin(a)*spread);velocity.addScaledVector(axis,organic?(i%4===0?-.65:(heavy?2.1:1.4))*strength:1.2);if(shear){velocity.addScaledVector(tangent,-1.3*strength).addScaledVector(bitangent,.5*strength).addScaledVector(axis,-.7*strength);}else if(crush){velocity.multiplyScalar(.72);velocity.y-=.8;velocity.addScaledVector(axis,-1.3*strength);}else if(pipe){velocity.addScaledVector(tangent,.55*strength).addScaledVector(axis,-.55*strength);}
      velocity.y+=.25+i%3*.14;emit(point,velocity,(organic?(heavy?.025:.017):.02)*strength,organic?([0x8e352e,0x602921,0x9b4435][i%3]):i%2?0xb6a77d:0xddd2a0,organic?.6+i%3*.12:.28+i*.025,organic);}},
    surface(hit,organic,heavy=false,weapon=''){
      // An edge scores a narrow cut; a hammer dents; the pipe's coupling
      // leaves two short scuffs. All use the existing fixed 32-slot pool.
      const blade=!organic&&weapon==='sword',pipe=!organic&&weapon==='pipe',total=pipe?2:1;
      for(let j=0;j<total;j++){const i=nextSurface++%surfaceCount,s=surfaceMarks[i];surfaceNormal.fromArray(hit.normal);s.p.fromArray(hit.point).addScaledVector(surfaceNormal,.012);s.q.setFromUnitVectors(zAxis,surfaceNormal).multiply(spin.setFromAxisAngle(zAxis,blade?-.65:pipe?.35:i*2.4));s.size=Math.min(hit.radius/(pipe?1.8:1),organic?(heavy?.28:.16):blade?.13:pipe?.045:heavy?.085:.035);s.aspect=blade?.12:pipe?.40:1;s.life=organic?30:20;
       if(pipe)s.p.add(scarOffset.set((j?1:-1)*s.size*.65,0,0).applyQuaternion(s.q));surfaces.setColorAt(i,colour.setHex(organic?(i%2?0x682820:0x873b2d):0x394038));writeSurface(i,s);
      }surfaces.instanceColor.needsUpdate=true;surfaces.instanceMatrix.needsUpdate=true;
      if(!organic&&!blade)puff(hit);
    },
    clear(){particles.forEach(p=>p.life=0);shells.forEach(p=>p.life=0);groundBlood.clear();surfaceMarks.forEach(p=>p.life=0);fans.forEach(p=>p.life=0);puffs.forEach(p=>p.age=1);dustPhases.fill(1);dust.visible=false;trailLife.fill(0);api.update(0);},
    get bursts(){return fans.filter(p=>p.life>0).length;},
    get active(){return {particles:particles.filter(p=>p.life>0).length,stains:groundBlood.active,surfaces:surfaceMarks.filter(p=>p.life>0).length,cases:shells.filter(p=>p.life>0).length};},
    trail(from,to,arc=false){const index=nextTrail++%12,color=new T.Color(arc?0x9bc8c2:0xc2b991);from.toArray(trailPositions,index*6);to.toArray(trailPositions,index*6+3);color.toArray(trailColors,index*6);color.toArray(trailColors,index*6+3);trailLife[index]=arc?.13:.045;trailGeometry.attributes.position.needsUpdate=trailGeometry.attributes.color.needsUpdate=true;},
    eject(point,velocity,shotgun=true){cartridge(point,velocity,shotgun);},
    casing(camera,socket=null){if(socket){socket.updateWorldMatrix(true,false);socket.getWorldPosition(casePoint);}else casePoint.set(.11,-.15,-.53).applyMatrix4(camera.matrixWorld);caseVelocity.set(1.8,1.4,.4).applyQuaternion(camera.quaternion);cartridge(casePoint,caseVelocity);},
    update(dt){for(let i=0;i<12;i++){trailLife[i]-=dt;if(trailLife[i]<=0)trailPositions.fill(0,i*6,i*6+6);}trailGeometry.attributes.position.needsUpdate=true;for(let i=0;i<count;i++){const p=particles[i];if(p.life>0){p.life-=dt;p.age+=dt;p.v.y-=7*dt;p.p.addScaledVector(p.v,dt);if(p.blood&&p.p.y<floorAt(p.p.x,p.p.z)+.02){stain(p.p,p.size*(p.pooling?3.4:2.3),p.pooling?.38:.22);p.life=0;}}writeParticle(i,p);}mesh.instanceMatrix.needsUpdate=true;
     updateCases(dt);
     groundBlood.update(dt);
     if(dust.visible){let active=false;for(let i=0;i<dustCount;i++){const p=puffs[i];if(p.age<1){p.age=Math.min(1,p.age+dt*2.4);p.p.addScaledVector(p.v,dt);p.p.toArray(dustCenters,i*3);active ||=p.age<1;}dustPhases[i]=p.age;}dustPosition.needsUpdate=dustPhase.needsUpdate=true;dust.visible=active;}
     for(let i=0;i<surfaceCount;i++){const p=surfaceMarks[i];p.life=Math.max(0,p.life-dt);writeSurface(i,p);}surfaces.instanceMatrix.needsUpdate=true;
     for(let i=0;i<burstCount;i++){const p=fans[i];p.life=Math.max(0,p.life-dt);writeFan(i,p);}bursts.instanceMatrix.needsUpdate=true;
    }
  };api.update(0);return api;
}
