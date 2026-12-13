import * as T from '../vendor/three.module.js';
import {random} from './data.js';

export const ENVIRONMENT_SEED = 641982;

// Procedural equirectangular coastal sky used as an IBL source. It is deliberately
// low-frequency: the visible sky remains the painted storm dome; this is the
// bounce/reflection term that makes metal, glass and wet asphalt belong to it.
export function createEnvironment(renderer,scene){
 const next=random(ENVIRONMENT_SEED);
 const w=1024,h=512,c=document.createElement('canvas');c.width=w;c.height=h;
 const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,0,h);
 g.addColorStop(0,'#141c24');g.addColorStop(.26,'#262e34');g.addColorStop(.45,'#394f6a');g.addColorStop(.50,'#527291');g.addColorStop(.52,'#27333e');g.addColorStop(.72,'#181a18');g.addColorStop(1,'#0c0f0e');
 x.fillStyle=g;x.fillRect(0,0,w,h);
 // Layered muted cool marine storm cloud streaks so wet specular belongs to the dusk sky.
 for(let i=0;i<48;i++){
  const yy=h*(.04+next()*.42),ww=w*(.10+next()*.40),hh=3+next()*16;
  const grd=x.createLinearGradient(0,yy-hh,0,yy+hh);
  grd.addColorStop(0,'rgba(168,142,120,0)');grd.addColorStop(.5,`rgba(139,174,204,${.04+next()*.08})`);grd.addColorStop(1,'rgba(168,142,120,0)');
  x.fillStyle=grd;x.fillRect(w*next()-ww*.5,yy-hh,ww,hh*2);
 }
 // Restrained warm storm sky break aligned to sunDir = (-115, 135, 72).normalize().
 const sx=w*.34,sy=h*.34,rad=x.createRadialGradient(sx,sy,0,sx,sy,200);
 rad.addColorStop(0,'rgba(173,204,232,.44)');rad.addColorStop(.24,'rgba(150,177,206,.24)');rad.addColorStop(.55,'rgba(112,96,86,.08)');rad.addColorStop(1,'rgba(112,96,86,0)');
 x.fillStyle=rad;x.fillRect(0,0,w,h);
 const tex=new T.CanvasTexture(c);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
 const pmrem=new T.PMREMGenerator(renderer);pmrem.compileEquirectangularShader();
 const env=pmrem.fromEquirectangular(tex).texture;
 scene.environment=env;scene.environmentIntensity=.52;
 pmrem.dispose();tex.dispose();
 return env;
}
