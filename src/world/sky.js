// The sky is painted once per time of day into a texture (real clouds are too costly to compute every
// frame), then shown on a dome and used to light the car's paint.
import * as THREE from 'three';

export const MORNING = { top: '#3f78b8', mid: '#8fb9dc', horizon: '#dbe6ea', cloud: '#ffffff', shade: '#a9b9c9', sun: '#fff1d8', dir: new THREE.Vector3(-.74, .6, .16).normalize(), fog: '#cddbe2', light: 3.1 };
export const EVENING = { top: '#4a79ad', mid: '#a9bfd0', horizon: '#f6dcb4', cloud: '#fff0da', shade: '#b39f9c', sun: '#ffd49a', dir: new THREE.Vector3(-.7, .36, .36).normalize(), fog: '#e6d6bf', light: 3.0 };

const PAINT = `
varying vec2 vUv;
uniform vec3 top, mid, horizon, cloud, shade, sun, sunDir;
// Whole-number hashing. The usual fract() trick rounds differently from one graphics card to the next, which
// broke the clouds into hard-edged shards on some of them.
float hash(vec2 p){ uvec2 q=uvec2(ivec2(p)+32768); uint h=q.x*374761393u+q.y*668265263u; h=(h^(h>>13u))*1274126177u; h^=h>>16u; return float(h&0xffffffu)/16777215.; }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
void main(){
  float az=(vUv.x-.5)*6.2831853, y=vUv.y*vUv.y;                // more texels near the horizon
  float r=sqrt(max(0.,1.-y*y)); vec3 d=vec3(sin(az)*r,y,-cos(az)*r);
  vec3 c=mix(horizon,mid,smoothstep(0.,.22,y)); c=mix(c,top,smoothstep(.16,.8,y));
  float s=max(0.,dot(d,sunDir));
  c+=sun*(pow(s,6.)*.10+pow(s,60.)*.25);
  vec2 q=d.xz/(y+.09);
  float shape=fbm(q*.42+vec2(3.1,8.7)), detail=fbm(q*1.9+21.);
  float cover=shape*.78+detail*.3;
  float a=smoothstep(.60,.745,cover)*smoothstep(.015,.10,y);
  vec2 toSun=normalize(sunDir.xz)*.22;
  float lit=clamp((cover-(fbm((q+toSun)*.42+vec2(3.1,8.7))*.78+fbm((q+toSun)*1.9+21.)*.3))*5.+.62,0.,1.);
  vec3 cc=mix(shade,cloud,lit)*mix(1.,1.12,pow(s,4.));
  c=mix(c,mix(cc,horizon,.55*(1.-smoothstep(.03,.24,y))),a*.92);
  // High thin cloud.
  c=mix(c,cloud,.16*smoothstep(.45,.8,fbm(q*vec2(.35,1.3)+40.))*smoothstep(.1,.4,y));
  gl_FragColor=vec4(c,1.);
}`;
const linear = hex => new THREE.Color(hex);

function paint(renderer, look, width, height) {
  const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  const material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: PAINT, depthTest: false,
    uniforms: { top: { value: linear(look.top) }, mid: { value: linear(look.mid) }, horizon: { value: linear(look.horizon) }, cloud: { value: linear(look.cloud) }, shade: { value: linear(look.shade) }, sun: { value: linear(look.sun) }, sunDir: { value: look.dir } },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), scene = new THREE.Scene(); quad.frustumCulled = false; scene.add(quad);
  renderer.setRenderTarget(target); renderer.render(scene, new THREE.Camera()); renderer.setRenderTarget(null);
  quad.geometry.dispose(); material.dispose();
  return target;
}

const dome = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { skyA: { value: null }, skyB: { value: null }, blend: { value: 0 }, ground: { value: linear('#62635f') }, showGround: { value: 0 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }',
  fragmentShader: `varying vec3 vDir; uniform sampler2D skyA, skyB; uniform float blend, showGround; uniform vec3 ground;
  void main(){ vec3 d=normalize(vDir); vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+.5,sqrt(max(d.y,.0001)));
    vec3 c=mix(textureLod(skyA,uv,0.).rgb,textureLod(skyB,uv,0.).rgb,blend);
    if(showGround>.5&&d.y<0.) c=mix(c,ground,smoothstep(0.,-.12,d.y));
    gl_FragColor=vec4(c,1.); }`,
});

export function createSky(renderer, { small = false } = {}) {
  const w = small ? 1024 : 2048, h = w / 2;
  const a = paint(renderer, MORNING, w, h), b = paint(renderer, EVENING, w, h);
  const material = dome(); const envDome = material.clone();
  material.uniforms.skyA.value = a.texture; material.uniforms.skyB.value = b.texture;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), material);
  mesh.renderOrder = -10; mesh.frustumCulled = false;

  // Reflections: the same sky with a dark road and field below the horizon.
  const pmrem = new THREE.PMREMGenerator(renderer), scene = new THREE.Scene();
  envDome.uniforms.skyA.value = a.texture; envDome.uniforms.skyB.value = b.texture;
  envDome.uniforms.showGround.value = 1; envDome.uniforms.blend.value = .25;
  const envMesh = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), envDome); scene.add(envMesh);
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(26, 23, 18) }));
  sunDisc.position.copy(MORNING.dir).multiplyScalar(44); scene.add(sunDisc);
  const env = pmrem.fromScene(scene, .01, .1, 100);
  [envMesh, sunDisc].forEach(m => { m.geometry.dispose(); m.material.dispose(); }); pmrem.dispose();

  return { mesh, environment: env.texture, setTime(t) { material.uniforms.blend.value = t; }, dispose() { a.dispose(); b.dispose(); env.dispose(); } };
}
