import { EXPOSURE } from '@internal/content-web-ui/lib/tech-keys/pad/pad-light';
import { CASE, KEY, LOGO_SPAN } from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';

/*
 * Programs of the pad. Their comments stay out of the strings: those are sent to the reader as they are.
 */

/**
 * Constant MAX_LIGHTS
 *
 * @description
 * Lit keys that a picture counts: the one that is down, and the last ones that fade.
 */
export const MAX_LIGHTS: number = 8;

/** What the program of the scene draws. */
export const PART: { readonly keys: number; readonly case: number; readonly floor: number } = {
  keys: 0,
  case: 1,
  floor: 2,
};

/** Start of every program. */
const HEAD: string = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
`;

/** A number of the shape, written for the shader. */
function float(value: number): string {
  return value.toFixed(4);
}

const NOISE: string = `
float noise(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}`;

/**
 * Constant SCENE_VERTEX
 *
 * @description
 * Puts a key at its place, as deep as it is pressed. The frame and the floor are drawn without instances:
 * their place and their state are then zero.
 */
export const SCENE_VERTEX: string = `${HEAD}
layout(location = 0) in vec3 aPoint;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aPlace;
layout(location = 3) in vec3 aFrom;
layout(location = 4) in vec3 aTo;
layout(location = 5) in vec4 aLogo;
layout(location = 6) in vec2 aState;
uniform mat4 uCamera;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
flat out vec2 vPlace;
flat out vec2 vState;
flat out vec3 vFrom;
flat out vec3 vTo;
flat out vec4 vLogo;
void main() {
  vWorld = aPoint + vec3(aPlace, -aState.x * ${float(KEY.travel)});
  vNormal = aNormal;
  vLocal = aPoint;
  vPlace = aPlace;
  vState = aState;
  vFrom = aFrom;
  vTo = aTo;
  vLogo = aLogo;
  gl_Position = uCamera * vec4(vWorld, 1.0);
}`;

/** Half side of the flat top of a key. */
const FLAT: number = KEY.shoulder - KEY.bevel * 0.45;

/**
 * Light that lies on the bottom of the pad: a pool around each lit key, and the ring of a strike. The ring
 * is a wave: a crest paler than the key, and a trail in its colour.
 */
const UNDER: string = `
vec3 ring(vec2 p) {
  float behind = uRing.z - length(p - uRing.xy);
  float crest = exp(-behind * behind * 70.0);
  float trail = behind < 0.0 ? 0.0 : exp(-behind * 3.2);
  return uRing.w * (uRingHue * (crest + trail) + vec3(0.22 * crest));
}
vec3 under(vec2 p) {
  vec3 light = uRoom * 0.035;
  for (int i = 0; i < uLightCount; i++) {
    vec2 way = p - uLights[i].xy;
    float far = dot(way, way);
    vec3 hue = mix(uLightFrom[i], uLightTo[i], clamp(0.5 + way.x * 0.7, 0.0, 1.0));
    light += hue * uLights[i].w * (2.0 * exp(-far * 1.5) + 0.10 * exp(-far * 0.42));
  }
  return light;
}`;

/**
 * The engraving: the eye goes down into the cut along eight steps, and meets a wall or the floor. The floor
 * carries the light. Around the cut, the edge catches a little of the lamp, and the light bleeds. The sizes of
 * the texture are given by hand: a branch has none of its own.
 */
const ENGRAVING: string = `
vec2 acrossPixel;
vec2 downPixel;
float cut(vec2 uv) {
  return textureGrad(uLogos, vec3(uv, vLogo.x), acrossPixel, downPixel).r;
}
vec2 soft(vec2 uv) {
  return textureGrad(uHalos, vec3(uv, vLogo.x), acrossPixel, downPixel).rg;
}
float engrave(vec2 uv, vec3 eye, inout vec3 normal, out vec3 light) {
  float inside = cut(uv);
  float open = inside;
  vec2 stride = -(eye.xy / max(eye.z, 0.2)) * vLogo.w * ${float(1 / LOGO_SPAN)} / 8.0;
  for (int i = 1; i <= 8; i++) open = min(open, cut(uv + stride * float(i)));
  const float near = 0.007;
  vec2 slope = vec2(
    soft(uv + vec2(near, 0.0)).r - soft(uv - vec2(near, 0.0)).r,
    soft(uv + vec2(0.0, near)).r - soft(uv - vec2(0.0, near)).r);
  normal = normalize(normal + vec3(slope * 0.9 * (1.0 - inside), 0.0));
  vec3 hue = mix(vFrom, vTo, smoothstep(0.12, 0.88, (uv.x - uv.y) * 0.5 + 0.5)) * vState.y;
  vec3 idle = vec3(0.165, 0.168, 0.175) * vLogo.y;
  vec3 ground = mix(idle, vec3(0.03), min(vState.y, 1.0)) + hue * vLogo.z;
  vec3 wall = idle * 0.22 + hue * vLogo.z * 0.42;
  light = mix(wall, ground, open / max(inside, 0.001)) * inside;
  light += hue * pow(soft(uv).g, 1.1) * 0.42 * (1.0 - inside);
  return inside;
}`;

/**
 * Constant SCENE_FRAGMENT
 *
 * @description
 * Matte black plastic, lit from below. A wide soft lamp, far behind and very low, only draws the bevels; the
 * light under the keys climbs along their sides; the one of a lit logo falls on its neighbours.
 */
export const SCENE_FRAGMENT: string = `${HEAD}
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
flat in vec2 vPlace;
flat in vec2 vState;
flat in vec3 vFrom;
flat in vec3 vTo;
flat in vec4 vLogo;
out vec4 color;
uniform int uPart;
uniform vec3 uEye;
uniform vec4 uGrid;
uniform float uDark;
uniform vec3 uRoom;
uniform int uLightCount;
uniform vec4 uLights[${MAX_LIGHTS}];
uniform vec3 uLightFrom[${MAX_LIGHTS}];
uniform vec3 uLightTo[${MAX_LIGHTS}];
uniform vec4 uRing;
uniform vec3 uRingHue;
uniform sampler2DArray uLogos;
uniform sampler2DArray uHalos;
const float TOP = ${float(KEY.top)};
const vec3 BACK_LAMP = vec3(-0.42067, 0.88808, 0.18697);
const vec3 SIDE_LAMP = vec3(-0.94888, 0.09988, 0.29965);
${NOISE}
${UNDER}
${ENGRAVING}
void main() {
  bool key = uPart == ${PART.keys};
  float end = 1.0 - smoothstep(uDark - 0.7, uDark + 0.4, vWorld.y);
  if (uPart == ${PART.floor}) {
    vec3 ground = under(vWorld.xy) + ring(vWorld.xy) * 2.4;
    float lost = 1.0 - smoothstep(uDark - 2.0, uDark, vWorld.y);
    color = vec4(ground * 1.05 * lost, 1.0) * end;
    return;
  }
  vec3 eye = normalize(uEye - vWorld);
  vec3 normal = normalize(vNormal);
  float shade = 1.0;
  float inside = 0.0;
  vec3 light = vec3(0.0);
  float rim = smoothstep(0.0, 0.5, normal.z);
  vec2 logo = 0.5 + vLocal.xy * ${float(1 / LOGO_SPAN)};
  acrossPixel = dFdx(logo);
  downPixel = dFdy(logo);
  if (key) {
    vec2 flatSide = vLocal.xy / ${float(FLAT)};
    float side = max(abs(flatSide.x), abs(flatSide.y));
    if (vLogo.x >= 0.0 && side <= 1.02 && normal.z > 0.93) {
      vec3 hollow = normalize(vec3(-vLocal.xy * 0.2, 1.0));
      normal = normalize(mix(normal, hollow, 1.0 - smoothstep(0.9, 1.0, side)));
      inside = engrave(logo, eye, normal, light);
    }
    float edge = max(abs(vLocal.x), abs(vLocal.y)) / ${float(KEY.foot)};
    shade -= vState.x * 0.55 * smoothstep(0.45, 1.0, edge);
  }
  vec2 lamp = vWorld.xy - vec2(0.9, 2.1);
  shade *= 0.42 + 0.58 * exp(-dot(lamp, lamp) * 0.13);
  float grain = noise(floor(vLocal.xy * 260.0) + floor(vLocal.z * 260.0) * 7.1);
  vec3 plastic = vec3(0.0082, 0.0083, 0.0087) * (0.9 + 0.2 * grain);
  float up = 0.5 + 0.5 * normal.z;
  float wall = 1.0 - smoothstep(0.2, 0.9, normal.z);
  float open = key ? mix(1.0, smoothstep(0.05, TOP, vWorld.z), wall) : 1.0;
  float back = max(dot(normal, BACK_LAMP), 0.0);
  float left = max(dot(normal, SIDE_LAMP), 0.0);
  vec3 c = plastic * shade * open * vec3(0.95, 1.0, 1.08) * (0.42 * up * up + 1.1 * back + 0.5 * left);
  float gloss = key ? mix(1.0, 0.5, smoothstep(0.985, 0.998, normal.z)) : 0.4;
  float backGlint = pow(max(dot(normal, normalize(BACK_LAMP + eye)), 0.0), 44.0);
  float sideGlint = pow(max(dot(normal, normalize(SIDE_LAMP + eye)), 0.0), 30.0);
  c += gloss * shade * open * vec3(0.95, 1.0, 1.1) * (0.24 * backGlint + 0.10 * sideGlint);

  vec2 fromMiddle = abs(vWorld.xy - uGrid.xy) - uGrid.zw;
  if (!key && max(fromMiddle.x, fromMiddle.y) > ${float(CASE.gap + 0.08)}) {
    c += uRoom * (0.10 * exp(-(vWorld.z + ${float(CASE.skirt)}) * 1.6) + 0.02) * wall;
    c += uRoom * 0.10 * pow(1.0 - abs(dot(normal, eye)), 3.0);
  } else {
    vec2 foot = vWorld.xy + normalize(normal.xy + 1e-4) * 0.09;
    float height = max(vWorld.z, 0.0);
    vec3 below = under(foot);
    vec3 wave = ring(foot);
    float bevel = (1.0 - wall) * (1.0 - smoothstep(0.75, 0.995, normal.z));
    c += (below + wave * 2.4) * wall * (0.62 * exp(-height * 4.6) + 0.10 * exp(-height * 1.4));
    c += (below * 0.10 + wave * 0.7) * bevel;
  }

  for (int i = 0; i < uLightCount; i++) {
    if (key && uLights[i].xy == vPlace) continue;
    vec3 way = vec3(uLights[i].xy, TOP - uLights[i].z * ${float(KEY.travel)} + 0.30) - vWorld;
    float far = dot(way, way);
    way /= sqrt(far);
    vec3 hue = (uLightFrom[i] + uLightTo[i]) * 0.5 * uLights[i].w;
    float glint = pow(max(dot(normal, normalize(way + eye)), 0.0), 14.0);
    float clear = mix(1.0, smoothstep(0.18, 0.62, vWorld.z), wall * 0.7);
    c += hue * clear / (far * far * 1.6 + 0.35)
      * (max(dot(normal, way), 0.0) * 0.085 + 0.26 * glint * (1.0 - rim * 0.35));
  }
  c = mix(c, vec3(0.0), inside) + light;
  float lost = 1.0 - smoothstep(uDark - 2.1, uDark + 0.3, vWorld.y + vWorld.x * 0.12);
  color = vec4(c * lost * lost, 1.0) * end;
}`;

/**
 * Constant SCREEN_VERTEX
 *
 * @description
 * One triangle over the whole picture, without a mesh.
 */
export const SCREEN_VERTEX: string = `${HEAD}
out vec2 vPoint;
void main() {
  vPoint = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(vPoint * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Start of the programs that read a picture. */
const SCREEN: string = `${HEAD}
in vec2 vPoint;
out vec4 color;
uniform sampler2D uPicture;
uniform vec2 uPixel;
vec4 read(float x, float y) {
  return texture(uPicture, vPoint + uPixel * vec2(x, y));
}`;

/**
 * Constant SHRINK_FRAGMENT
 *
 * @description
 * Half of the glow (dual filter blur): a picture made twice smaller. A very bright point is held back, or it
 * would blink.
 */
export const SHRINK_FRAGMENT: string = `${SCREEN}
void main() {
  vec4 sum = read(0.0, 0.0) * 4.0 + read(1.0, 1.0) + read(-1.0, 1.0) + read(1.0, -1.0) + read(-1.0, -1.0);
  color = min(sum / 8.0, vec4(24.0));
}`;

/**
 * Constant SPREAD_FRAGMENT
 *
 * @description
 * Other half of the glow: a picture made twice larger, added to the sharper one.
 */
export const SPREAD_FRAGMENT: string = `${SCREEN}
void main() {
  vec4 near = read(1.0, 1.0) + read(-1.0, 1.0) + read(1.0, -1.0) + read(-1.0, -1.0);
  vec4 far = read(2.0, 0.0) + read(-2.0, 0.0) + read(0.0, 2.0) + read(0.0, -2.0);
  color = (near * 2.0 + far) / 12.0;
}`;

/**
 * Constant PRINT_FRAGMENT
 *
 * @description
 * Adds the glow and prints the light on the screen. The brightest part of a colour is brought under one with
 * the others in proportion, so that a strong light keeps its hue; a little of each part on its own lets it
 * whiten. The grain hides the steps of the darkest gradients.
 */
export const PRINT_FRAGMENT: string = `${SCREEN}
uniform sampler2D uGlow;
uniform float uFade;
${NOISE}
void main() {
  vec4 scene = read(0.0, 0.0);
  vec3 c = scene.rgb + texture(uGlow, vPoint).rgb * 0.055;
  float most = max(max(c.r, c.g), max(c.b, 1e-5));
  const float exposure = ${float(EXPOSURE)};
  c = mix(c / most * (1.0 - exp(-most * exposure)), 1.0 - exp(-c * exposure), 0.22);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (noise(gl_FragCoord.xy) - 0.5) * (3.2 / 255.0) * max(scene.a, 0.35);
  color = vec4(max(c, 0.0), scene.a) * smoothstep(0.0, uFade, vPoint.x);
}`;
