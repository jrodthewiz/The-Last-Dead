// Opt-in Web Audio. A shared noise buffer drives the drizzle and short splashes.
export function streetSound(button){
  let ctx,master,noise,steps,enabled=false,audible=false,lastPhase,stepIndex=0;
  function gainFor(level){
    const gain=ctx.createGain();
    gain.gain.value=level;
    gain.connect(master);
    return gain;
  }
  function filteredNoise(type,hz){
    const sound=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    sound.buffer=noise;
    filter.type=type;
    filter.frequency.value=hz;
    sound.connect(filter);
    return {sound,filter};
  }
  async function init(){
    ctx=new AudioContext();
    master=ctx.createGain();
    master.gain.value=0;
    master.connect(ctx.destination);
    await ctx.resume();
    const clips=await Promise.all([1,2,3,4].map(async i=>{
      const file=await fetch('./assets/audio/movement/footstep-0'+i+'.ogg');
      if(!file.ok)throw Error('Missing footstep '+i);
      return ctx.decodeAudioData(await file.arrayBuffer());
    }));
    noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    for(const [type,freq,gain] of [['lowpass',440,.057],['bandpass',3950,.019]]){
      const {sound,filter}=filteredNoise(type,freq);
      filter.connect(gainFor(gain));
      sound.loop=true;
      sound.start();
    }
    steps=clips;
  }
  function setAudible(value){
    value=Boolean(value&&enabled&&steps&&!document.hidden);
    if(audible===value)return;
    audible=value;
    master.gain.setTargetAtTime(value?.64:0,ctx.currentTime,.025);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)setAudible(false)});
  button.onclick=async()=>{
    button.disabled=true;
    try{
      if(!ctx)await init();
      if(!enabled)await ctx.resume();
      enabled=!enabled;
      button.setAttribute('aria-pressed',enabled);
      button.textContent=enabled?'Mute':'Sound';
      if(!enabled)setAudible(false);
    }catch(error){
      console.warn('Sound unavailable',error);
      await ctx?.close();
      ctx=steps=null;
      button.textContent='Retry audio';
    }finally{button.disabled=false}
  };
  function strike(distance,wet){
    const t=ctx.currentTime;
    const volume=Math.min(1,3.6/distance);
    const foot=ctx.createBufferSource();
    foot.buffer=steps[stepIndex++%steps.length];
    foot.playbackRate.value=.89+(stepIndex%2)*.085;
    const filter=ctx.createBiquadFilter();
    filter.frequency.value=900+volume*4700;
    foot.connect(filter).connect(gainFor(.62*volume));
    foot.start(t);
    if(!wet)return;
    const spray=filteredNoise('bandpass',2750);
    const envelope=gainFor(0);
    envelope.gain.setValueAtTime(0,t);
    envelope.gain.linearRampToValueAtTime(.13*volume,t+.012);
    envelope.gain.exponentialRampToValueAtTime(.0001,t+.2);
    spray.filter.connect(envelope);
    spray.sound.start(t,stepIndex%3,.22);
  }
  return (playing,visible,phase,distance,wet)=>{
    setAudible(playing);
    if(audible&&visible&&lastPhase!==undefined){
      const delta=(phase-lastPhase+1)%1;
      if(delta<.32&&[.35,.84].some(mark=>(phase-mark+1)%1<delta))strike(distance,wet);
    }
    lastPhase=playing&&visible?phase:undefined;
  };
}
