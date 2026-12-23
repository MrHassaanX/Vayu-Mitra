export const surfaceVertex = /* glsl */ `
  varying vec3 localPoint;
  varying vec2 geoUv;
  varying vec3 surfaceNormal;
  varying vec3 viewPoint;
  void main() {
    localPoint = normal;
    geoUv = uv;
    surfaceNormal = normalize(normalMatrix * normal);
    vec4 positionInView = modelViewMatrix * vec4(position, 1.0);
    viewPoint = positionInView.xyz;
    gl_Position = projectionMatrix * positionInView;
  }
`

export const surfaceFragment = /* glsl */ `
  uniform sampler2D earth;
  uniform sampler2D nightMap;
  uniform float time;
  uniform float field;
  varying vec3 localPoint;
  varying vec2 geoUv;
  varying vec3 surfaceNormal;
  varying vec3 viewPoint;

  float grid(vec2 uv, vec2 count) {
    vec2 cell = uv * count;
    vec2 width = max(fwidth(cell), vec2(0.001));
    vec2 line = abs(fract(cell - 0.5) - 0.5) / width;
    return 1.0 - min(1.0, min(line.x, line.y));
  }

  float hash(vec3 p) {
    p = fract(p * .1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    vec3 x = vec3(1,0,0), y = x.zxy, z = x.yzx;
    return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
               mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+1.),f.x),f.y),f.z);
  }

  // Illustrative wisps follow the spinning surface, independent of the local prediction.
  float cloudCover(vec3 p) {
    p *= vec3(6.,10.,6.);
    p.x += time*.012;
    p += 2.6*vec3(noise3(p*.54),noise3(p*.49+5.),noise3(p*.53-4.));
    float vapor=0., weight=.46;
    for(int i=0;i<6;i++){
      vapor+=weight*noise3(p);
      p=p.yzx*2.12+7.1;
      weight*=.54;
    }
    return smoothstep(.505,.755,vapor);
  }

  void main() {
    vec3 n = normalize(surfaceNormal);
    vec3 eye = normalize(-viewPoint);
    vec3 sun = normalize(vec3(.74,.47,.65));
    float light = dot(n,sun);
    float day = smoothstep(-.14,.18,light);
    vec3 tex = texture2D(earth, geoUv).rgb;
    float water = smoothstep(.04,.14,tex.b-max(tex.g,tex.r));
    vec3 sea = vec3(.036,.19,.33) + tex*vec3(.5,.7,.48);
    vec3 ground = mix(tex,sea,water);
    float clouds = cloudCover(normalize(localPoint));
    float shine = pow(max(0.,dot(n,normalize(eye+sun))),56.);
    vec3 reflected = ground + vec3(.52,.6,.64)*shine*water;
    vec3 surface = mix(reflected,vec3(.98,.995,1.),clouds*.91);
    vec3 color = surface*(.085+day*(.29+.69*sqrt(max(light,0.))));
    color += vec3(.01,.025,.055);
    float city = smoothstep(.12,.75,texture2D(nightMap,geoUv).r);
    color += vec3(1.,.76,.43)*city*(1.-smoothstep(-.18,.19,light))*(1.-.72*clouds);
    color += vec3(.65,.86,.94)*grid(geoUv,vec2(36.,18.))*field*.48;
    gl_FragColor = vec4(color,1.);
  }
`

export const trailVertex = /* glsl */ `
  uniform float time;
  uniform float offset;
  varying float glow;
  void main() {
    float angle = atan(position.y, position.x) / 6.2831853 + 0.5;
    float behind = fract(angle + time * (0.052 + offset * 0.012) + offset);
    glow = (1.0 - smoothstep(0.0, 0.13, behind));
    vec4 projected = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * projected;
    gl_PointSize = (7.0 + glow * 12.0) / -projected.z;
  }
`

export const trailFragment = /* glsl */ `
  varying float glow;
  void main() {
    float point = 1.0 - smoothstep(0.02, 0.5, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(0.93, 0.79, 0.49, glow * point * 0.84);
  }
`
