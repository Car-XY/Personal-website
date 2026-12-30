// The final image pass. Normally it just tone-maps the frame. When `amount` rises, a wave spreads from
// the car and everything behind it is redrawn as a spinning LiDAR would measure it: evenly spaced beams,
// one dot where each beam lands, coloured by height, with bright returns from reflective things.
import * as THREE from 'three';

const FRAG = `
varying vec2 vUv;
uniform sampler2D tColor; uniform highp sampler2D tDepth;
uniform mat4 uInverse; uniform vec3 uSensor, uCar, uEye; uniform float uAmount, uDot, uYaw;
vec3 ramp(float t){
  vec3 a=vec3(.05,.17,.55), b=vec3(.0,.62,.78), c=vec3(.35,.9,.42), d=vec3(1.,.82,.2), e=vec3(1.,.36,.12);
  return t<.25?mix(a,b,t*4.):t<.5?mix(b,c,t*4.-1.):t<.75?mix(c,d,t*4.-2.):mix(d,e,clamp(t*4.-3.,0.,1.));
}
void main(){
  vec4 texel=texture2D(tColor,vUv);
  gl_FragColor=vec4(texel.rgb,1.);
  #include <tonemapping_fragment>
  if(uAmount>0.001){
    vec3 natural=gl_FragColor.rgb;
    float depth=texture2D(tDepth,vUv).r;
    vec4 h=uInverse*vec4(vUv*2.-1.,depth*2.-1.,1.); vec3 world=h.xyz/h.w;
    bool sky=depth>=.99999;
    vec3 ray=world-uSensor; float range=sky?420.:length(ray);
    float front=uAmount*uAmount*440., edge=min(range,420.)-front;
    vec3 back=vec3(.0035,.0055,.009), scan=back;
    if(!sky&&range<260.){
      vec2 beam=vec2(atan(ray.x,-ray.z)/6.2831853*900.,asin(clamp(ray.y/max(range,.01),-1.,1.))/.0125);
      vec2 w=max(fwidth(beam),vec2(1e-4)); w=min(w,vec2(3.));
      vec2 q=(fract(beam)-.5)/w; float dotMask=1.-smoothstep(uDot*.55,uDot,length(q));
      float cover=clamp(3.14*uDot*uDot*w.x*w.y,0.,1.);              // when beams are packed tighter than pixels
      dotMask=mix(dotMask,cover*.1,smoothstep(.3,.75,max(w.x,w.y)));
      float bright=dot(texel.rgb,vec3(.3,.6,.1));
      vec3 c=ramp(clamp(.12+(world.y-uCar.y)/8.+.1*sin(range*.35),0.,1.))*(.35+1.5*sqrt(clamp(bright,0.,1.)));
      scan=mix(back,c,dotMask*(1.-smoothstep(120.,260.,range)*.75));
    }
    vec3 local=world-uCar;
    bool ego=!sky&&abs(local.x)<1.25&&abs(local.z)<2.6&&local.y>.06&&local.y<1.6;
    if(ego) scan=natural*.55;
    if(texel.a>.8&&texel.a<.96) scan=back;                           // a flat lake reflects the beams away
    if(texel.a<.75) scan=natural;                                    // sign faces are retroreflective: they stay readable
    gl_FragColor.rgb=mix(scan,natural,sky?1.-smoothstep(.3,.8,uAmount):smoothstep(-.5,1.5,edge)); // the sky has no distance, so it fades
    float ring=exp(-pow(edge/(1.2+front*.03),2.))*smoothstep(0.,.03,uAmount)*(1.-smoothstep(.85,1.,uAmount));
    if(!sky) gl_FragColor.rgb+=vec3(.35,.9,1.)*ring*.8;
  }
  #include <colorspace_fragment>
}`;

