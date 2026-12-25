import test from 'node:test';
import assert from 'node:assert/strict';
import {LANDMARKS,terrainHeight,createWorldData} from '../island/data.js';
import {interiorPlan} from '../island/interior-plan.js';
import {surveyCape,chartPoint} from '../island/cape-chart.js';

test('Westlight chart tracks the real capes, island roads and crossing at two metres per sample',()=>{
 const survey=surveyCape();
 assert.equal(survey.length,1024*512);
 assert.ok(survey.every(Number.isFinite));
 for(const p of LANDMARKS.slice(0,7)){
  const [x,y]=chartPoint(p.x,p.z);
  assert.ok(x>20&&x<1004&&y>20&&y<492);
  const v=survey[Math.floor(y)*1024+Math.floor(x)];
  assert.ok(Math.abs(v-terrainHeight(p.x,p.z))<1);
  assert.equal(v<0,p.id==='bridge',p.id);
 }
 const b=createWorldData().buildings.find(b=>b.id==='lightkeeper');
 const charts=interiorPlan(b).pieces.filter(p=>p.shape==='cape-chart');
 assert.equal(charts.length,1);
 assert.equal(charts[0].w/charts[0].d,2);
});
