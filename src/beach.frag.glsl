// The whole page, seen from above: the sea with its light and the moon in it, the foam, and the sand.
uniform sampler2D water, sand;
uniform vec2 size;
uniform vec3 moon; // where it lies in the water, and how large
uniform float rain, wind, flash; // the weather, each from 0 to 1
uniform float full; // how much of it is lit: 0 is a new moon, .5 a full one
out vec4 colour;

float sparks(vec2 p, float n, float keep) {
  vec2 q = p * n, i = floor(q), f = fract(q) - .5;
  float a = hash(i + 7.);
  vec2 c = (vec2(hash(i + 1.), hash(i + 2.)) - .5) * .6;
  return step(keep, a) * smoothstep(.2, .02, length(f - c)) * (.5 + .5 * sin(time * (1. + a * 2.) + a * 400.));
}
float swell(vec2 p) {
  float a = noise(vec2(p.x * 2.2 + time * .12, p.y * 6. - time * .5)), b = noise(p * vec2(6., 13.) + vec2(-time * .3, -time * .55)), c = noise(p * vec2(19., 34.) + vec2(time * .6, -time * .8));
  return a * .55 + b * .28 + c * .1;
}
// The face of the moon, with its shadow for tonight.
vec3 face(vec2 q) {
  float r = length(q);
  if (r > 1.) return vec3(0);
  float z = sqrt(1. - r * r), turn = full * 6.2831853, lit = smoothstep(-.06, .14, q.x * sin(turn) - z * cos(turn));
  float seas = smoothstep(.42, .62, fbm(q * 1.7 + 4.2)) * .42 + .10 * noise(q * 9.);
  return vec3(1., .97, .88) * (1. - seas) * (lit + .055) * (.75 + .25 * z);
}