export function createImagePass(renderer) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FRAG, depthTest: false, depthWrite: false,
    uniforms: { tColor: { value: target.texture }, tDepth: { value: target.depthTexture }, uInverse: { value: new THREE.Matrix4() }, uSensor: { value: new THREE.Vector3() }, uCar: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() }, uAmount: { value: 0 }, uDot: { value: 1.25 }, uYaw: { value: 0 } },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), scene = new THREE.Scene(), flat = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
  const overlay = new THREE.Scene();
  // The boxes are drawn over the finished picture, so they check the picture's depth to stay behind the car.
  const hidden = { tDepth: { value: target.depthTexture }, uRes: { value: new THREE.Vector2() }, uClip: { value: new THREE.Vector2() } };
  const behind = m => { m.onBeforeCompile = shader => { Object.assign(shader.uniforms, hidden); shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform highp sampler2D tDepth; uniform vec2 uRes, uClip;\nfloat metres(float d){ return uClip.x*uClip.y/(uClip.y-d*(uClip.y-uClip.x)); }\nvoid main() {\n if( metres(gl_FragCoord.z) > metres(texture2D(tDepth,gl_FragCoord.xy/uRes).r)+1.4 ) discard;'); }; m.customProgramCacheKey = () => `${m.type}|behind`; return m; };
  return {
    overlay, behind,
    setSize(width, height, ratio) { hidden.uRes.value.set(Math.floor(width * ratio), Math.floor(height * ratio)); target.setSize(Math.round(width * ratio), Math.round(height * ratio)); material.uniforms.uDot.value = .95 * ratio; },
    render(world, camera, { car, amount }) {
      renderer.setRenderTarget(target); renderer.render(world, camera); renderer.setRenderTarget(null);
      hidden.uClip.value.set(camera.near, camera.far);
      const u = material.uniforms; u.uAmount.value = amount; u.uCar.value.copy(car); u.uSensor.value.set(car.x, car.y + 1.75, car.z);
      u.uInverse.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      renderer.render(scene, flat);
      if (amount > .05) { renderer.autoClear = false; renderer.render(overlay, camera); renderer.autoClear = true; }
    },
    dispose() { target.dispose(); target.depthTexture.dispose(); material.dispose(); quad.geometry.dispose(); },
  };
}

// The labels: a box around every candidate, coloured by what it is.
export function createDetections({ overlay, behind }, items) {
  const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const COLORS = { blue: '#4d8dff', yellow: '#ffd53d', no: '#ff6a5a' };
  const label = (text, color) => {
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 64; const ctx = canvas.getContext('2d');
    ctx.font = '800 40px "Overpass Variable", Arial, sans-serif'; const wide = ctx.measureText(text).width + 24; ctx.fillStyle = 'rgba(6,9,14,.86)'; ctx.fillRect(128 - wide / 2, 6, wide, 52);
    ctx.font = '800 40px "Overpass Variable", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(text, 128, 35);
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const maps = { cone: label('cone', '#ffffff'), no: label('not a cone', '#ffb0a4') };
  const boxes = items.map(item => {
    const cone = item.side !== 'no', size = cone ? [.85, .85, .85] : [.95, 1.2, .95];
    const box = new THREE.LineSegments(edges, behind(new THREE.LineBasicMaterial({ color: COLORS[item.side], transparent: true, toneMapped: false }))); box.scale.set(...size);
    const tag = new THREE.Sprite(behind(new THREE.SpriteMaterial({ map: cone ? maps.cone : maps.no, transparent: true, depthTest: false, toneMapped: false }))); tag.scale.set(1.9, .475, 1);
    overlay.add(box, tag);
    return { item, box, tag, height: size[1] };
  });
  return {
    update({ carZ, amount, offset, camera }) {
      const reach = amount * amount * 440;
      for (const { item, box, tag, height } of boxes) {
        const far = item.side === 'no' ? 30 : 15, z = -item.d, ahead = carZ - z, o = offset(z, carZ), seen = Math.max(0, Math.min(1, (reach - Math.abs(ahead)) / 12)) * (1 - THREE.MathUtils.smoothstep(ahead, 34, 46)) * THREE.MathUtils.smoothstep(ahead, -7, -3);
        box.visible = seen > .01; tag.visible = seen > .01 && ahead < far && ahead > 1;
        box.position.set(item.x + o.x, o.y + height / 2, z); box.material.opacity = seen;
        tag.position.set(item.x + o.x, o.y + height + .32, z); tag.material.opacity = seen * (1 - THREE.MathUtils.smoothstep(ahead, far - 4, far));
      }
    },
  };
}
