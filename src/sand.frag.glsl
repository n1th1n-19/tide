// What the sand remembers. r: how deep a finger went, g: how wet it is, b: sand pushed up beside the finger, a: foam left behind.
uniform sampler2D was;
uniform vec2 size;
uniform vec4 hand;
uniform float press, dt, rain;
uniform vec3 prints[8]; // footprints of this moment: where, and how large
out vec4 next;

void main() {
  vec2 p = gl_FragCoord.xy / size.y;
  vec4 c = texelFetch(was, ivec2(gl_FragCoord.xy), 0);
  float d = p.y - edge(p.x), under = smoothstep(-.002, .005, d);
  if (d > .02) {
    // Well under water, everything is smoothed away.
    next = vec4(c.r * exp(-dt * 2.6), 1., c.b * exp(-dt * 2.6), c.a * exp(-dt / 2.2));
    return;
  }
  float away = seg(p, hand.xy, hand.zw);
  if (press > 0. && away < .05) {
  float r = away / .0085 + (noise(p * 260.) - .5) * .35;
  float cut = exp(-r * r) * press * (1. - under), ridge = .55 * exp(-pow((r - 1.75) * 2.2, 2.)) * press * (1. - under);
  c.b = max(c.b * (1. - cut), ridge * (1. - c.r));
  c.r = max(c.r, cut);
  }
  for (int i = 0; i < 8; i++) {
    float f = distance(p, prints[i].xy) / max(prints[i].z, 1e-5);
    if (prints[i].z > 0. && f < 3.) c.r = max(c.r, .8 * exp(-f * f) * (1. - under));
  }
  // Rain leaves small marks, and slowly wears everything else away.
  if (rain > .01) {
  vec2 cell = floor(p * 95.), spot = (cell + .05 + .9 * vec2(hash(cell + time), hash(cell + time + 3.))) / 95.;
  c.r = max(c.r * exp(-dt * rain / 16.), .42 * step(1. - rain * dt * .07, hash(cell + fract(time * .37) * 71.)) * exp(-pow(distance(p, spot) / .0022, 2.)) * (1. - under));
  }
  c.rb *= exp(-dt * under * 2.6);
  c.g = max(min(c.g * exp(-dt / 11.) + rain * dt * .16 * (.5 + noise(p * 9.)), max(c.g, rain * .8)), under);
  float lace = abs(d) > .012 ? 0. : smoothstep(.48, .56, noise(p * vec2(60., 90.) + noise(p * 24.) * 3.));
  c.a = max(c.a * exp(-dt / 2.2), smoothstep(.007, .0, abs(d - .002)) * (.35 + .65 * lace));
  next = c;
}
