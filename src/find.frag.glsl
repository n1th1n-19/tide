// One thing the sea brings, seen from above and lit by the moon. Each is a height over a flat place.
precision highp float;
uniform float kind, seed, turn;
uniform vec2 size;
out vec4 colour;

float ellipse(vec2 p, vec2 c, vec2 r, float tilt) {
  p -= c; p = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * p / r;
  return 1. - dot(p, p);
}

// Returns the height, or below 0 outside. x and y of `on` are places along the thing, for its pattern.
float scallop(vec2 p, out vec2 on) {
  vec2 q = p - vec2(0, -.72);
  float a = atan(q.x, q.y), ribs = cos(a * 15.), far = 1.62 * (1. - .10 * a * a) * (1. + .018 * ribs), t = length(q) / far;
  on = vec2(a, t);
  float fan = step(abs(a), 1.12) * step(t, 1.);
  float dome = sqrt(max(0., 1. - pow(t, 5.))) * pow(max(0., t), .42) * (1. - .42 * pow(a / 1.12, 4.));
  float h = fan > 0. ? .5 * dome + .045 * ribs * smoothstep(.12, .5, t) * smoothstep(1.02, .9, t) : -1.;
  // two small ears beside the hinge
  vec2 e = vec2(abs(q.x), q.y);
  float ear = min(min(.44 - e.x + .12 * e.y, e.y + .02), .30 - e.y + .12 * e.x);
  if (h < 0. && ear > 0.) { h = .10 * smoothstep(0., .06, ear) + .012 * sin(e.y * 70.); on.y = .1; }
  return h;
}
float whelk(vec2 p, out vec2 on) {
  p.x += .06 * sin(p.y * 2.);
  float h = -1.;
  on = vec2(0);
  // whorls from the point down to the wide body, each lapping over the one above
  for (int i = 0; i < 7; i++) {
    float k = float(i) / 6., w = mix(.085, .56, pow(k, 1.25)), y = mix(1.02, -.08, pow(k, .82));
    float e = ellipse(p, vec2(0, y), vec2(w, w * mix(1.6, .86, k)), .17);
    if (e > 0.) { float z = w * sqrt(e) * .9 + k * .02; if (z > h) { h = z; on = vec2(p.x / w, k + (p.y - y) * .4); } }
  }
  // the long lower end
  float tail = .34 * smoothstep(-1.12, -.1, p.y) - abs(p.x - .05 + .10 * p.y);
  if (p.y < 0. && tail > 0.) { float z = sqrt(tail) * .55; if (z > h) { h = z; on = vec2((p.x) / .4, 1.1 - p.y * .3); } }
  return h;
}
float pebble(vec2 p, float rough, out vec2 on) {
  float a = atan(p.y, p.x), r = .80 + .10 * sin(a * 2. + seed) + rough * (.09 * sin(a * 3. + seed * 2.3) + .05 * sin(a * 5. + seed * 4.1));
  float t = length(p * vec2(1., 1.22)) / r;
  on = p;
  return t < 1. ? .42 * pow(1. - pow(t, 2.6), .5) : -1.;
}
// A broken piece of a bottle, its corners worn round by the sea.
float shard(vec2 p, out vec2 on) {
  float sides = fract(seed * 3.7) < .55 ? 3. : 4., sum = exp(5. * dot(p, p));
  for (float i = 0.; i < sides; i++) {
    float a = (i + .55 * (fract(seed * (2.3 + i * 1.7)) - .5)) / sides * 6.2831853, r = mix(.58, .86, fract(seed * (5.1 + i * 2.9)));
    sum += exp(5. * dot(p, vec2(cos(a), sin(a))) / r);
  }
  float t = max(0., log(sum) / 5.);
  on = vec2(t, 0);
  return t < 1. ? .26 * pow(1. - pow(t, 5.), .5) * (1. + .10 * p.x) : -1.;
}
float driftwood(vec2 p, out vec2 on) {
  float mid = .10 * sin(p.x * 2.2 + seed) - .05 * sin(p.x * 5. + seed * 2.), w = .19 * (1. - .28 * p.x) * smoothstep(1.13, .98, abs(p.x + .03 * sin(p.y * 40. + seed))) + .018 * noise(vec2(p.x * 9., seed));
  float d = abs(p.y - mid) / w, h = d < 1. ? w * sqrt(1. - d * d) : -1.;
  on = vec2(p.x, (p.y - mid) / .19);
  // a broken branch
  vec2 b = p - vec2(-.22 + .3 * fract(seed), mid + .1), along = normalize(vec2(-.42, 1.));
  float s = dot(b, along), v = .085 * (1. - s * .7), across = abs(dot(b, vec2(along.y, -along.x))) / v;
  if (s > -.05 && s < .42 + .03 * sin(b.x * 90.) && across < 1.) { float z = v * sqrt(1. - across * across); if (z > h) { h = z; on = vec2(s, dot(b, vec2(along.y, -along.x)) / .16 + 3.); } }
  return h;
}
float height(vec2 p, out vec2 on) {
  if (kind < .5) return scallop(p, on);
  if (kind < 1.5) return whelk(p, on);
  if (kind < 2.5) return shard(p, on);
  if (kind < 3.5) return driftwood(p, on);
  return pebble(p * vec2(1., 1.06), .35, on);
}

