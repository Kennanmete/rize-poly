import {piyonYonu} from '../src/v3/piyonYon.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { kotoIskeleti } from '../src/v3/kotoIskelet.js';

function rig() {
  const r = kotoIskeleti(new THREE.MeshBasicMaterial(), .705, 2.5);
  const mesh = r.mesh;
  const sample = (step, reduced=false) => {
    r.pose(1,piyonYonu(step),true,reduced);
    mesh.updateMatrixWorld(true);
    return Array.from({length:mesh.geometry.attributes.position.count},
      (_,i)=>mesh.getVertexPosition(i,new THREE.Vector3()));
  };
  return { mesh, sample };
}

test('Koto: every vertex has normalized weights and every face vertex follows only the head', () => {
  const {mesh,sample} = rig();
  const {uv,skinWeight,skinIndex}=mesh.geometry.attributes;
  const rest=sample(0,true), moving=sample(.5);
  const face=[];
  for (let i=0;i<uv.count;i++) {
    assert.ok(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)-1)<1e-6);
    assert.ok(Number.isFinite(moving[i].length()));
    if (uv.getY(i) > 1-77/486) {
      assert.equal(mesh.skeleton.bones[skinIndex.getX(i)].name,'head');
      face.push(i);
    }
  }
  assert.ok(face.length>10);
  for(const i of face) assert.ok(Math.abs(rest[i].distanceTo(rest[0])-moving[i].distanceTo(moving[0]))<1e-6);
});

test('Koto: both legs stay planted in all four poses',()=>{
  const {mesh,sample}=rig();
  for(const at of [0,8,16,24]){
    sample(at);
    for(const joint of ['hip','knee','ankle']) for(const i of [0,1]) {
      assert.equal(mesh.skeleton.getBoneByName(joint+i).rotation.x,0);
      assert.equal(mesh.skeleton.getBoneByName(joint+i).rotation.z,0);
    }
  }
});

test('Koto: front face follows neck, blinks and respects reduced motion', () => {
  const {mesh,pose}=kotoIskeleti(new THREE.MeshBasicMaterial(),.705,2.5,new THREE.Texture());
  const face=mesh.getObjectByName('KotoFace');
  assert.equal(face.parent.name,'head');
  const shader={uniforms:{},fragmentShader:THREE.ShaderLib.basic.fragmentShader};
  face.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/vec2\(1221\.,1288\.\)/);
  const rest=face.parent.quaternion.clone();
  pose(1.91,piyonYonu(8),true,false);
  assert.equal(shader.uniforms.kotoBlink.value,1);
  assert.ok(rest.angleTo(face.parent.quaternion)>.03);
  pose(1.91,piyonYonu(0),true,true);
  assert.equal(shader.uniforms.kotoBlink.value,0);
  assert.ok(rest.angleTo(face.parent.quaternion)<1e-6);
});

test('Koto: chin stays in front of neck through turns, breathing and steps', () => {
  const px = 2.04 / 486;
  const {mesh,pose}=kotoIskeleti(new THREE.MeshBasicMaterial(),168*px,2.04/Math.cos(.615),new THREE.Texture());
  const face=mesh.getObjectByName('KotoFace');
  const p=new THREE.Vector3(), camera=new THREE.Vector3();
  for(let i=0;i<140;i++) {
    pose(i/10,piyonYonu(i%32),true,false);
    mesh.updateMatrixWorld(true);
    for(const pitch of [.575,.615,.655]) {
      camera.set(0,Math.sin(pitch),Math.cos(pitch));
      const neck=Math.max(...[0,1].map(j=>mesh.getVertexPosition(j,p).dot(camera)));
      for(let j=0;j<face.geometry.attributes.position.count;j++){
        face.getVertexPosition(j,p);
        if(Math.abs(p.x)>17*px || p.y>0) continue;
        assert.ok(p.applyMatrix4(face.matrixWorld).dot(camera)>neck+px);
      }
    }
  }
});

import {karakterPozu} from '../src/v3/karakterPozu.js';
test('Idle hybrid pose-swap rotates poses, plays event reactions, respects reduced motion, and blinks',()=>{
  const sample=f=>karakterPozu(f/24,true,false);
  // Rest before idle window (frame 72)
  assert.equal(sample(30).poseIdx, -1);
  // First idle slot plays tesbih (72..151), second slot (288+72) rotates to telefon
  assert.equal(sample(76).poseName, 'tesbih');
  assert.equal(sample(76).poseIdx, 0);
  assert.equal(sample(90).poseIdx, 1);
  assert.equal(sample(288 + 76).poseName, 'telefon');
  assert.equal(sample(45).blink, 1);
  assert.equal(sample(49).blink, 0);
  assert.deepEqual(karakterPozu(1,true,true),karakterPozu(8,false,true));

  // Verify poseMesh swaps cleanly for idle AND manual triggers while keeping KotoFace visible
  const mat = new THREE.MeshBasicMaterial();
  const t0 = new THREE.Texture(), t1 = new THREE.Texture();
  const s0 = new THREE.Texture(), s1 = new THREE.Texture();
  const {mesh, pose, tepkiVer} = kotoIskeleti(mat, .705, 2.5, new THREE.Texture(), { tesbih: [t0, t1], telefon: [s0, s1] });
  const swap = mesh.getObjectByName('KotoPoseSwap');
  assert.ok(swap);
  pose(1, piyonYonu(0), true, false, 30/24);
  assert.equal(swap.visible, false);
  assert.equal(mat.visible, true);
  pose(1, piyonYonu(0), true, false, 76/24);
  assert.equal(swap.visible, true);
  assert.equal(mat.visible, false);
  assert.equal(swap.material.map, t0);
  pose(1, piyonYonu(0), true, false, 90/24);
  assert.equal(swap.material.map, t1);
  // Trigger overrides idle immediately
  tepkiVer('telefon', 2.0);
  pose(1.1, piyonYonu(0), true, false, 30/24);
  assert.equal(swap.visible, true);
  assert.equal(swap.material.map, s0);
  // Reduced motion always disables swap
  pose(1.1, piyonYonu(0), true, true, 76/24);
  assert.equal(swap.visible, false);
  assert.equal(mat.visible, true);
});

test('Projected eye line stays level in every quadrant',()=>{
  const {mesh,pose}=kotoIskeleti(new THREE.MeshBasicMaterial(),.705,2.5,new THREE.Texture());
  const face=mesh.getObjectByName('KotoFace');
  for(const at of [1,14,19,29]){
    const stance=piyonYonu(at);
    mesh.rotation.y=stance.dir*stance.yaw;
    mesh.scale.x=stance.dir;
    for(let i=0;i<329;i++){
      pose(i/24,stance,true,false);
      mesh.updateMatrixWorld(true);
      const eye=new THREE.Vector3(1,0,0).transformDirection(face.matrixWorld);
      const roll=eye.y*Math.cos(.615)-eye.z*Math.sin(.615);
      assert.ok(Math.abs(roll)<.025);
    }
  }
});
