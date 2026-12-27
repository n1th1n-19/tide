// The moving water. r: height, g: height one step ago, b: light that living things give off when stirred.
uniform sampler2D was;
uniform vec2 size;
uniform vec4 hand, fish;
uniform float press, swim, rain;
uniform vec3 drop; // where something splashes, and how much
out vec4 next;

void main() {
  ivec2 i = ivec2(gl_FragCoord.xy), e = ivec2(1, 0), last = ivec2(size) - 1;
  #define AT(q) texelFetch(was, clamp(q, ivec2(0), last), 0)
  vec4 c = AT(i);
  float l = AT(i - e).r, r = AT(i + e).r, b = AT(i - e.yx).r, t = AT(i + e.yx).r;
  float h = (c.r * 2. - c.g + (l + r + b + t - 4. * c.r) * .24) * .988;
  vec2 p = gl_FragCoord.xy / size.y, drift = vec2(noise(p * 5. + time * .1) - .5, noise(p * 5. + 40. - time * .1) - .5) * 1.6;
  float light = texture(was, (gl_FragCoord.xy - drift - vec2(r - l, t - b) * 2.) / size).b * .9935 + abs(h - c.r) * .05;
  float k = exp(-pow(seg(p, hand.xy, hand.zw) / .014, 2.)) * press;
  float f = exp(-pow(seg(p, fish.xy, fish.zw) / .007, 2.)) * swim;
  float s = exp(-pow(distance(p, drop.xy) / .02, 2.)) * drop.z;
  h -= k * .34 + f * .1 + s * .4;
  light += k * .34 + f * .075 + s * .5;
  // Raindrops, each in its own place for one moment
  vec2 cell = floor(p * 34.), spot = (cell + .2 + .6 * vec2(hash(cell + time), hash(cell + time + 3.))) / 34.;
  float falls = step(1. - rain * .0022, hash(cell + fract(time * .37) * 71.)) * exp(-pow(distance(p, spot) / .0048, 2.));
  h -= falls * .42;
  light += falls * .22;
  float sea = smoothstep(-.012, .01, p.y - edge(p.x));
  h *= mix(.8, 1., sea);
  light *= mix(.88, 1., sea);
  next = vec4(h, c.r, min(light, 1.6), 1);
}
