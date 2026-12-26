import * as T from '../vendor/three.module.js';

// Combine the two storm glow radii before they reach the GPU. The original
// kernels used texel steps of one and two. One linear sample between adjacent
// texels reproduces both weights, and symmetry handles the opposite side.
export function bloomTaps(){
 const impulse=new Float64Array(37);
 let sum=0;
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
   const weight=Math.exp(-(i*i+j*j)/14);
   impulse[18+i+2*j]+=weight;sum+=weight;
 }
 const taps=[[0,impulse[18]/sum]];
 for(let i=1;i<18;i+=2){
   const a=impulse[18+i],b=impulse[19+i];
   taps.push([i+b/(a+b),(a+b)/sum]);
 }
 return taps;
}
const bloomKernel=bloomTaps().map(([x,k])=>x===0?
 'vec3 c=texture2D(picture,vUv).rgb*'+k.toFixed(10)+';':
 'c+=(texture2D(picture,vUv+dir*'+x.toFixed(8)+').rgb+texture2D(picture,vUv-dir*'+x.toFixed(8)+').rgb)*'+k.toFixed(10)+';'
).join('\n');

// Crisp low-poly geometry with a restrained film finish. The scene stays HDR
// until this one output pass; the HUD is never blurred or colour-graded.
export function createPresentation(renderer){
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,samples:Math.min(4,renderer.capabilities.maxSamples)});
 if(renderer.capabilities.reversedDepthBuffer){
   target.depthTexture=new T.DepthTexture(1,1,T.FloatType);
   target.resolveDepthBuffer=false;
 }
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const bloomA=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});
 const bloomB=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});
 const passScene=new T.Scene(),passCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const passQuad=new T.Mesh(new T.PlaneGeometry(2,2),null);passScene.add(passQuad);
 const brightMat=new T.ShaderMaterial({uniforms:{picture:{value:null},dir:{value:new T.Vector2()},threshold:{value:1.18},knee:{value:.30}},depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D picture;uniform float threshold;uniform float knee;varying vec2 vUv;void main(){vec3 c=texture2D(picture,vUv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);c=clamp(c,vec3(0.),vec3(32.));float l=dot(c,vec3(.2126,.7152,.0722));gl_FragColor=vec4(c*smoothstep(threshold-knee,threshold+knee,l),1.);}`});
 const blurMat=new T.ShaderMaterial({uniforms:{picture:{value:null},dir:{value:new T.Vector2()}},depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D picture;uniform vec2 dir;varying vec2 vUv;
   void main(){
    ${bloomKernel}
    gl_FragColor=vec4(c,1.);
   }`});
 const uniforms={picture:{value:target.texture},texel:{value:new T.Vector2(1,1)},strength:{value:0},glow:{value:0},finish:{value:1},horizonY:{value:.5},reflEnable:{value:1},wetRefl:{value:1},bloomTex:{value:bloomA.texture},bloomStrength:{value:.22},raw:{value:0},sat:{value:.973},contrast:{value:1.043},warm:{value:.52},lift:{value:.54}};
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D picture;uniform vec2 texel;uniform float strength;uniform float glow;uniform float finish;uniform float horizonY;uniform float reflEnable;uniform float wetRefl;uniform sampler2D bloomTex;uniform float bloomStrength;uniform float raw;uniform float sat;uniform float contrast;uniform float warm;uniform float lift;varying vec2 vUv;
   float bayer(vec2 p){vec2 q=mod(floor(p),4.);float a=mod(q.x,2.)*2.+mod(q.y,2.);float b=floor(q.x/2.)*2.+floor(q.y/2.);return (mod(a*3.,4.)*4.+mod(b*3.,4.)+.5)/16.;}
   void main(){
    vec4 srcSample=texture2D(picture,vUv);
    if(any(isnan(srcSample.rgb))||any(isinf(srcSample.rgb)))srcSample.rgb=vec3(0.);
    vec3 bloomSample=texture2D(bloomTex,vUv).rgb;
    if(any(isnan(bloomSample))||any(isinf(bloomSample)))bloomSample=vec3(0.);
    vec3 source=clamp(srcSample.rgb,vec3(0.),vec3(48.))+max(bloomSample,vec3(0.))*bloomStrength;
    if(raw>.5){gl_FragColor=vec4(srcSample.rgb,1.);return;}
    // Resolve local contrast in linear light with a single luminance gain.
    // Bound the correction to avoid ringing along bright sky silhouettes.
    if(finish>.0 && strength==0.){
     vec2 dx=vec2(texel.x,0.),dy=vec2(0.,texel.y);
     vec3 around=.25*(texture2D(picture,vUv+dx).rgb+texture2D(picture,vUv-dx).rgb
                      +texture2D(picture,vUv+dy).rgb+texture2D(picture,vUv-dy).rgb);
     const vec3 weights=vec3(.2126,.7152,.0722);
     float center=dot(srcSample.rgb,weights),nearby=dot(around,weights);
     float delta=(center-nearby)/(.025+center+nearby);
     float gain=.42*clamp(delta,-.16,.16)*(1.-smoothstep(.28,.68,abs(delta)));
     if(!isnan(gain))source+=srcSample.rgb*gain;
    }
    gl_FragColor=vec4(source,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 c=gl_FragColor.rgb;
    float l=dot(c,vec3(.2126,.7152,.0722));
    vec3 graded=mix(vec3(l),c,sat);
    graded+=(1.-smoothstep(.08,.52,l))*vec3(-.008,.012,.033)*lift;
    graded+=smoothstep(.54,.95,l)*vec3(.006,.008,.009)*(1.+warm*.45);
    graded+=smoothstep(.55,.95,l)*vec3(.010,.006,.001)*warm;
    graded=mix(graded,smoothstep(0.,1.,clamp(graded,0.,1.)),.10);
    graded=(graded-.5)*contrast+.5;
    // Protect the black floor while separating mist from warm windows.
    float mid = 4.*l*(1.-l);
    float amber = smoothstep(.035,.32,c.r-c.b);
    // Separate silver sky light and warmer timber without a blue cast on
    // the black floor. Reduce chroma as bright surfaces approach white.
    float silver=smoothstep(.31,.88,l);
    float leaf=smoothstep(.015,.123,c.g-c.b)*smoothstep(.01,.077,c.g-c.r);
    graded += mid*mix(vec3(-.003,.002,.006),vec3(.021,.007,-.013),amber);
    float tone=dot(graded,vec3(.2126,.7152,.0722));
    graded=mix(graded,vec3(tone),.28*silver+.21*leaf);
    graded+=mid*(vec3(.031,.024,.014)*silver+vec3(.006,.004,.003));
    graded+=mid*vec3(.010,.004,-.008)*leaf;
    graded+=mid*vec3(.055,.047,.033)*smoothstep(.10,.59,l);
    graded += (.006-.003*smoothstep(.04,.25,l));
    float edge=smoothstep(.24,.76,length(vUv-.5));
    graded*=1.-edge*.11;
    float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)-.5;
    graded+=grain*.0025;
    c=mix(c,graded,finish);
    vec3 quantized=floor(clamp(c,0.,1.)*63.+bayer(gl_FragCoord.xy))/63.;
    gl_FragColor=vec4(clamp(mix(c,quantized,strength*finish),0.,1.),1.);
   }`});
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));renderer.info.autoReset=false;
 return {enabled:true,target,uniforms,
  resize(quality='balanced'){const size=renderer.getDrawingBufferSize(new T.Vector2());target.setSize(size.x,size.y);const bw=Math.max(1,Math.floor(size.x/4)),bh=Math.max(1,Math.floor(size.y/4));bloomA.setSize(bw,bh);bloomB.setSize(bw,bh);uniforms.texel.value.set(1/Math.max(1,size.x),1/Math.max(1,size.y));uniforms.strength.value=quality==='retro'?.05:0;},
  render(world,view){renderer.info.reset();if(!this.enabled){renderer.setRenderTarget(null);renderer.render(world,view);return;}
   renderer.setRenderTarget(target);renderer.render(world,view);
   const pictureTexture=target.texture;uniforms.picture.value=pictureTexture;
   const bw=bloomA.width,bh=bloomA.height;
   passQuad.material=brightMat;
   brightMat.uniforms.picture.value=pictureTexture;
   renderer.setRenderTarget(bloomA);renderer.render(passScene,passCamera);
   passQuad.material=blurMat;
   blurMat.uniforms.picture.value=bloomA.texture;
   blurMat.uniforms.dir.value.set(1/bw,0);
   renderer.setRenderTarget(bloomB);renderer.render(passScene,passCamera);
   blurMat.uniforms.picture.value=bloomB.texture;
   blurMat.uniforms.dir.value.set(0,1/bh);
   renderer.setRenderTarget(bloomA);renderer.render(passScene,passCamera);
   renderer.setRenderTarget(null);renderer.render(scene,camera);
  }
 };
}
