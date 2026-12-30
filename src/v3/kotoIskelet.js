import { karakterPozu } from './karakterPozu.js';
import { piyonYonu } from './piyonYon.js';
import { kotoYuzu } from './kotoYuz.js';
import * as THREE from 'three';

// Joint anchors and strip cuts use the original 168 x 486 atlas coordinates.
// poseGroups: { kasima: [t0, t1], tesbih: [t0, t1], cay: [t0, t1], telefon: [t0, t1], gozluk: [t0, t1], sevinme: [t0, t1], eyvah: [t0, t1] }
// (also accepts legacy array of textures for backwards compatibility).
export function kotoIskeleti(material, width, height, faceTexture, poseGroups = null, overlayTextures = null, opts = null) {
  const bones = [], points = [], uv = [], indices = [], skin = [], weights = [];
  const px = width / 168, py = height / 486;
  const poseCanvasW = opts?.poseCanvasW ?? 264;
  const timeOffset = opts?.timeOffset ?? 0;
  function joint(name, parent, x, y) {
    const b = new THREE.Bone();
    b.name = name;
    b.userData = { x, y, id: bones.length };
    b.position.set((x - (parent?.userData.x ?? 84)) * px,
      ((parent?.userData.y ?? 483) - y) * py, 0);
    parent?.add(b);
    bones.push(b);
    return b;
  }
  const pelvis = joint('pelvis', null, 83, 251);
  const chest = joint('chest', pelvis, 83, 215);
  const head = joint('head', chest, 84, 84);
  const unifiedHd = !!opts?.unifiedHd;
  const moveHead = !unifiedHd && faceTexture && kotoYuzu(head, faceTexture, px, opts?.faceCfg ?? null, opts?.drawnFace ?? null);
  const limbs = [-1, 1].map((side, i) => {
    const shoulder = joint('shoulder'+i, chest, i ? 135 : 33, 118);
    const elbow = joint('elbow'+i, shoulder, i ? 145 : 23, 185);
    const wrist = joint('wrist'+i, elbow, i ? 136 : 32, 248);
    const hip = joint('hip'+i, pelvis, i ? 107 : 57, 258);
    const knee = joint('knee'+i, hip, i ? 108 : 49, 350);
    const ankle = joint('ankle'+i, knee, i ? 111 : 43, 445);
    return {side, shoulder, elbow, wrist, hip, knee, ankle};
  });

  // Interpolate only near joints. Separate strips let sleeves swing over the shirt.
  function strip(rows, chain, depth, mirror=false) {
    let prev;
    for (let r = 1; r < rows.length; r++) {
      const a = rows[r-1], b = rows[r], count = Math.ceil((b[0]-a[0])/5);
      for (let j = r === 1 ? 0 : 1; j <= count; j++) {
        const [y,l,h,edge=l,ty=y,right=h] = a.map((v,k) => THREE.MathUtils.lerp(v,b[k] ?? b[k===3 ? 1 : k===5 ? 2 : 0],j/count));
        let first = chain[0][0], second = first, blend = 0;
        for (const [bone,start,end] of chain.slice(1)) {
          if (y < start) break;
          first = second;
          second = bone;
          blend = THREE.MathUtils.smoothstep(y,start,end);
        }
        const n = points.length/3;
        for (const x of [l,h]) {
          points.push((mirror ? 84-x : x-84)*px,(483-y)*py,depth);
          uv.push((x === l ? edge : right)/168,1-ty/486);
          skin.push(first.userData.id,second.userData.id,0,0);
          weights.push(1-blend,blend,0,0);
        }
        if (prev !== undefined) indices.push(prev,n,prev+1,prev+1,n,n+1);
        prev = n;
      }
    }
  }

  let torsoEnd = 0;
  if (unifiedHd) {
    // Tek parça yüksek çözünürlüklü cel-shaded piyon: kesik yok, kırpma yok, boyun & bel yumuşak geçişli!
    const fullChain = [[head], [chest, 78, 96], [pelvis, 230, 305]];
    const fullRows = [];
    for (let y = 0; y <= 486; y += 6) fullRows.push([y, 0, 168]);
    strip(fullRows, fullChain, 0);
    torsoEnd = points.length / 3;
  } else {
    const torso = moveHead ? [[chest],[pelvis,191,251]] : [[head],[chest,78,99],[pelvis,191,251]];
    const neck = moveHead
      ? (opts?.neckRows ?? [[79,74,98,74,86],[86,70,99,70,87],[89,59,110,59,89]])
      : [[0,0,168]];
    strip([...neck.map(([y,l,h,x=l,v=y])=>[y,l,h,x,v]),[95,0,168,0,95],[111,32,138,32,111],[142,38,133],[194,39,134],
      [235,43,132],[251,46,132],[268,46,132]],torso,0);
    torsoEnd = points.length/3;
    for (const [i,{shoulder,elbow,wrist,hip,knee,ankle}] of limbs.entries()) {
      const arm = [[shoulder],[elbow,180,190],[wrist,238,253]];
      // Hidden rear shoulder fill (behind torso & sleeve) so raising the arm never opens a gap,
      // without touching the original front shoulder texture at rest.
      {
        const start=points.length/3;
        const uCenter = i ? 136 : 28;
        for(let j=0;j<20;j++){
          const a=j*Math.PI/10, x=Math.cos(a), y=Math.sin(a);
          points.push((shoulder.userData.x+12*x-84)*px,(483-122+12*y)*py,-py*.5);
          uv.push((uCenter+8*x)/168,1-(132-10*y)/486);
          skin.push(shoulder.userData.id,0,0,0);
          weights.push(1,0,0,0);
          if(j>=2) indices.push(start,start+j-1,start+j);
        }
      }
      // Use each arm's true native pixels & lighting from piyon.png (no mirrored lighting or fake UV patches!)
      const sleeveRows = i === 0
        ? [[104,26,44],[115,17,46],[134,14,45],[160,0,40],[198,0,40],[241,0,46],[255,0,50],[277,0,50],[287,0,50]]
        : [[104,120,140],[115,122,148],[134,124,152],[160,128,168],[198,128,168],[241,126,168],[255,126,168],[277,126,168],[287,126,168]];
      strip(sleeveRows, arm, py * .6, false);
      // Seamless native trousers from piyon.png with exact pixel bounds (zero step cuts or hanging strips!)
      const leg = [[pelvis],[hip,253,291],[knee,327,371],[ankle,426,457]];
      strip(i ? [[265,81,132],[290,81,132],[304,81,168],[486,81,168]] :
        [[265,35,81],[290,35,81],[304,0,81],[486,0,81]],leg,-py * 1.2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skin,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  // Short soft occlusion under the jaw; it ends before the T-shirt.
  const colors = new Float32Array(points.length).fill(1);
  if (moveHead) for (let i=0; i<torsoEnd; i++) {
    const y = 483-points[i*3+1]/py;
    const light = .46+.54*THREE.MathUtils.smoothstep(y,86,102);
    colors.fill(light,i*3,i*3+3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  material.vertexColors=true;

  // Tek parça HD karakter için doğal göz kırpma + konuşma ağız shader'ı (UV bozma yok, sıfır taşma)
  const uUnifiedBlink = { value: 0 };
  const uUnifiedTalk = { value: 0 };
  if (unifiedHd && opts?.unifiedFace) {
    const uf = opts.unifiedFace;
    const f = (n) => (Number.isInteger(n) ? `${n}.0` : `${n}`);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uUnifiedBlink = uUnifiedBlink;
      shader.uniforms.uUnifiedTalk = uUnifiedTalk;
      shader.fragmentShader =
        'uniform float uUnifiedBlink; uniform float uUnifiedTalk;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 uPx = vec2(vMapUv.x * 168.0, (1.0 - vMapUv.y) * 486.0);
          if (uUnifiedBlink > 0.01) {
            float dxL = abs(uPx.x - ${f(uf.dxL)});
            float dxR = abs(uPx.x - ${f(uf.dxR)});
            float dx = min(dxL, dxR);
            if (dx < ${f(uf.eyeRx)}) {
              float t = dx / ${f(uf.eyeRx)};
              float span = sqrt(max(0.0, 1.0 - t * t));
              float topY = ${f(uf.topY)} + (1.0 - span) * 0.9;
              float botY = ${f(uf.botY)} - (1.0 - span) * 0.8;
              float lidY = mix(topY, botY, uUnifiedBlink);
              if (uPx.y >= topY - 0.5 && uPx.y <= lidY + 0.7) {
                float mask = smoothstep(topY - 0.5, topY + 0.4, uPx.y) * smoothstep(lidY + 0.7, lidY - 0.2, uPx.y);
                vec3 skinCol = texture2D(map, vec2(vMapUv.x, 1.0 - (topY - ${f(uf.skinOff)}) / 486.0)).rgb * 0.92;
                float lash = exp(-pow((uPx.y - lidY) / 0.55, 2.0)) * smoothstep(1.0, 0.25, t);
                vec3 lidCol = mix(skinCol, vec3(0.11, 0.06, 0.04), lash * 0.82);
                diffuseColor.rgb = mix(diffuseColor.rgb, lidCol, mask);
              }
            }
          }
          if (uUnifiedTalk > 0.03) {
            float mdx = (uPx.x - ${f(uf.mouthX)}) / ${f(uf.mouthRx)};
            float openH = (0.75 + 3.15 * uUnifiedTalk);
            float mdy = (uPx.y - (${f(uf.mouthY)} + 0.9 * uUnifiedTalk)) / openH;
            float md2 = mdx * mdx + mdy * mdy;
            if (md2 < 1.25) {
              float mMask = smoothstep(1.25, 0.50, md2);
              vec3 darkCav = vec3(0.11, 0.03, 0.04);
              float teeth = smoothstep(-0.22, -0.72, mdy) * smoothstep(0.78, 0.18, abs(mdx)) * 0.72;
              float tongue = smoothstep(0.28, 0.85, mdy) * smoothstep(0.72, 0.15, abs(mdx)) * 0.35;
              vec3 mouthCol = mix(darkCav, vec3(0.90, 0.84, 0.76), teeth);
              mouthCol = mix(mouthCol, vec3(0.55, 0.22, 0.22), tongue);
              diffuseColor.rgb = mix(diffuseColor.rgb, mouthCol, mMask * smoothstep(0.03, 0.16, uUnifiedTalk));
            }
          }`
        );
    };
    material.customProgramCacheKey = () => `unified-hd-face-${uf.dxL}-${uf.mouthY}`;
  }
  g.computeVertexNormals();
  const mesh = new THREE.SkinnedMesh(g,material);
  mesh.add(pelvis);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;

  // Normalize poseGroups (accepts either { name: [tex0, tex1] } map or legacy [tex0, tex1] array)
  const groups = Array.isArray(poseGroups)
    ? (poseGroups.length ? { kasima: poseGroups } : {})
    : (poseGroups ?? {});
  const groupKeys = Object.keys(groups);

  // Hybrid idle & reaction pose-swap layer: swaps in exact piyon.png-composited pose frames
  // while keeping KotoFace mounted on the head bone (blinking + tilting cleanly).
  let poseMesh = null;
  let overlayMesh = null;
  if (groupKeys.length) {
    // Pose PNGs are 264x486 (Koto) or 296x486 (Anıl A4Tech keyboard) centered on the 168x486 body axis.
    const pg = new THREE.PlaneGeometry(width * (poseCanvasW / 168), height);
    pg.translate(0, height / 2 - 3 * py, 0);
    const pm = new THREE.MeshBasicMaterial({
      map: groups[groupKeys[0]][0],
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    poseMesh = new THREE.Mesh(pg, pm);
    poseMesh.name = 'KotoPoseSwap';
    poseMesh.castShadow = true;
    poseMesh.visible = false;
    mesh.add(poseMesh);

    if (overlayTextures && Object.keys(overlayTextures).length) {
      // Optional front prop overlay (e.g. sunglasses sitting cleanly in front of KotoFace!)
      const og = new THREE.PlaneGeometry(width * (poseCanvasW / 168), height);
      og.translate(0, height / 2 - 3 * py, 14 * px);
      const om = new THREE.MeshBasicMaterial({
        map: Object.values(overlayTextures)[0],
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      overlayMesh = new THREE.Mesh(og, om);
      overlayMesh.name = 'KotoPoseOverlay';
      overlayMesh.visible = false;
      mesh.add(overlayMesh);
    }
  }

  let tepki = null; // { name, until, start }
  let lastTime = 0;
  function tepkiVer(name, duration = 2.4) {
    if (!groups[name]?.length && !(unifiedHd && name === (opts?.idleAction ?? 'konus'))) return;
    tepki = { name, start: lastTime, until: lastTime + duration };
  }

  const rest = chest.position.y;
  const headRestY = head.position.y;
  function pose(time, stance, active, reduced, idleTime=time) {
    lastTime = time;
    // The pawn moves as a unit. Both feet remain in the same stance.
    const drawing = karakterPozu(time + timeOffset, active, reduced, idleTime + timeOffset);
    const {breath}=drawing;
    chest.position.y = rest + py * breath * 1.7;
    chest.rotation.z = .006 * breath;

    let activeGroup = null;
    let activeFrame = -1;
    let activePhase = 0;
    let activeEnv = 0;
    if (!reduced && poseMesh) {
      if (tepki && time < tepki.until && groups[tepki.name]?.length) {
        activeGroup = tepki.name;
        const elapsed = Math.max(0, time - tepki.start);
        // Gerçekçi tempo: klavye ~3.8 fps, konus (el-kol jesti) ~2.1 fps, tesbih ~1.5 fps, telefon ~0.92 fps
        const fps = activeGroup === 'klavye' ? 3.8 : (activeGroup === 'konus' ? 2.1 : (activeGroup === 'tesbih' ? 1.5 : 0.92));
        const raw = elapsed * fps;
        activeFrame = Math.floor(raw) % groups[activeGroup].length;
        activePhase = raw - Math.floor(raw);
        activeEnv = Math.min(1, elapsed / 0.22) * Math.min(1, (tepki.until - time) / 0.24);
      } else {
        if (tepki && time >= tepki.until) tepki = null;
        if (drawing.poseIdx >= 0) {
          const wanted = drawing.poseName;
          const pick = groups[wanted]?.length ? wanted : groupKeys[0];
          if (pick && groups[pick]?.length) {
            activeGroup = pick;
            if (pick === 'klavye' || pick === 'konus') {
              const raw = time * (pick === 'klavye' ? 3.8 : 2.1);
              activeFrame = Math.floor(raw) % groups[pick].length;
              activePhase = raw - Math.floor(raw);
            } else {
              activeFrame = drawing.poseIdx % groups[pick].length;
              activePhase = drawing.posePhase ?? 0;
            }
            const p = drawing.poseProgress ?? 0.5;
            activeEnv = Math.min(1, p / 0.1) * Math.min(1, (1 - p) / 0.12);
          }
        }
      }
    } else if (!reduced && unifiedHd) {
      const idleAct = opts?.idleAction ?? null;
      if (tepki && time < tepki.until) {
        activeGroup = tepki.name;
        const elapsed = Math.max(0, time - tepki.start);
        activeEnv = Math.min(1, elapsed / 0.22) * Math.min(1, (tepki.until - time) / 0.24);
      } else {
        if (tepki && time >= tepki.until) tepki = null;
        if (idleAct && drawing.poseIdx >= 0) {
          activeGroup = idleAct;
          const p = drawing.poseProgress ?? 0.5;
          activeEnv = Math.min(1, p / 0.12) * Math.min(1, (1 - p) / 0.14);
        }
      }
    }

    if (unifiedHd) {
      const ft = reduced ? 0 : (time + timeOffset);
      uUnifiedBlink.value = reduced ? 0 : (drawing.blink ?? 0);
      if (!reduced && activeGroup === 'konus') {
        const hece = Math.max(0, Math.sin(time * 12.5) * 0.65 + Math.sin(time * 7.8 + 0.7) * 0.35);
        const durak = 0.65 + 0.35 * Math.sin(time * 2.4);
        uUnifiedTalk.value = Math.min(1, (0.28 + hece * durak * 1.15)) * activeEnv;
        head.rotation.z = (Math.sin(time * 3.1) * 0.088 + Math.sin(time * 5.6) * 0.032) * activeEnv;
        head.position.y = headRestY + py * Math.sin(time * 6.8) * 1.9 * activeEnv;
        chest.rotation.z = 0.006 * breath + Math.sin(time * 2.8) * 0.024 * activeEnv;
      } else {
        uUnifiedTalk.value = 0;
        head.rotation.z = reduced ? 0 : (Math.sin(ft * 0.75) * 0.022);
        head.position.y = headRestY;
      }
    }

    // Canlı yüz & kafa animasyonları: belirgin etrafa bakınma, kafa eğme, kaş kaldırma, saç rüzgarı ve ağız!
    if (moveHead) {
      const ft = reduced ? 0 : (time + timeOffset);
      // Belirgin kafa hareketi: doğal etrafa bakınma + hafif yana eğme + nefesle baş sallama
      const idleLook = reduced ? 0 : (drawing.look * 0.85 + Math.sin(ft * 0.82) * 0.45);
      const idleTilt = reduced ? 0 : (Math.sin(ft * 0.65 + 0.7) * 0.75 + Math.sin(ft * 1.45) * 0.25);
      const idleNod = reduced ? 0 : (drawing.nod * 1.8 + Math.sin(ft * 1.35) * 0.024);

      // Belirgin kaş ifadesi: birkaç saniyede bir kaşlar net şekilde kalkıp iner!
      const browPulse = Math.pow(Math.max(0, Math.sin(ft * 1.05)), 2.2) - 0.25 * Math.pow(Math.max(0, -Math.sin(ft * 0.62)), 2.0);
      let browVal = reduced ? 0 : (browPulse * 1.05);
      // Belirgin canlı dudak/tebessüm hareketi
      let smileVal = reduced ? 0 : (0.15 + 0.75 * Math.sin(ft * 1.15 + 0.4));
      let talkVal = 0;

      let headDraw = {
        ...drawing,
        look: idleLook,
        touch: idleTilt,
        nod: idleNod,
        brow: browVal,
        smile: smileVal,
        talk: talkVal,
        faceTime: ft,
      };
      if (activeGroup === 'telefon') {
        headDraw = {
          ...headDraw,
          nod: idleNod + 0.095 * activeEnv,
          look: -0.75 * activeEnv,
          touch: -0.55 * activeEnv,
          brow: (browVal - 0.35 + 0.45 * Math.sin(ft * 2.4)) * activeEnv,
          smile: (0.45 + 0.45 * Math.sin(ft * 2.2)) * activeEnv,
        };
      } else if (activeGroup === 'klavye') {
        headDraw = {
          ...headDraw,
          nod: idleNod + 0.085 * activeEnv + Math.sin(time * 5.2) * 0.018 * activeEnv,
          look: Math.sin(time * 2.6) * 0.55 * activeEnv,
          touch: Math.sin(time * 1.9) * 0.55 * activeEnv,
          brow: (0.45 * Math.sin(time * 3.4) - 0.15) * activeEnv,
          smile: 0.35 * activeEnv,
        };
      } else if (activeGroup === 'konus') {
        // Kendi kendine boş boş konuşma: hararetli kafa sallama + oynayan kaşlar + ritmik ağız açılıp kapanması!
        const hece = Math.max(0, Math.sin(time * 15.0) * 0.65 + Math.sin(time * 8.7 + 0.8) * 0.35);
        const durak = 0.60 + 0.40 * Math.sin(time * 2.5);
        headDraw = {
          ...headDraw,
          nod: idleNod + Math.sin(time * 6.0) * 0.065 * activeEnv,
          look: Math.sin(time * 2.5) * 1.15 * activeEnv,
          touch: Math.sin(time * 3.2) * 1.35 * activeEnv,
          brow: (0.45 + 0.75 * Math.sin(time * 4.6)) * activeEnv,
          smile: 0.45 * activeEnv,
          talk: Math.min(1, hece * durak * 1.35) * activeEnv,
        };
      } else if (activeGroup === 'tesbih') {
        headDraw = {
          ...headDraw,
          touch: Math.sin(ft * 1.5) * 0.45 * activeEnv,
          brow: (browVal + 0.35 * Math.sin(ft * 1.6)) * activeEnv,
        };
      }
      moveHead(stance, headDraw);
    }

    const usePose = !!(poseMesh && activeGroup);
    if (poseMesh) {
      poseMesh.visible = usePose;
      material.visible = !usePose;
      if (usePose) {
        poseMesh.material.color.copy(material.color);
        const tex = groups[activeGroup][activeFrame];
        if (poseMesh.material.map !== tex) {
          poseMesh.material.map = tex;
          poseMesh.material.needsUpdate = true;
        }
        // Göğüs nefesiyle BİREBİR aynı Y hareketi (1.7) ki pozlarda kafa ile boyun asla 1 piksel bile ayrılmasın!
        poseMesh.position.y = py * breath * 1.7;
        poseMesh.scale.set(1, 1, 1);
        poseMesh.rotation.z = 0;
      }
    }
    if (overlayMesh) {
      const ovTex = usePose ? overlayTextures?.[activeGroup] : null;
      overlayMesh.visible = !!ovTex;
      if (ovTex) {
        overlayMesh.material.color.copy(material.color);
        if (overlayMesh.material.map !== ovTex) {
          overlayMesh.material.map = ovTex;
          overlayMesh.material.needsUpdate = true;
        }
        overlayMesh.position.y = poseMesh.position.y;
      }
    }

    const ratio = px / py;
    for (const {side,shoulder,elbow,wrist} of limbs) {
      const scratch = side === -1;
      // Keep arms resting flush against the jacket at idle (no outward gap at the hand!)
      const shRot = side * (.004 * breath) + (scratch ? drawing.arm : .02 * drawing.touch);
      const elRot = scratch ? drawing.elbow : 0;
      shoulder.rotation.z = shRot;
      const s = Math.sin(shRot);
      shoulder.scale.set(1, 1 - (1 - ratio) * s * s, 1);
      elbow.rotation.z = elRot;
      wrist.rotation.z = scratch ? drawing.wrist : 0;
    }
  }
  pose(0,piyonYonu(0),false,true);
  return {mesh,pose,tepkiVer};
}
