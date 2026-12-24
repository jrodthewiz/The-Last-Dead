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
export function fitPlaneGrip(T,arm,mesh){
 const geometry=mesh.geometry,position=geometry.attributes.position
 const skeleton=mesh.skeleton,index=skeleton.bones.indexOf(arm.hand)
 const matrix=new T.Matrix4().copy(mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(arm.hand.matrixWorld).multiply(skeleton.boneInverses[index]).multiply(mesh.bindMatrix)
 const inverse=matrix.clone().invert(),origin=arm.hand.getWorldPosition(new T.Vector3())
 const forward=arm.hand.localToWorld(arm.palm.clone()).sub(origin).normalize()
 const across=new T.Vector3().crossVectors(forward,T.Object3D.DEFAULT_UP).normalize()
 const down=new T.Vector3().crossVectors(forward,across).normalize()
 const sample=new T.Vector3(),local=new T.Vector3(),bent=position.clone()
 const {skinIndex,skinWeight}=geometry.attributes
 for(let i=0;i<position.count;i++){
  let influence=0
  for(let j=0;j<4;j++)if(skinIndex.getComponent(i,j)===index)influence+=skinWeight.getComponent(i,j)
  if(influence<.95)continue
  sample.fromBufferAttribute(position,i).applyMatrix4(matrix).sub(origin)
  const reach=sample.dot(forward),lateral=sample.dot(across),height=sample.dot(down)
  if(reach<=.105)continue
  curlPoint(local,reach,lateral,height,2.32)
  sample.copy(origin).addScaledVector(forward,local.x).addScaledVector(across,local.y).addScaledVector(down,local.z).applyMatrix4(inverse)
  bent.setXYZ(i,sample.x,sample.y,sample.z)
 }
 const refit=new T.BufferGeometry()
 refit.setIndex(geometry.index)
 refit.setAttribute('position',bent)
 refit.computeVertexNormals()
 geometry.morphTargetsRelative=false
 geometry.morphAttributes.position=[bent]
 geometry.morphAttributes.normal=[refit.attributes.normal]
 mesh.updateMorphTargets()
}