vec4 look(vec2 p) {
  vec2 on, off;
  float h = height(p, on);
  if (h < 0.) return vec4(0);
  vec2 e = vec2(.006, 0);
  #define H(q) max(0., height(q, off))
  vec3 n = normalize(vec3(H(p - e) - H(p + e), H(p - e.yx) - H(p + e.yx), .013));
  float pick = fract(seed * 7.31), shine = .25;
  vec3 c;
  float alpha = 1.;
  if (kind < .5) {
    vec3 pale = pick < .34 ? vec3(.95, .80, .70) : pick < .67 ? vec3(.93, .84, .90) : vec3(.97, .89, .70), deep = pick < .34 ? vec3(.74, .24, .15) : pick < .67 ? vec3(.48, .20, .40) : vec3(.78, .42, .13);
    float bands = noise(vec2(on.y * 13., seed)) * .65 + noise(vec2(on.y * 34., seed + 4.)) * .35;
    c = mix(pale, deep, smoothstep(.38, .62, bands + .10 * cos(on.x * 15.)) * .8 + .2 * (1. - on.y));
    c *= .82 + .18 * smoothstep(-1., .6, cos(on.x * 15.));
  } else if (kind < 1.5) {
    vec3 pale = pick < .5 ? vec3(.94, .85, .72) : vec3(.86, .86, .88), deep = pick < .5 ? vec3(.46, .22, .11) : vec3(.27, .28, .38);
    float bands = noise(vec2(on.y * 11., seed)), flames = noise(vec2(on.x * 3.5 + on.y * 7., on.y * 5. + seed));
    c = mix(pale, deep, smoothstep(.45, .7, bands * .55 + flames * .5));
    n = normalize(n + vec3(.10 * sin(on.x * 24.), .05 * sin(p.y * 95.), 0));
    // the way in
    float in_ = ellipse(p, vec2(.13, -.36), vec2(.17, .40), -.22), lip = smoothstep(-.42, 0., in_) * smoothstep(.12, 0., in_);
    c = mix(c, vec3(.95, .68, .55), lip * .8);
    c = mix(c, vec3(.16, .05, .045), smoothstep(.0, .35, in_));
    if (in_ > 0.) n = normalize(vec3(-n.xy, n.z + .3));
    shine = .45;
  } else if (kind < 2.5) {
    c = pick < .3 ? vec3(.10, .62, .48) : pick < .55 ? vec3(.12, .40, .75) : pick < .8 ? vec3(.45, .66, .22) : vec3(.72, .84, .84);
    // Light comes through and gathers at the edge away from the moon. The face is frosted and a little pitted.
    vec2 away = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * -vec2(.64, .77);
    float rim = smoothstep(.45, .98, on.x), through = smoothstep(-.35, .75, dot(p, away));
    float pits = smoothstep(.70, .80, noise(p * 17. + seed)), cloud = fbm(p * 3.5 + seed);
    c = mix(c * .62, c * 1.25 + .10, through * (.35 + .65 * rim)) + .10 * (cloud - .5) + .07 * (noise(p * 60. + seed) - .5);
    c = mix(c, c * .6 + .22, .22 + .25 * rim * (1. - through)) * (1. - .22 * pits);
    alpha = .92;
    shine = .12;
  } else if (kind < 3.5) {
    float grain = noise(vec2(on.x * 3.5 + seed, on.y * 15.)) * .6 + noise(vec2(on.x * 9., on.y * 38. + seed)) * .4;
    c = mix(vec3(.30, .245, .21), vec3(.74, .68, .60), smoothstep(.25, .72, grain));
    float knot = length((on - vec2(.45, .1)) * vec2(5.5, 1.5));
    c *= 1. - .55 * smoothstep(.75, .3, knot) * (.6 + .4 * sin(knot * 22.));
    c *= 1. - .6 * smoothstep(.70, .78, noise(vec2(on.x * 2.2 + 9., on.y * 9. + seed)));
    n = normalize(n + vec3(0, (grain - .5) * .7, 0));
    shine = .03;
  } else {
    vec3 base = pick < .4 ? vec3(.24, .27, .32) : pick < .75 ? vec3(.40, .27, .22) : vec3(.46, .47, .44);
    c = base * (.75 + .5 * fbm(p * 5. + seed)) + (hash(floor(p * 46.) + seed) - .5) * .10;
    float vein = abs(dot(p, vec2(cos(seed), sin(seed))) - .12 + .12 * (noise(p * 3. + seed) - .5));
    c = mix(c, vec3(.86, .85, .80), smoothstep(.055, .035, vein) + .7 * smoothstep(.02, .012, abs(vein - .12)));
    shine = .22;
  }
  // The page shows it turned, so turn the light the other way.
  vec2 m = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * vec2(.52, .62);
  vec3 L = normalize(vec3(m, .72)), R = reflect(-L, n);
  float lit = max(0., dot(n, L)), low = smoothstep(0., .22, h);
  vec3 seen = c * (vec3(.20, .27, .34) * (.55 + .45 * n.z) * (.55 + .45 * low) + vec3(.98, 1.02, 1.0) * lit);
  seen += vec3(.85, .95, 1.) * pow(max(0., R.z), 22.) * shine;
  return vec4(seen, 1.) * alpha;
}

void main() {
  // Four looks for each dot, for smooth edges.
  vec4 sum = vec4(0);
  for (int i = 0; i < 4; i++) {
    vec2 p = ((gl_FragCoord.xy + (vec2(i & 1, i >> 1) - .5) * .5) * 2. - size) / size.y * 1.3;
    sum += look(mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p);
  }
  sum *= .25;
  colour = vec4(pow(sum.rgb / max(sum.a, .001), vec3(.62)) * sum.a, sum.a);
}
