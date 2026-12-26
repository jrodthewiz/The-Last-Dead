import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createFeedback} from '../island/feedback.js';

test('ejected cases tumble in compact batches and retire together',()=>{
 const scene=new T.Scene(),f=createFeedback(scene,()=>0);
 const body=scene.getObjectByName('Spent cases'),cap=scene.getObjectByName('Case rims');
 const p=new T.Vector3(1,1,2),v=new T.Vector3(1,1,.5),a=new T.Matrix4(),b=new T.Matrix4();
 assert.equal(body.count,0);
 f.eject(p,v,false);body.getMatrixAt(0,a);
 f.update(1/30);body.getMatrixAt(0,b);
 assert.notEqual(a.elements[5],b.elements[5]);
 assert.equal(body.count,1);assert.equal(cap.count,1);
 cap.getMatrixAt(0,a);assert.ok(a.equals(b));
 f.update(1);f.eject(p,v,true);f.update(.49);
 assert.equal(body.count,1);assert.equal(cap.count,1);
 assert.equal(body.instanceColor.getX(0),Math.fround(new T.Color(0x924532).r));
 for(let i=0;i<41;i++)f.eject(p,v,false);
 assert.equal(body.count,24);
 f.clear();assert.equal(body.count,0);assert.equal(cap.count,0);
 const version=body.instanceMatrix.version;f.update(.02);
 assert.equal(body.instanceMatrix.version,version);
});
