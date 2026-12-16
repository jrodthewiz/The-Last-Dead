// Blackwater's wind and the sympathetic ringing of the island's ironwork.
// Render once at a fixed rate. No timers, network requests or per-frame voices.
const sampleRate = 16000;
const tau = 2 * Math.PI;
const unit = n => Math.max(0, Math.min(1, n));

function finish(data) {
  // Remove DC before the loop seam. Cosine tapers keep both end slopes flat.
  const mean = data.reduce((a, b) => a + b, 0) / data.length;
  let peak = 0;
  for (let i = 0; i < data.length; i++) {
    const edge = Math.min(i, data.length - 1 - i);
    const fade = edge >= 480 ? 1 : .5 - .5 * Math.cos(Math.PI * edge / 480);
    data[i] = (data[i] - mean) * fade;
    peak = Math.max(peak, Math.abs(data[i]));
  }
  const scale = .9 / Math.max(peak, 1e-6);
  for (let i = 0; i < data.length; i++) data[i] *= scale;
  return data;
}

export function renderAir() {
  const air = new Float32Array(sampleRate * 7.31);
  let seed = 641979, fast = 0, slow = 0;
  for (let i = 0; i < air.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    fast += .36 * (seed / 2147483648 - 1 - fast);
    slow += .036 * (fast - slow);
    air[i] = fast - slow;
  }
  return finish(air);
}

export async function renderIron() {
  const iron = new Float32Array(sampleRate * 19);
  // A slow bow, a smaller answering note, then a falling pair. Each partial
  // drifts down independently. The opposing reflections never feed back.
  for (const [start, base, strength, length] of [[.8, 147, .8, 4], [5.2, 219, .36, 2.4],
    [11.3, 164, .56, 3.2], [13.5, 138, .7, 4.6]]) {
    const offset = Math.round(start * sampleRate);
    for (let i = 0; i < sampleRate * length; i++) {
      // Yield while synthesizing so loading a new save does not stall the first frame.
      if ((i & 8191) === 0) {
        if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
        else await new Promise(resolve => setTimeout(resolve, 0));
      }
      const t = i / sampleRate, u = t / length;
      const phase = tau * base * (t - .012 * t * u);
      const envelope = strength * Math.sin(Math.PI * u) ** 2;
      iron[offset + i] += envelope * (.58 * Math.sin(phase) + .24 * Math.sin(phase * 1.014)
        + .14 * Math.sin(phase * 2.71 + .32 * Math.sin(t * 6)) + .04 * Math.sin(phase * 4.13));
    }
  }
  for (let i = iron.length - 1; i >= 752; i--) iron[i] += .21 * iron[i - 496] - .13 * iron[i - 752];
  return finish(iron);
}

// Sample only on the existing 8 Hz ambient tick. A single nearby tree
// softens the rain, while overlapping crowns bring out the leaf rustle.
export function canopyCover(listener, trees) {
  if (!listener || !trees) return 0;
  let cover=0;
  for (const tree of trees) {
    const dx=tree.x-listener.x, dz=tree.z-listener.z;
    const reach=8+6*tree.scale, d2=dx*dx+dz*dz;
    if (d2>=reach*reach) continue;
    cover+=.74*(1-d2/(reach*reach))**2;
    if (cover>=1) return 1;
  }
  return cover;
}

