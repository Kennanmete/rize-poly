import * as THREE from 'three';

// Local XZ coordinates keep the contact shadows anchored to the board.
export function piyonGolgesi() {
  const uniforms = {
    sun: { value: new THREE.Vector2() },
    reach: { value: 0 },
    contact: { value: 1 },
    trailStrength: { value: 1 },

  };
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, toneMapped:false, uniforms,
    vertexShader:`
      varying vec2 ground;
      void main(){
        ground=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 ground;
      uniform vec2 sun;
      uniform float reach,contact,trailStrength;
      float soft(vec2 v){return exp(-dot(v,v));}
      void main(){
        vec2 q=vec2(ground.x-ground.y,ground.x+ground.y)*0.707107;
        float leftFoot=soft((q+vec2(.124,0.))/vec2(.077,.064));
        float rightFoot=soft((q-vec2(.112,0.))/vec2(.086,.064));
        float base=soft(q/vec2(.235,.12));
        float along=dot(ground,sun);
        float side=dot(ground,vec2(-sun.y,sun.x));
        float t=clamp(along/reach,0.,1.);
        float trail=soft(vec2(side/(.116+.085*t), (along-.34*reach)/(.48*reach)))
                   *smoothstep(-.12,.08,along)*(1.-smoothstep(.66,1.,t));
        float a=contact*(.36*base+.48*(leftFoot+rightFoot))+.26*trailStrength*trail;
        gl_FragColor=vec4(.012,.019,.022,min(.80,a));
      }`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.84,1.84),material);
  mesh.rotation.x=-Math.PI/2;
  mesh.renderOrder=6;
  function update(light,height) {
    const v=uniforms.sun.value.set(-light.x,-light.z);
    uniforms.reach.value=THREE.MathUtils.clamp(.51*v.length()/Math.max(1,light.y),.39,.86);
    v.normalize();
    uniforms.contact.value=Math.exp(-4*height);
    uniforms.trailStrength.value=Math.exp(-1.8*height);

  }
  mesh.userData.updateShadow=update;
  return mesh;
}
