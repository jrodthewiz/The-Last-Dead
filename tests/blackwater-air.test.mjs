import test from 'node:test';
import assert from 'node:assert/strict';
import {renderAir, renderIron, startTidalAir} from '../island/tidal-air.js';

test('air and iron loops have clean seams, bounded peaks and no audible DC', async () => {
  for (const render of [renderAir, renderIron]) {
    const samples = await render();
    assert.deepEqual(samples, await render());
    let peak = 0, sum = 0, energy = 0;
    for (const s of samples) {
      assert.ok(Number.isFinite(s));
      peak = Math.max(peak, Math.abs(s)); sum += s; energy += s * s;
    }
    assert.ok(peak > .8 && peak < .901);
    assert.ok(Math.abs(sum / samples.length) < .0001);
    assert.ok(Math.sqrt(energy / samples.length) > .07);
    assert.ok(samples[0] === 0 && samples.at(-1) === 0);
  }
});

test('two fixed loops follow shelter, shoreline and motion and never bypass the master', async () => {
  const sources = [], gains = [], filters = [], master = {};
  const param = () => ({calls: 0, setTargetAtTime(value, t, decay) {
    assert.ok(Number.isFinite(value) && Number.isFinite(t) && decay > 0);
    this.value = value; this.calls++;
  }});
  const node = () => ({outputs:[], connect(destination) { this.outputs.push(destination); }});
  const context = {
    currentTime: 0,
    createBufferSource() {
      const source = {...node(), playbackRate:param(), start(){this.starts=(this.starts||0)+1;}};
      sources.push(source); return source;
    },
    createGain() { const g={...node(), gain:param()}; gains.push(g); return g; },
    createBuffer(channels,length,rate) {
      assert.equal(channels,1); assert.equal(rate,16000);
      const data = new Float32Array(length);
      return {getChannelData:()=>data};
    },
    createBiquadFilter() {const f={...node(), frequency:param(), Q:param()}; filters.push(f); return f;},
    createStereoPanner:()=>({...node(),pan:param()}),
  };
  const bed = await startTidalAir(context, master);
  const [air, iron, rain] = gains.map(g=>g.gain), [low, cut, showers] = filters;
  assert.equal(cut.type,'highpass'); assert.deepEqual(cut.outputs,[master]);
  assert.equal(air.calls,1);
  const hillside = low.frequency.value;
  context.currentTime = .2; bed.update(2, Infinity, false, false);
  const exposed = air.value, ringing = iron.value, rainOutside = rain.value;
  assert.ok(low.frequency.value > hillside);
  context.currentTime = .4; bed.update(2, 5, false, false);
  assert.ok(rainOutside>0 && rain.value<rainOutside*.2);
  assert.ok(air.value < exposed && iron.value > ringing && low.frequency.value < hillside);
  context.currentTime = .6; bed.update(2, Infinity, true, true);
  assert.ok(air.value < exposed && iron.value < ringing);
  for (let i=0;i<7200;i++) {
    context.currentTime = 1+i/60;
    bed.update(10+Math.sin(i/50)*30,i%40<20?20:Infinity,i%80<20,false);
    assert.ok(air.value+iron.value+rain.value < .08);
  }
  assert.ok(air.calls <= 965);
  assert.equal(sources.length,2); assert.equal(gains.length,3);
  assert.equal(showers.type,'bandpass');
  assert.deepEqual(sources[0].outputs,[gains[0],showers]);
  assert.deepEqual(sources[1].outputs,[gains[1]]);
  assert.deepEqual(showers.outputs,[gains[2]]);
  assert.deepEqual(gains[2].outputs,[cut]);
  for (const source of sources) {
    assert.ok(source.loop && source.starts === 1);
    assert.equal(source.outputs[0].outputs[0].outputs[0],cut);
  }
});
