// What the sand remembers. r: how deep a finger went, g: how wet it is, b: sand pushed up beside the finger, a: foam left behind.
uniform sampler2D was;
uniform vec2 size;
uniform vec4 hand;
uniform float press, dt;
out vec4 next;

void main() {
  vec2 p = gl_FragCoord.xy / size.y;
  vec4 c = texelFetch(was, ivec2(gl_FragCoord.xy), 0);
  float d = p.y - edge(p.x), under = smoothstep(-.002, .005, d);
  float r = seg(p, hand.xy, hand.zw) / .0085 + (noise(p * 260.) - .5) * .35;
  float cut = exp(-r * r) * press * (1. - under), ridge = .55 * exp(-pow((r - 1.75) * 2.2, 2.)) * press * (1. - under);
  c.b = max(c.b * (1. - cut), ridge * (1. - c.r));
  c.r = max(c.r, cut);
  c.rb *= exp(-dt * under * 2.6);
  c.g = max(c.g * exp(-dt / 11.), under);
  float lace = smoothstep(.48, .56, noise(p * vec2(60., 90.) + noise(p * 24.) * 3.));
  c.a = max(c.a * exp(-dt / 2.2), smoothstep(.007, .0, abs(d - .002)) * (.35 + .65 * lace));
  next = c;
}