void main() {
  vec2 u = gl_FragCoord.xy / size, p = gl_FragCoord.xy / size.y, px = 1. / vec2(textureSize(water, 0)), gx = 1. / vec2(textureSize(sand, 0));
  vec4 s = texture(water, u), m = texture(sand, u);
  float line = edge(p.x) + .007 * (noise(p * vec2(16., 3.) + time * .2) - .5), d = p.y - line, sea = smoothstep(-.002, .003, d), deep = smoothstep(0., .55, d);
  float bright = .45 + .55 * (.5 - .5 * cos(full * 6.2831853));
  bright *= 1. - .55 * rain;

  // Sea and sand are worked out only where they can be seen. Between the two, both are.
  bool wetHere = d > -.004, dryHere = d < .152;
  vec3 col = vec3(0), alive = vec3(0), floor_ = vec3(0);
  float grain = hash(floor(gl_FragCoord.xy));
  if (wetHere) {
  // The water's surface
  vec2 e = vec2(.004, 0);
  float w = swell(p);
  vec2 stir = vec2(texture(water, u + vec2(px.x, 0)).r - texture(water, u - vec2(px.x, 0)).r, texture(water, u + vec2(0, px.y)).r - texture(water, u - vec2(0, px.y)).r);
  vec2 g = vec2(swell(p + e) - w, swell(p + e.yx) - w) * 2.6 * (.3 + .7 * deep) * (1. + .9 * wind) + stir * 1.9;
  vec3 n = normalize(vec3(-g * 2.2, 1.));
  col = mix(vec3(.012, .115, .14), vec3(.004, .022, .055), deep) + vec3(.02, .075, .09) * (n.y * .9 + w * .6);

  // Wind breaks the tops of the waves far out.
  float crest = wind > .01 ? noise(vec2(p.x * 5. + time * .5, p.y * 21. - time * 1.1)) : 0.;
  if (crest > .70) col += vec3(.34, .50, .54) * wind * smoothstep(.70, .88, crest) * smoothstep(.42, .62, fbm(p * vec2(30., 70.) + vec2(-time * .9, 0))) * smoothstep(.08, .3, d) * .55;

  // Moonlight lies in pieces between the moon and the shore.
  float beam = exp(-pow((p.x - moon.x) * mix(4.2, 2.6, u.y), 2.) * 2.) * smoothstep(.0, .5, d + .1) * smoothstep(-.02, .10, moon.y - p.y + .1);
  // Turned and in two sizes, so that no grid shows.
  float glints = 0.;
  if (beam > .004) {
  vec2 a = mat2(.88, .47, -.47, .88) * (p * vec2(34., 92.)), b = mat2(.80, -.60, .60, .80) * (p * vec2(38., 104.));
  vec2 bits = g * 3. + vec2(noise(a + time * vec2(.7, -1.)) * .65 + noise(a * 2.3 - time * vec2(.5, 1.4)) * .35 - .5, noise(b - time * vec2(.6, .9) + 9.) * .65 + noise(b * 2.1 + time * vec2(.8, -1.2)) * .35 - .5) * 1.15;
  glints = smoothstep(.17, .03, length(bits - vec2(0, .2)));
  }
  col += (vec3(.75, .9, 1.) * glints * .62 + vec3(.05, .12, .16) * .6) * beam * bright;
  vec2 bent = (p - moon.xy + vec2(clamp(g.x, -.25, .25) * .045 + .0045 * (noise(vec2(p.y * 46., time * .9)) - .5), clamp(g.y, -.25, .25) * .025)) / moon.z;
  float disc = smoothstep(1.02, .96, length(bent));
  col = mix(col, face(bent * .985) * mix(1.02, .42, rain) + col * .35, disc);
  col += vec3(.16, .25, .28) * exp(-max(0., length(bent) - 1.) * 1.7) * (1. - disc) * bright * .55;

  // Living light
  if (s.b > .004) {
  float mote = sparks(p + g * .02, 120., .45) + sparks(p * 1.1 + 3., 230., .4) * .7;
  float vein = 1. - abs(noise(p * vec2(15., 22.) + s.r * 3. + vec2(time * .12, -time * .1) + noise(p * 7. - time * .1) * 3.) * 2. - 1.);
  float glow = s.b * (.22 + .95 * vein * vein + .25 * w);
  alive = vec3(0, .34, .6) * glow * (.5 + .5 * w) + vec3(.1, .75, .85) * glow * glow * (.25 + .6 * w) + vec3(.5, 1., .95) * mote * smoothstep(.05, .7, glow) * 1.3;
  }
  col += alive + vec3(0, .5, .6) * sparks(p, 90., .94) * .28;
  }

  // Sand: ripples left by the wind, grains, and whatever a finger drew
  if (dryHere) {
  float dune = noise(vec2(p.x * 7. + noise(p * 4.) * 2., p.y * 64.)), fine = noise(p * 420.);
  vec2 cut = vec2(texture(sand, u + vec2(gx.x, 0)).r - texture(sand, u - vec2(gx.x, 0)).r, texture(sand, u + vec2(0, gx.y)).r - texture(sand, u - vec2(0, gx.y)).r);
  vec2 heap = vec2(texture(sand, u + vec2(gx.x, 0)).b - texture(sand, u - vec2(gx.x, 0)).b, texture(sand, u + vec2(0, gx.y)).b - texture(sand, u - vec2(0, gx.y)).b);
  float slope = dot(cut - heap * 1.2, vec2(.64, .77));
  vec3 dry = mix(vec3(.135, .122, .132), vec3(.215, .195, .195), fbm(p * 5.)) * (.76 + .34 * dune * (1. - m.r) + .22 * (grain - .5) + .20 * (fine - .5));
  dry *= (.55 + .45 * bright) * (1. - .42 * m.r) * clamp(1. + slope * 1.9, .3, 2.2);
  // dry sand blowing along the beach
  if (wind * (1. - rain) > .01) dry += vec3(.16, .15, .15) * wind * (1. - rain) * smoothstep(.55, .8, noise(vec2(p.x * 3.5 - time * 2.4, p.y * 46. + sin(p.x * 5. - time) * 1.4))) * (.5 + .5 * noise(vec2(p.x * 40. - time * 26., p.y * 160.)));
  float wet = m.g;
  floor_ = mix(dry, dry * vec3(.40, .50, .58) + vec3(.012, .040, .052) * (.4 + .8 * dune), wet);
  floor_ += vec3(0, .5, .6) * sparks(p, 110., .95) * wet * .5;
  // wet sand shines where the moon can reach it
  floor_ += vec3(.10, .15, .17) * wet * bright * exp(-pow((p.x - moon.x) * 2.4, 2.)) * (.4 + .6 * dune);
  floor_ += vec3(.42, .60, .63) * m.a * (1. - sea) * .45;
  floor_ *= mix(1., .62, smoothstep(.022, 0., -d) * (1. - sea));
  }

  // Thin water shows the sand below it.
  col = mix(floor_ + alive * .5, mix(floor_ * vec3(.62, .85, .9), col, smoothstep(-.01, .15, d)), sea);

  // Foam: a bright lace at the edge, and an older one behind it
  if (d > -.012 && d < .19) {
  float lace = fbm(p * vec2(26., 34.) + vec2(0, -time * .15));
  float web = smoothstep(.10, 0., abs(noise(p * vec2(38., 50.) + vec2(0, -time * .2) + lace * 2.) - .5)) * .8 + smoothstep(.09, 0., abs(noise(p * vec2(80., 95.) + lace * 3.) - .5)) * .5;
  float foam = smoothstep(.010, 0., abs(d - .003)) * (.55 + .6 * lace) + web * (smoothstep(0., .008, d) * smoothstep(.085, .01, d) * .6 + smoothstep(.028, 0., abs(d - .125 - .03 * noise(p * 4. + time * .1))) * smoothstep(.35, .6, lace) * .5);
  col = mix(col, vec3(.62, .84, .88) * (.55 + .45 * bright), clamp(foam, 0., 1.) * .74);
  col += vec3(0, .45, .55) * foam * .30;
  }

  // Rain seen from above: a fleck of light where each drop lands
  if (rain > .01) {
  vec2 cell = floor(p * 62.), spot = (cell + .2 + .6 * vec2(hash(cell + 5.), hash(cell + 8.))) / 62.;
  float beat = time * 7. + hash(cell) * 9., drop = step(1. - rain * .10, hash(cell + floor(beat) * .173)) * (1. - fract(beat));
  col += vec3(.42, .56, .62) * drop * smoothstep(.0022, .0006, distance(p, spot)) * .8;
  }
  // Lightning lights everything from above.
  col = col * (1. + flash * 1.5) + vec3(.10, .13, .19) * flash;

  col *= 1. - .35 * pow(length(u - .5) * 1.15, 2.5);
  colour = vec4(pow(max(col, 0.), vec3(.62)) + (grain - .5) * .012, 1);
}
