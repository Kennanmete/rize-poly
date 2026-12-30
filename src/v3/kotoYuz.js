import * as THREE from 'three';

// Parametrik gerçek yüz düzlemi: varsayılan Koto'nun 1221x1288 ölçülerini korur,
// faceCfg ile Anıl ve sonraki gerçek karakterlerin yüz oranı ve göz kırpma koordinatlarını destekler!
const KOTO_YUZ_VARSAYILAN = {
  w: 1221,
  h: 1288,
  fw: 75,
  xOff: 0.8,
  yOff: 30.5,
  zOff: 10.5,
  dxL: 416,
  dxR: 756,
  eyeRx: 102,
  topY: 626,
  botY: 658,
  skinOff: 8,
  mouthX: 0,
  mouthY: 0,
  mouthRx: 64,
  jawStart: 1260,
  jawEnd: 1130,
  color: 0xdcc6ae,
};

export function kotoYuzu(head, texture, px, faceCfg = null) {
  const cfg = faceCfg ? { ...KOTO_YUZ_VARSAYILAN, ...faceCfg } : KOTO_YUZ_VARSAYILAN;
  const neckY = head.position.y;
  const fw = cfg.fw * px;
  const fh = fw * (cfg.h / cfg.w);
  const g = new THREE.PlaneGeometry(fw, fh, 24, 1);
  // Subtle cylindrical curve so temples wrap naturally and chin clears the neck cleanly.
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / px + cfg.xOff;
    pos.setXYZ(i, x * px, pos.getY(i) + cfg.yOff * px, (cfg.zOff - 0.004 * x * x) * px);
  }
  g.computeVertexNormals();
  const blink = { value: 0 };
  const talk = { value: 0 };
  const m = new THREE.MeshBasicMaterial({
    map: texture,
    alphaTest: 0.48,
    side: THREE.DoubleSide,
    toneMapped: false,
    color: cfg.color,
  });
  const glf = (v) => (Number.isInteger(v) ? `${v}.` : v.toFixed(1));
  // Unique program cache key per character so Three.js NEVER shares eye/mouth coords across characters!
  const cacheKey = `kotoYuz_${cfg.w}_${cfg.h}_${cfg.dxL}_${cfg.dxR}_${cfg.topY}_${cfg.botY}_${cfg.mouthY}`;
  m.customProgramCacheKey = () => cacheKey;
  m.onBeforeCompile = shader => {
    shader.uniforms.kotoBlink = blink;
    shader.uniforms.kotoTalk = talk;
    const talkBlock = cfg.mouthY > 0 ? `
      if (kotoTalk > 0.04) {
        float mdx = abs(p.x - ${glf(cfg.mouthX)}) / ${glf(cfg.mouthRx)};
        if (mdx < 1.0) {
          float openH = (4.0 + 18.0 * clamp(kotoTalk, 0., 1.)) * max(0., 1. - mdx * mdx);
          float mdy = abs(p.y - ${glf(cfg.mouthY)});
          float mMask = (1. - smoothstep(openH - 3.2, openH + 1.8, mdy)) * (1. - smoothstep(0.82, 1.0, mdx)) * step(2.0, openH);
          if (mMask > 0.005) {
            float topLip = smoothstep(${glf(cfg.mouthY)} - openH, ${glf(cfg.mouthY)} - openH * 0.15, p.y);
            float teethMask = (1. - topLip) * smoothstep(0.25, 0.75, kotoTalk) * (1. - smoothstep(0.45, 0.88, mdx));
            vec3 cavityCol = mix(vec3(0.24, 0.08, 0.07), vec3(0.11, 0.03, 0.03), topLip) * diffuse * jawAO;
            vec3 teethCol = vec3(0.82, 0.78, 0.72) * diffuse * jawAO;
            vec3 mouthCol = mix(cavityCol, teethCol, teethMask * 0.72);
            diffuseColor.rgb = mix(diffuseColor.rgb, mouthCol, mMask * 0.94);
          }
        }
      }` : '';
    shader.fragmentShader = 'uniform float kotoBlink;\nuniform float kotoTalk;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', `
      #include <map_fragment>
      vec2 p = vec2(vMapUv.x, 1. - vMapUv.y) * vec2(${glf(cfg.w)},${glf(cfg.h)});
      // Subtle jaw-bottom shadow so the chin blends naturally into the neck
      float jawAO = mix(0.84, 1.0, smoothstep(${glf(cfg.jawStart)}, ${glf(cfg.jawEnd)}, p.y));
      diffuseColor.rgb *= jawAO;
      // Natural almond-shaped eyelid blink sampling the character's OWN real upper-eyelid skin,
      // multiplied by 'diffuse' so eyelid brightness/tint matches the face under every lighting mode!
      float dxL = abs(p.x - ${glf(cfg.dxL)}) / ${glf(cfg.eyeRx)};
      float dxR = abs(p.x - ${glf(cfg.dxR)}) / ${glf(cfg.eyeRx)};
      float dx = min(dxL, dxR);
      if (kotoBlink > 0.04 && dx < 1.0) {
        float midY = ${glf(0.5 * (cfg.topY + cfg.botY))};
        float halfH = ${glf(0.5 * (cfg.botY - cfg.topY))} * max(0., 1. - dx * dx);
        float uTop = midY - halfH;
        float uBot = midY + halfH;
        float lidEnd = mix(uTop, uBot, clamp(kotoBlink, 0., 1.));
        float mTop = smoothstep(uTop - 3., uTop + 3., p.y);
        float mBot = 1. - smoothstep(lidEnd - 2.5, lidEnd + 2.5, p.y);
        float mX = 1. - smoothstep(0.84, 1.0, dx);
        float lidMask = mTop * mBot * mX * step(1.0, halfH);
        if (lidMask > 0.005) {
          float sy = clamp(uTop - ${glf(cfg.skinOff)}, 2., ${glf(cfg.h - 2)});
          float sv = 1. - sy / ${glf(cfg.h)};
          vec3 skin = (
            texture2D(map, vec2(vMapUv.x - 0.016, sv)).rgb +
            texture2D(map, vec2(vMapUv.x,         sv)).rgb +
            texture2D(map, vec2(vMapUv.x + 0.016, sv)).rgb
          ) * (0.93 / 3.0) * diffuse * jawAO;
          float lash = exp(-pow((p.y - (lidEnd - 2.2)) / 3.2, 2.0)) * mX * step(2.0, halfH);
          vec3 lidCol = skin * (1.0 - 0.44 * lash);
          diffuseColor.rgb = mix(diffuseColor.rgb, lidCol, lidMask);
        }
      }${talkBlock}`);
  };
  const face = new THREE.Mesh(g, m);
  face.name = 'KotoFace';
  face.userData.blinkUniform = blink;
  face.userData.talkUniform = talk;
  face.castShadow = true;
  head.add(face);

  // Undo the body's yaw before applying camera pitch so the eye line stays level.
  const turn = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 1, 0);
  return function update(stance, drawing) {
    const { nod, look, touch } = drawing;
    head.rotation.set(-0.615 + stance.pitch + nod, (stance.upper ? 0.14 : 0.09) + 0.06 * look, 0.016 * touch, 'XYZ');
    head.quaternion.premultiply(turn.setFromAxisAngle(axis, -stance.yaw));
    head.position.y = neckY;
    blink.value = drawing.blink;
    talk.value = drawing.talk ?? 0;
  };
}