export async function startTidalAir(context, output) {
  function loop(samples) {
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = context.createBuffer(1, samples.length, sampleRate);
    source.buffer.getChannelData(0).set(samples);
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain);
    source.start();
    return {source, gain};
  }
  const overtones = await renderIron();
  const air = loop(renderAir()), iron = loop(overtones);
  const low = context.createBiquadFilter(), cut = context.createBiquadFilter();
  low.type = 'lowpass'; low.frequency.value = 480; low.Q.value = -3;
  cut.type = 'highpass'; cut.frequency.value = 58; cut.Q.value = -3;
  const pan = context.createStereoPanner();
  air.gain.connect(low); low.connect(cut);
  // Split the same wind source above the gusts for rain on exposed surfaces.
  const showers=context.createBiquadFilter(),rain=context.createGain();
  showers.type='bandpass';showers.frequency.value=3650;showers.Q.value=.79;
  rain.gain.value=0;
  air.source.connect(showers);showers.connect(rain);rain.connect(cut);
  iron.gain.connect(pan); pan.connect(cut);
  cut.connect(output);
  let next = 0;
  function update(height, ceiling, moving, driving, listener, trees) {
    const t = context.currentTime;
    if (t < next) return;
    next = t + .125;
    const cover = Number.isFinite(ceiling) ? unit((8 - (ceiling - height)) / 5) : 0;
    const shore = unit((19 - height) / 16);
    const swell = .5 + .32 * Math.sin(t * .79) + .18 * Math.sin(t * .31);
    const duck = driving ? .36 : 1;
    const canopy=canopyCover(listener,trees);
    const rustle=canopy ? canopy*(.5+.5*Math.sin(t*1.25+.08*listener.x+.06*listener.z)) : 0;
    showers.frequency.setTargetAtTime(3650-canopy*1670,t,.38);
    rain.gain.setTargetAtTime(duck*(.010+.005*swell+.009*rustle)*(1-.91*cover),t,.28);
    // Keep the summed inputs below .08, before the player's volume control.
    air.gain.gain.setTargetAtTime(duck * (.028 + .024 * swell - .010 * canopy) * (1 - .72 * cover), t, .42);
    low.frequency.setTargetAtTime((440 + 420 * shore + 210 * swell) * (1 - .56 * cover), t, .55);
    iron.gain.gain.setTargetAtTime(duck * (moving ? .64 : 1) * (.006 + .012 * cover + .005 * shore), t, .84);
    iron.source.playbackRate.setTargetAtTime(.97 - .18 * cover + .045 * swell, t, 1.6);
    pan.pan.setTargetAtTime(.38 * Math.sin(.37 * t), t, 1.2);
  }
  update(20, Infinity, false, false);
  return {wind: air.source, update};
}

// A short entry slap gives way to a slower band of foam and rising bubbles.
// Render each hand once. The existing one-shot bus owns panning and cleanup.
export function renderStroke(side) {
  const data = new Float32Array(sampleRate * .58);
  let seed = 8142 + side, high = 0, low = 0;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const t = i / sampleRate, noise = seed / 2147483648 - 1;
    high += (.54 - .55 * t) * (noise - high);
    low += .072 * (high - low);
    const sweep = 22 * t * Math.exp(-10 * t);
    data[i] = high * Math.exp(-45 * t) + sweep * (low * 3 + (high - low) * .67);
  }
  for (let j = 0; j < 7; j++) {
    const offset = Math.floor(sampleRate * (.064 + j * .046 + side * .008 * Math.cos(j)));
    const hz = 310 + (j * 197 % 530) + side * 39;
    for (let i = 0; i < sampleRate * .09; i++) {
      const t = i / sampleRate;
      data[offset + i] += .13 * Math.sin(tau * hz * t * (1 + 2 * t)) * Math.exp(-60 * t);
    }
  }
  return finish(data);
}

// A diffuse return off the headland and a tighter answer under a roof.
// Fixed, decorrelated taps leave the original transient clear.
export function renderReturn(covered) {
  const samples = new Float32Array(covered ? 5200 : 12480);
  let seed = covered ? 7727 : 9473;
  const taps = covered ? [.019,.036,.061,.087] : [.082,.145,.217,.29];
  for (const [j,start] of taps.entries()) {
    const decay = covered ? 32 : 14;
    let body = 0, rumble = 0, air = 0;
    for (let i = Math.round(start*sampleRate); i < samples.length; i++) {
      seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
      const t = i/sampleRate-start;
      body += (covered?.41:.16)*(seed/2147483648-1-body);
      rumble += .018*(body-rumble);
      const attack = 1-Math.exp(-t*550);
      // Late arrivals lose treble. A short timber resonance separates
      // the room response from the more diffuse coastal reflection.
      air += (covered?.52:.23)*(body-rumble-air);
      const early = Math.exp(-t*(covered?48:27)-j*.38);
      const resonance = covered ? .063*Math.sin(tau*(154+31*j)*t)*Math.exp(-t*23) : 0;
      const colour = air+(body-rumble-air)*early+resonance;
      samples[i] += colour*attack*Math.exp(-t*decay)/(1+j*.5);
    }
  }
  return finish(samples);
}
