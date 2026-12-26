import * as T from '../vendor/three.module.js';
import {CITY_GROUND} from './data.js';

// The viaduct approaches the raised streets from the west. Past the quay
// the same mirror target belongs to the water, even at pier deck height.
export function reflectionPlane({x,z}){
  const {x:cx,z:cz,w,d,roadY}=CITY_GROUND;
  return x>340&&x<=cx+w*.5&&Math.abs(z-cz)<=d*.5?roadY:.2;
}

// Shared planar reflection uniforms bound to wet Saint Orin streets, sidewalks
// and the coastal water material (Vesper Street / Mothlight architecture).
const fallbackTex = new T.DataTexture(new Uint8Array([24, 30, 34, 255]), 1, 1);
fallbackTex.needsUpdate = true;

export const planarReflUniforms = {
  tRefl: { value: fallbackTex },
  tReflBlur: { value: fallbackTex },
  uReflMatrix: { value: new T.Matrix4() },
  uReflTime: { value: 0 },
  uReflEnabled: { value: 0 },
  uReflPlane: { value: .2 },
  tInfected: { value: fallbackTex },
  uInfectedMatrix: { value: new T.Matrix4() },
  uInfectedVisible: { value: 0 },
};

const blurVert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const blurFrag = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  float ws = 0.0;
  for (int i = -4; i <= 4; i++) {
    float w = exp(-float(i * i) / 8.0);
    vec3 s = texture2D(tDiffuse, vUv + uDir * float(i)).rgb;
    if (any(isnan(s)) || any(isinf(s))) s = vec3(0.0);
    c += clamp(s, 0.0, 32.0) * w;
    ws += w;
  }
  gl_FragColor = vec4(c / max(ws, 0.001), 1.0);
}
`;

const BIAS = new T.Matrix4().set(
  0.5, 0.0, 0.0, 0.5,
  0.0, 0.5, 0.0, 0.5,
  0.0, 0.0, 0.5, 0.5,
  0.0, 0.0, 0.0, 1.0
);

export function reflectionRefreshDue({force=false,dirty=false,exitingWater=false,planeChanged=false,allowAuto=true,moved=false,turned=false,aspectChanged=false,now=0,lastRenderAt=-Infinity,pressure=0}){
  const load=Math.max(0,Math.min(1,pressure)),movingInterval=65+load*85,idleInterval=450+load*450;
  return !!(force||dirty||exitingWater||planeChanged||(allowAuto&&(((moved||turned||aspectChanged)&&now-lastRenderAt>=movingInterval)||now-lastRenderAt>=idleInterval)));
}

export function createPlanarReflection(renderer, scene) {
  // Keep skinned reflections current even when the static district is cached.
  // Three proxy meshes share the live bones and geometry. No second district
  // traversal, scene reparenting or additional shadow map.
  const silhouettes=new T.Scene(),nearby=[],proxies=[];
  const ink=new T.MeshBasicMaterial({color:0x151d28,side:T.DoubleSide});
  const live=new T.WebGLRenderTarget(384,216);
  planarReflUniforms.tInfected.value=live.texture;
  const clear=new T.Color();
  function drawInfected(enemies,camera,planeY){
    planarReflUniforms.uInfectedVisible.value=0;
    if(planeY<10||!enemies?.length||camera.position.y>24)return;
    nearby.length=0;
    for(const e of enemies){
      if(!e.alive||!e.root.visible||!e.mirrorBody||Math.abs(e.root.position.y-planeY)>.32)continue;
      const d=e.root.position.distanceToSquared(camera.position);
      if(d>24*24)continue;
      let i=0;
      while(i<nearby.length&&nearby[i].root.position.distanceToSquared(camera.position)<=d)i++;
      if(i>=3)continue;
      nearby.splice(i,0,e);
      if(nearby.length>3)nearby.pop();
    }
    if(!nearby.length)return;
    for(const proxy of proxies)proxy.visible=false;
    for(let i=0;i<nearby.length;i++){
      const body=nearby[i].mirrorBody;
      let proxy=proxies[i];
      if(!proxy){
        proxy=new T.SkinnedMesh(body.geometry,ink);
        proxy.matrixAutoUpdate=false;proxy.matrixWorldAutoUpdate=false;
        proxy.frustumCulled=false;
        proxies.push(proxy);silhouettes.add(proxy);
      }
      nearby[i].root.updateMatrixWorld(true);
      body.skeleton.update();
      proxy.visible=true;
      proxy.geometry=body.geometry;proxy.skeleton=body.skeleton;
      proxy.matrixWorld.copy(body.matrixWorld);
      proxy.bindMatrix.copy(body.bindMatrix);
      proxy.bindMatrixInverse.copy(body.bindMatrixInverse);
    }
    const prior=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(clear);
    try{
      renderer.setClearColor(0,0);
      renderer.setRenderTarget(live);
      renderer.clear();
      renderer.render(silhouettes,mirrorCam);
      planarReflUniforms.uInfectedMatrix.value.copy(nextMatrix);
      planarReflUniforms.uInfectedVisible.value=1;
    }finally{
      renderer.setRenderTarget(prior);
      renderer.setClearColor(clear,alpha);
    }
  }
  const mirrorCam = new T.PerspectiveCamera(74, 16 / 9, 0.1, 4800);
  const fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsQuad = new T.Mesh(new T.PlaneGeometry(2, 2), null);
  const fsScene = new T.Scene();
  fsScene.add(fsQuad);

  const blurMat = new T.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uDir: { value: new T.Vector2() },
    },
    vertexShader: blurVert,
    fragmentShader: blurFrag,
    depthTest: false,
    depthWrite: false,
  });

  let rt = null;
  let blurA = null;
  let blurB = null;
  let bw = 8;
  let bh = 8;
  let scale = 0.30;
  let dirty = true;
  let refreshFailed = false;

  const setSize = (width, height, nextScale = scale) => {
    scale = nextScale;
    const w = Math.max(8, Math.floor(width * scale));
    const h = Math.max(8, Math.floor(height * scale));
    bw = Math.max(4, Math.floor(w * 0.5));
    bh = Math.max(4, Math.floor(h * 0.5));
    if (rt && rt.width === w && rt.height === h) return;
    rt?.dispose();
    blurA?.dispose();
    blurB?.dispose();
    const opts = {
      type: T.HalfFloatType,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      stencilBuffer: false,
    };
    dirty = true;
    planarReflUniforms.uReflEnabled.value = 0;
    planarReflUniforms.tRefl.value = fallbackTex;
    planarReflUniforms.tReflBlur.value = fallbackTex;
    rt = new T.WebGLRenderTarget(w, h, { ...opts, depthBuffer: true });
    blurA = new T.WebGLRenderTarget(bw, bh, { ...opts, depthBuffer: false });
    blurB = new T.WebGLRenderTarget(bw, bh, { ...opts, depthBuffer: false });
  };

  const initialSize = renderer.getDrawingBufferSize(new T.Vector2());
  setSize(Math.max(64, initialSize.x || 1280), Math.max(64, initialSize.y || 720));

  const forward = new T.Vector3();
  const right = new T.Vector3();
  const mForward = new T.Vector3();
  const mRight = new T.Vector3();
  const mUp = new T.Vector3();
  const lookTarget = new T.Vector3();
  const lastCamPos = new T.Vector3(1e9, 1e9, 1e9);
  const lastCamQuat = new T.Quaternion();
  let lastPlaneY = NaN;
  const nextMatrix = new T.Matrix4();
  let lastAspect = NaN;
  let lastRenderAt = -Infinity;
  let submerged = false;

  return {
    uniforms: planarReflUniforms,
    resize(quality = 'balanced') {
      const size = renderer.getDrawingBufferSize(new T.Vector2());
      const s = quality === 'retro' ? 0.25 : 0.30;
      setSize(Math.max(64, size.x), Math.max(64, size.y), s);
    },
    update(camera, time, hide = [], force = false, allowAuto = true, pressure = 0, enemies = []) {
      planarReflUniforms.uReflTime.value = time;
      if (!rt || !camera || !camera.isPerspectiveCamera) return;
      const planeY = reflectionPlane(camera.position);
      if (camera.position.y < planeY + 0.05) {
        planarReflUniforms.uReflEnabled.value = 0;
        submerged = true;
        return;
      }
      const exitingWater = submerged;
      submerged = false;

      const now = performance.now();
      const moved = camera.position.distanceToSquared(lastCamPos) > 0.36;
      const turned = 2 * Math.acos(Math.min(1, Math.abs(camera.quaternion.dot(lastCamQuat)))) > 0.05;
      const planeChanged = planeY !== lastPlaneY;
      // The matrix belongs to the captured texture. A FOV-only change in the
      // main view still projects the same world positions into that texture.
      const aspectChanged = !Number.isFinite(lastAspect) || Math.abs(camera.aspect - lastAspect) > 0.0001;
      const shouldRender = reflectionRefreshDue({force,dirty,exitingWater,planeChanged,allowAuto,moved,turned,aspectChanged,now,lastRenderAt,pressure});
      if (!shouldRender && (!enemies.length || planeY<10)){
        planarReflUniforms.uInfectedVisible.value=0;
        return;
      }

      camera.updateWorldMatrix(true,false);
      forward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      right.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();

      mirrorCam.position.set(camera.position.x, 2 * planeY - camera.position.y, camera.position.z);
      mForward.set(forward.x, -forward.y, forward.z).normalize();
      mRight.set(right.x, -right.y, right.z).normalize();
      mUp.crossVectors(mRight, mForward).normalize();
      mirrorCam.up.copy(mUp);
      lookTarget.copy(mirrorCam.position).add(mForward);
      mirrorCam.lookAt(lookTarget);

      mirrorCam.fov = camera.fov;
      mirrorCam.aspect = camera.aspect;
      mirrorCam.near = Math.max(0.25, camera.near);
      mirrorCam.far = planeY > 10 ? 195 : 360;
      mirrorCam.updateProjectionMatrix();
      mirrorCam.updateMatrixWorld(true);

      nextMatrix.copy(BIAS)
        .multiply(mirrorCam.projectionMatrix)
        .multiply(mirrorCam.matrixWorldInverse);
      drawInfected(enemies,camera,planeY);
      if(!shouldRender)return;

      const prevTarget = renderer.getRenderTarget();
      const prevFace = renderer.getActiveCubeFace();
      const prevLevel = renderer.getActiveMipmapLevel();
      const prevAutoReset = renderer.info.autoReset;
      const savedVis = new Map();
      try {
        const hideItems = typeof hide === 'function' ? hide() : hide;
        for (const item of hideItems) {
          if (!item) continue;
          if (item.cityOnly && planeY < 10) continue;
          const obj = item.obj || item;
          if (obj && obj.visible !== undefined) {
            if (!savedVis.has(obj)) savedVis.set(obj, obj.visible);
            obj.visible = false;
          }
        }
        renderer.info.autoReset = false;
        renderer.setRenderTarget(rt);
        renderer.clear();
        renderer.render(scene, mirrorCam);

        fsQuad.material = blurMat;
        blurMat.uniforms.tDiffuse.value = rt.texture;
        blurMat.uniforms.uDir.value.set(1.0 / bw, 0);
        renderer.setRenderTarget(blurA);
        renderer.render(fsScene, fsCam);

        blurMat.uniforms.tDiffuse.value = blurA.texture;
        blurMat.uniforms.uDir.value.set(0, 2.2 / bh);
        renderer.setRenderTarget(blurB);
        renderer.render(fsScene, fsCam);
      } catch (error) {
        dirty = true;
        planarReflUniforms.uReflEnabled.value = 0;
        if (!refreshFailed) console.warn('Planar reflection refresh failed.', error);
        refreshFailed = true;
        return;
      } finally {
        for (const [obj, vis] of savedVis) obj.visible = vis;
        renderer.info.autoReset = prevAutoReset;
        renderer.setRenderTarget(prevTarget, prevFace, prevLevel);
      }

      // Publish only after the mirror and both blur passes complete.
      planarReflUniforms.uReflMatrix.value.copy(nextMatrix);
      planarReflUniforms.tRefl.value = rt.texture;
      planarReflUniforms.tReflBlur.value = blurB.texture;
      planarReflUniforms.uReflPlane.value = planeY;
      planarReflUniforms.uReflEnabled.value = 1;
      dirty = false;
      refreshFailed = false;
      lastRenderAt = now;
      lastCamPos.copy(camera.position);
      lastCamQuat.copy(camera.quaternion);
      lastPlaneY = planeY;
      lastAspect = camera.aspect;
    },
    dispose() {
      live.dispose();
      ink.dispose();
      planarReflUniforms.tInfected.value=fallbackTex;
      planarReflUniforms.uInfectedVisible.value=0;
      rt?.dispose();
      blurA?.dispose();
      blurB?.dispose();
      blurMat.dispose();
      fsQuad.geometry.dispose();
    },
  };
}
