export function curlPoint(out, reach, across, height, angle) {
  const knuckle = 0.105;
  const span = 0.066;
  if (angle === 0 || reach <= knuckle) {
    out.set(reach, across, height);
    return out;
  }
  const radius = span / angle;
  const theta = angle * Math.min(reach - knuckle, span) / span;
  const extra = Math.max(0, reach - knuckle - span);
  const sin = Math.sin(theta);
  const cos = Math.cos(theta);
  const centerX = knuckle + radius * sin + extra * cos;
  const centerZ = radius * (1 - cos) + extra * sin;
  out.set(centerX - height * sin, across, centerZ + height * cos);
  return out;
}
export function fitPlaneGrip(T,arms,mesh){
 const geometry=mesh.geometry,bent=geometry.attributes.position.clone()
 for(const hand of arms)fitHand(T,hand,mesh,bent)
 const refit=new T.BufferGeometry()
 refit.setIndex(geometry.index)
 refit.setAttribute('position',bent)
 refit.computeVertexNormals()
 geometry.morphTargetsRelative=false
 geometry.morphAttributes.position=[bent]
 geometry.morphAttributes.normal=[refit.attributes.normal]
 mesh.updateMorphTargets()
}
function fitHand(T,arm,mesh,bent){
 const geometry=mesh.geometry,position=geometry.attributes.position
 const skeleton=mesh.skeleton,index=skeleton.bones.indexOf(arm.hand)
 const matrix=new T.Matrix4().copy(mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(arm.hand.matrixWorld).multiply(skeleton.boneInverses[index]).multiply(mesh.bindMatrix)
 const inverse=matrix.clone().invert(),origin=arm.hand.getWorldPosition(new T.Vector3())
 const forward=arm.hand.localToWorld(arm.palm.clone()).sub(origin).normalize()
 const across=new T.Vector3().crossVectors(forward,T.Object3D.DEFAULT_UP).normalize()
 const down=new T.Vector3().crossVectors(forward,across).normalize()
 const sample=new T.Vector3(),local=new T.Vector3()
 const hinge=new T.Vector3(.052,-.042,.019)
 const oppose=new T.Quaternion().setFromUnitVectors(new T.Vector3(.053,-.053,.011).normalize(),new T.Vector3(.031,.023,.039).normalize())
 const {skinIndex,skinWeight}=geometry.attributes
 for(let i=0;i<position.count;i++){
  let influence=0
  for(let j=0;j<4;j++)if(skinIndex.getComponent(i,j)===index)influence+=skinWeight.getComponent(i,j)
  if(influence<.95)continue
  sample.fromBufferAttribute(position,i).applyMatrix4(matrix).sub(origin)
  const reach=sample.dot(forward),lateral=sample.dot(across),height=sample.dot(down)
  if(arm.side==='Left'){
   if(lateral>.038){
    const thumb=T.MathUtils.smoothstep(lateral,.038,.070)*T.MathUtils.smoothstep(reach,.025,.078)
    local.set(reach-.021*thumb,lateral-.026*thumb,height-.004*thumb)
   }else{
   if(reach<=.105)continue
   curlPoint(local,reach,lateral,height,1.62*(1-T.MathUtils.smoothstep(lateral,.025,.038)))
   }
  }else if(lateral<-.038){
   const weight=T.MathUtils.smoothstep(-lateral,.038,.072)*T.MathUtils.smoothstep(reach,.022,.069)
   if(!weight)continue
   local.set(reach,lateral,height).sub(hinge).applyQuaternion(oppose).add(hinge)
   local.x-=.0074
   local.lerp(sample.set(reach,lateral,height),1-weight)
  }else{
   if(reach<=.105)continue
   curlPoint(local,reach,lateral,height,2.32)
   const distal=T.MathUtils.smoothstep(reach,.115,.167)
   const ring=T.MathUtils.smoothstep(lateral,.019,.032)
   const pinky=T.MathUtils.smoothstep(lateral,.044,.055)
   const indexSide=1-T.MathUtils.smoothstep(lateral,-.012,.001)
   const middle=1-ring-indexSide
   const spread=Math.tanh((lateral+.006)/.0025)+Math.tanh((lateral-.024)/.0025)+Math.tanh((lateral-.048)/.0025)
   local.x-=distal*(.003+.011*ring+.008*pinky-.002*middle)
   local.y+=distal*(.0024*spread+.001)
   local.z-=distal*(.005*indexSide+.004*ring)
   local.y+=distal*(.002*ring+.003*pinky-.003*indexSide)
   local.z+=distal*(.003*indexSide+.004*ring-.008*pinky)
  }
  sample.copy(origin).addScaledVector(forward,local.x).addScaledVector(across,local.y).addScaledVector(down,local.z).applyMatrix4(inverse)
  bent.setXYZ(i,sample.x,sample.y,sample.z)
 }
}
