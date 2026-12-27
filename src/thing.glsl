// Puts one find on the beach, with its shadow. The first part places it, the second paints it.
uniform vec4 place; // middle and half its size, in screen heights, and how far it is lifted
uniform float wide;
out vec2 at;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec2 p = place.xy + at * place.z * 1.35;
  gl_Position = vec4(p / vec2(wide, 1.) * 2. - 1., 0, 1);
}
//---
uniform sampler2D look;
uniform vec4 place;
uniform float under, seen, rock;
in vec2 at;
out vec4 colour;
vec4 pick(vec2 q, float blur) {
  vec2 u = q * .5 + .5;
  return any(lessThan(u, vec2(0))) || any(greaterThan(u, vec2(1))) ? vec4(0) : textureLod(look, u, blur);
}
void main() {
  mat2 turned = mat2(cos(rock), sin(rock), -sin(rock), cos(rock));
  vec2 q = turned * at * 1.35;
  // How many dots of the picture fall on one dot of the page decides which size of it to use.
  float small = max(0., log2(float(textureSize(look, 0).x) * .5 * length(dFdx(q))) - .35);
  vec4 c = pick(q * (1. - place.w * .10), small);
  float shade = pick(q + turned * vec2(.10, .12) * (1. + place.w * 1.6), 3. + place.w).a * mix(.62, .4, place.w) * (1. - under);
  // Under water it is dim and blue.
  c.rgb = mix(c.rgb, c.a * (c.rgb * vec3(.28, .55, .62) + vec3(.0, .06, .08)), under);
  c *= 1. - .45 * under;
  colour = vec4(c.rgb, c.a + shade * (1. - c.a)) * seen;
}
