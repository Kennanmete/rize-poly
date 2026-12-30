import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { piyonGolgesi } from '../src/v3/piyonGolge.js';
import { KARELER, piyonNokta, yapiNokta } from '../src/v3/tahtaVeri.js';

test('Contact anchors both feet and fades above board',()=>{
  const mesh=piyonGolgesi(), u=mesh.material.uniforms;
  const light=new Vector3(-11,13,-1.5);
  mesh.userData.updateShadow(light,0);
  assert.equal(u.contact.value,1);
  assert.ok(u.sun.value.x>0 && u.sun.value.y>0);
  const morning=u.reach.value;
  mesh.userData.updateShadow(new Vector3(-13,7.5,-1.5),1);
  
  assert.ok(u.reach.value>morning && u.contact.value<.05);
});

test('Single pawn is separated from building along camera horizontal on all four edges',()=>{
  for(const {id,tur} of KARELER) if(tur==='mulk'){
    const delta=piyonNokta(id).sub(yapiNokta(id));
    assert.ok(Math.abs(delta.x-delta.z)/Math.SQRT2>.55);
  }
});

import {piyonYonu,piyonKaresi,ADIM_SURE} from '../src/v3/piyonYon.js';

test('32 tiles have four front poses without a reverse view',()=>{
  const poses=new Set();
  for(let at=0;at<32;at++) {
    const pose=piyonYonu(at);
    poses.add(pose);
    assert.equal(pose.dir,at<16?-1:1);
    assert.equal(pose.upper,at>=8 && at<24);
    assert.ok(Math.abs(pose.yaw)<.3);
  }
  assert.equal(poses.size,4);
});

test('Travel is continuous at 60 and 144 Hz, independent of character holds',()=>{
  for(const fps of [60,144]){
    const n=fps*ADIM_SURE;
    let prev=piyonKaresi(0);
    assert.equal(prev.distance,0);
    for(let i=1;i<=n;i++){
      const pose=piyonKaresi(i/n);
      assert.ok(pose.distance>prev.distance && pose.distance-prev.distance<=1.51/n);
      assert.ok(pose.height>=0 && pose.height<=.26);
      prev=pose;
    }
    assert.equal(prev.distance,1);
    assert.equal(prev.height,0);
    assert.equal(prev.scale,1);
  }
});
