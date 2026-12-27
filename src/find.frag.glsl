// One thing the sea brings, seen from above and lit by the moon. Each is a height over a flat place.
precision highp float;
uniform float kind, seed, turn;
uniform float pose; // how far along a step or a wingbeat is, in turns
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
// A round rod from a to b, thicker at one end.
float rod(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 d = b - a;
  float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.), r = mix(ra, rb, t), e = r * r - dot(p - a - d * t, p - a - d * t);
  return e > 0. ? sqrt(e) : -1.;
}
// `on`.y says which part it is: 1 for the shell, 2 for the claws, 3 for the legs, 4 for the eyes.
float crab(vec2 p, out vec2 on) {
  float h = -1., side = p.x < 0. ? -1. : 1.;
  vec2 q = vec2(abs(p.x), p.y);
  on = vec2(0, 3);
  for (float i = 0.; i < 4.; i++) {
    float step_ = .07 * sin((pose + i * .5 + (side > 0. ? .25 : 0.)) * 6.2831853), a = .42 - i * .40 + step_;
    vec2 hip = vec2(.40, .10 - i * .13), knee = hip + .40 * vec2(cos(a), sin(a) + .12), foot = knee + .38 * vec2(cos(a - .75), sin(a - .75));
    h = max(h, max(rod(q, hip, knee, .075, .055) * .8, rod(q, knee, foot, .055, .012) * .7));
  }
  float big = side > 0. ? 1.18 : 1.;
  vec2 elbow = vec2(.66, .46), wrist = vec2(.50, .74);
  float arm = max(rod(q, vec2(.38, .22), elbow, .08, .10), rod(q, elbow, wrist, .10, .11));
  float palm = ellipse(q, vec2(.44, .84), vec2(.15, .20) * big, .5), tips = max(rod(q, vec2(.38, .92), vec2(.20, 1.13), .075 * big, .014), rod(q, vec2(.28, .82), vec2(.12, 1.02), .055 * big, .014));
  float claw = max(arm, max(palm > 0. ? sqrt(palm) * .17 : -1., tips));
  if (claw > h) { h = claw; on = vec2(length(q - vec2(.16, 1.07)), 2); }
  // the shell: wide in front, with teeth along its sides
  vec2 c = p - vec2(0, .04);
  float a = atan(c.y, c.x), r = .56 * (1. - .20 * sin(a) * sin(a)) * (1. + .10 * sin(a)) + .022 * abs(sin(a * 9.)) * smoothstep(-.3, .3, c.y), t = length(c * vec2(1., 1.16)) / r;
  if (t < 1.) { float z = .30 * pow(1. - pow(t, 3.), .5) + .10; if (z > h) { h = z - .02 * smoothstep(.06, .0, abs(length(vec2(abs(c.x) - .17, c.y + .08)) - .16)); on = vec2(t, 1); } }
  float eye = .058 * .058 - dot(q - vec2(.13, .47), q - vec2(.13, .47));
  if (eye > 0.) { h = .36 + sqrt(eye); on = vec2(0, 4); }
  return h;
}
// Seen from above: a round float, four struts that meet over a bell. on.y: 1 float, 2 struts, 3 bell.
float buoy(vec2 p, out vec2 on) {
  float r = length(p), h = r < .96 ? .30 * sqrt(max(0., 1. - pow(max(0., abs(r - .66) / .30), 2.))) + .05 : -1.;
  on = vec2(r, 1);
  if (r < .40) { h = .06; on.y = 1.5; }
  if (r < .31) { h = .12 + .34 * sqrt(max(0., 1. - pow(r / .31, 2.2))) + (r < .07 ? .06 : 0.); on = vec2(r, 3); }
  vec2 q = abs(mat2(.7071, .7071, -.7071, .7071) * p);
  float strut = max(rod(q, vec2(.10, 0), vec2(.72, 0), .035, .045), rod(q, vec2(0, .10), vec2(0, .72), .035, .045));
  if (strut > 0.) { h = .52 - .30 * r + strut; on = vec2(r, 2); }
  float ring = abs(r - .74);
  if (ring < .025) { h = max(h, .40 + sqrt(.025 * .025 - ring * ring)); on = vec2(r, 2); }
  return h;
}
float starfish(vec2 p, out vec2 on) {
  float a = atan(p.x, p.y) / 6.2831853 * 5., i = floor(a + .5), r = length(p), bend = .16 * sin(i * 2.4 + seed) * r;
  float f = (a - i + bend * .5) * 1.2566371, along = r * cos(f), across = abs(r * sin(f)), reach = .98 + .10 * sin(i * 3.7 + seed * 2.);
  float w = mix(.36, .085, smoothstep(0., .95, along / reach)) * sqrt(max(0., 1. - pow(max(0., along / reach), 9.)));
  on = vec2(along, across / max(w, .001));
  if (across > w || along < 0.) return -1.;
  float z = sqrt(max(0., 1. - on.y * on.y)) * w * .62 + .02, bump = noise(p * 26. + seed);
  return z + .016 * smoothstep(.55, .8, bump) + .012 * smoothstep(.3, .0, on.y) * (.5 + .5 * sin(along * 60.));
}
// A bottle on its side. on.y: 1 glass, 2 cork.
float bottle(vec2 p, out vec2 on) {
  float y = p.y + .06, w = .30 * pow(clamp((y + 1.06) / .12, 0., 1.), .28) * mix(1., .36, smoothstep(.22, .62, y));
  if (y > .88) w = .135 * smoothstep(1.04, .99, y) + .001;
  on = vec2(p.x / max(w, .001), 1);
  float h = y > -1.06 && y < 1.03 && abs(p.x) < w ? sqrt(w * w - p.x * p.x) : -1.;
  if (y >= 1. && y < 1.13 && abs(p.x) < .085) { h = sqrt(.085 * .085 - p.x * p.x); on = vec2(p.x / .085, 2); }
  return h;
}
float sanddollar(vec2 p, out vec2 on) {
  float r = length(p), a = atan(p.x, p.y), edge_ = .90 + .012 * sin(a * 5.) + .012 * noise(vec2(a * 4., seed));
  // five petals, each drawn as two rows of small slits
  float s = 1.2566371, f = mod(a + s * .5, s) - s * .5, along = r * cos(f), across = abs(r * sin(f)), w = .115 * sin(clamp((along - .08) / .54, 0., 1.) * 3.14159);
  float petal = smoothstep(.028, .010, abs(across - w)) * step(.10, along) * step(along, .61);
  on = vec2(petal * (.55 + .45 * step(0., sin(along * 95.))), r);
  if (r > edge_) return -1.;
  float slot = min(length(vec2(across, max(0., abs(along - .74) - .055))), 9.);
  if (slot < .024) { on.x = 2.; return .02; }
  return .20 * pow(1. - pow(r / edge_, 4.), .5) + .05 * exp(-r * r * 9.) - .018 * petal + .03;
}
float ammonite(vec2 p, out vec2 on) {
  p.x += .06;
  float r = length(p), a = atan(p.y, p.x) / 6.2831853, turns = log(max(r, .004) / .98) / log(2.15) - a, f = fract(turns), whorl = floor(turns);
  on = vec2(whorl + a, f);
  if (whorl >= 0. || r > 1.05) return -1.;
  float across = f * 2. - 1., tube = sqrt(max(0., 1. - across * across * .94)), ribs = .5 + .5 * cos((whorl + a) * 6.2831853 * 26. + across * across * 2.2);
  return r * (.30 * tube + .055 * ribs * tube) + .03;
}
float oyster(vec2 p, out vec2 on) {
  float a = atan(p.y, p.x), rough = noise(vec2(a * 5. + 9., seed)) * .10 + noise(vec2(a * 14., seed)) * .05, r = .78 + .10 * sin(a + 1.2) + rough, t = length(p * vec2(1.05, 1.)) / r;
  on = vec2(t, 1);
  if (t > 1.) return -1.;
  float h = t > .84 ? .22 - 1.1 * (t - .84) + .02 * sin(t * 160.) : .05 + .20 * pow(t / .84, 4.);
  vec2 q = p - vec2(.14, -.10);
  float pearl = .19 * .19 - dot(q, q);
  if (pearl > 0.) { h = .16 + sqrt(pearl); on = vec2(length(q) / .19, 2); }
  return h;
}
// An oystercatcher from above, its bill pointing up. on.y: 1 black, 2 white, 3 bill, 4 legs, 5 eye.
float bird(vec2 p, out vec2 on) {
  float h = -1.;
  vec2 q = vec2(abs(p.x), p.y);
  on = vec2(0, 4);
  bool flies = kind > 20.5;
  if (!flies) for (float i = -1.; i < 2.; i += 2.) h = max(h, rod(p, vec2(i * .10, -.12), vec2(i * .15, -.10 + .30 * sin((pose + i * .25) * 6.2831853)), .024, .030) * .5);
  float bill = rod(p, vec2(0, .58), vec2(0, 1.02), .044, .018);
  if (bill > h) { h = bill; on = vec2(0, 3); }
  float fan = length(p - vec2(0, -.42)), tail = q.x < .10 + (-.45 - p.y) * .22 && p.y < -.45 && fan < .56 ? .12 - q.x * .2 : -1.;
  if (tail > h) { h = tail; on = vec2(.4 + .4 * sin(q.x * 90.), fan > .44 ? 1 : 2); }
  if (flies) {
    float beat = cos(pose * 6.2831853), span = mix(.86, 1.27, .5 + .5 * beat), back = .22 * smoothstep(.30, 1.1, q.x / span) + .10 * (1. - beat);
    float lead = .28 - back * q.x * 1.3 + .10 * sin(min(1., q.x / span * 2.) * 3.14159), chord = .44 * sqrt(max(0., 1. - pow(q.x / span, 1.7))) + .035 * sin(q.x * 44.) * smoothstep(.4, 1., q.x / span);
    if (q.x < span && p.y < lead && p.y > lead - chord) { h = .10 + .05 * (1. - q.x / span); on = vec2(q.x, abs(p.y - lead + chord * .66) < .055 && q.x < span * .86 ? 2 : 1); }
  }
  float body = ellipse(p, vec2(0, -.12), vec2(.30 - .10 * smoothstep(-.1, -.7, p.y), .52), 0.);
  if (body > 0.) {
    float z = .30 * sqrt(body);
    if (z > h) {
      h = z;
      // the folded wings lie over a white side
      float wing = ellipse(q, vec2(.115, -.24), vec2(.150, .52), -.17);
      on = vec2(noise(vec2(q.x * 26. + p.y * 5., p.y * 13.)), !flies && wing < 0. && p.y < .12 ? 2 : 1);
      // a white bar along each wing
      if (!flies && wing > 0.) { h += .05; if (wing < .34 && q.x > .14 && p.y < .0 && p.y > -.46) on.y = 2.; }
    }
  }
  float head = ellipse(p, vec2(0, .48), vec2(.155, .20), 0.);
  if (head > 0.) { float z = .10 + .17 * sqrt(head); if (z > h) { h = z; on = vec2(0, 1); } }
  float eye = .032 * .032 - dot(q - vec2(.115, .53), q - vec2(.115, .53));
  if (eye > 0.) { h = .20 + sqrt(eye); on = vec2(0, 5); }
  return h;
}
float height(vec2 p, out vec2 on) {
  if (kind > 19.5) return bird(p, on);
  if (kind > 11.5) return bottle(p, on);
  if (kind > 10.5) return oyster(p, on);
  if (kind > 9.5) return ammonite(p, on);
  if (kind > 8.5) return sanddollar(p, on);
  if (kind > 7.5) return bottle(p, on);
  if (kind > 6.5) return starfish(p, on);
  if (kind > 5.5) return buoy(p, on);
  if (kind > 4.5) return crab(p, on);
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
  } else if (kind < 4.5) {
    vec3 base = pick < .4 ? vec3(.24, .27, .32) : pick < .75 ? vec3(.40, .27, .22) : vec3(.46, .47, .44);
    c = base * (.75 + .5 * fbm(p * 5. + seed)) + (hash(floor(p * 46.) + seed) - .5) * .10;
    float vein = abs(dot(p, vec2(cos(seed), sin(seed))) - .12 + .12 * (noise(p * 3. + seed) - .5));
    c = mix(c, vec3(.86, .85, .80), smoothstep(.055, .035, vein) + .7 * smoothstep(.02, .012, abs(vein - .12)));
    shine = .22;
  } else if (kind < 5.5) {
    vec3 base = pick < .4 ? vec3(.70, .20, .09) : pick < .75 ? vec3(.28, .36, .30) : vec3(.62, .40, .20), dark = base * .45;
    float spots = noise(p * 21. + seed), blotch = fbm(p * 5. + seed);
    c = mix(base, dark, smoothstep(.42, .62, blotch) * .7) + .16 * smoothstep(.74, .86, spots);
    if (on.y > 2.5) c = mix(c, vec3(.80, .60, .42), .25);
    if (on.y > 1.5 && on.y < 2.5) c = mix(vec3(.10, .07, .07), mix(c, base * 1.25, .6), smoothstep(.12, .24, on.x));
    if (on.y > 3.5) { c = vec3(.02); shine = .9; }
    n = normalize(n + vec3(noise(p * 55.) - .5, noise(p * 55. + 9.) - .5, 0) * .35);
  } else if (kind < 6.5) {
    float rust = smoothstep(.52, .74, fbm(p * 4.5 + seed)), a = atan(p.y, p.x);
    vec3 paint = pick < .5 ? vec3(.74, .13, .07) : vec3(.10, .42, .24);
    c = on.y < 1.25 ? mix(paint, vec3(.86, .84, .78), step(.0, sin(a * 4.))) : on.y < 1.75 ? vec3(.10, .09, .09) : on.y < 2.5 ? vec3(.24, .25, .26) : vec3(.86, .62, .24) * (.72 + .28 * noise(vec2(a * 3., on.x * 30.)));
    if (on.y < 2.5) c = mix(c, vec3(.32, .15, .07) * (.7 + .6 * noise(p * 30.)), rust * .75);
    shine = on.y > 2.5 ? 1. : .16;
  } else if (kind < 7.5) {
    vec3 base = pick < .34 ? vec3(.86, .34, .10) : pick < .67 ? vec3(.46, .20, .44) : vec3(.74, .22, .20);
    c = mix(base, base * .55, smoothstep(.25, 1., on.y)) * (.85 + .3 * noise(p * 12. + seed));
    c = mix(c, vec3(.96, .86, .70), .75 * smoothstep(.62, .82, noise(p * 26. + seed)) + .45 * smoothstep(.16, .04, on.y) * smoothstep(.2, .8, sin(on.x * 60.)));
    shine = .06;
  } else if (kind < 8.5 || (kind > 11.5 && kind < 12.5)) {
    vec3 glass = kind > 9. ? vec3(.42, .62, .58) : pick < .4 ? vec3(.10, .38, .20) : pick < .7 ? vec3(.42, .22, .07) : vec3(.36, .58, .60);
    if (on.y > 1.5) { c = vec3(.58, .40, .24) * (.7 + .5 * noise(p * 60.)); shine = .03; }
    else {
      float rim = smoothstep(.55, 1., abs(on.x));
      vec2 away = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * -vec2(.64, .77);
      c = glass * (.42 + .9 * rim + .8 * smoothstep(.0, .3, dot(p - vec2(0, p.y), away))) + .05 * (noise(p * 24.) - .5);
      alpha = .74 + .2 * rim;
      // a letter, rolled up inside
      if (kind > 9. && abs(p.x) < .17 && p.y > -.80 && p.y < .28) {
        float roll = abs(p.x) / .17;
        c = mix(c, vec3(.93, .84, .64) * (1. - .45 * roll * roll) * (abs(p.y + .26) < .035 ? vec3(.75, .18, .14) : vec3(1)), .86);
        alpha = .97;
      }
      c += vec3(.8, .95, 1.) * smoothstep(.09, .03, abs(on.x - .0 - .45 * sign(dot(vec2(1, 0), -away)))) * smoothstep(-.95, -.8, p.y) * smoothstep(.55, .3, p.y) * .4;
      shine = 1.1;
    }
  } else if (kind < 9.5) {
    vec3 base = pick < .5 ? vec3(.86, .80, .70) : vec3(.70, .62, .68);
    c = base * (.84 + .28 * fbm(p * 6. + seed)) * (1. - .52 * min(1., on.x));
    if (on.x > 1.5) c = vec3(.10, .09, .09);
    n = normalize(n + vec3(noise(p * 90.) - .5, noise(p * 90. + 5.) - .5, 0) * .28);
    shine = .04;
  } else if (kind < 10.5) {
    float ribs = .5 + .5 * cos(on.x * 6.2831853 * 26. + (on.y * 2. - 1.) * (on.y * 2. - 1.) * 2.2);
    vec3 stone = pick < .5 ? vec3(.50, .34, .20) : vec3(.36, .36, .38);
    // fossils like these sometimes keep the colours of the living shell
    vec3 fire = .5 + .5 * cos(6.2831853 * (fbm(p * 3. + seed) * 1.6 + on.y * .5 + vec3(.0, .33, .60)));
    c = mix(stone * (.6 + .6 * ribs), fire * vec3(.95, .75, .65), .34 * smoothstep(.35, .65, noise(p * 6. + seed)));
    c *= .5 + .5 * smoothstep(0., .22, on.y) * smoothstep(1., .82, on.y);
    shine = .3;
  } else if (kind < 11.5) {
    vec3 sheen = .5 + .5 * cos(6.2831853 * (n.x * .5 + n.y * .35 + fbm(p * 2.4 + seed) * 1.1 + vec3(.0, .30, .62)));
    if (on.y > 1.5) { c = vec3(.92, .89, .88) + (sheen - .5) * .16; shine = 1.; }
    else if (on.x < .84) { c = mix(vec3(.80, .80, .84), sheen, .34) * (.62 + .38 * on.x); shine = .35; }
    else { c = vec3(.36, .33, .31) * (.55 + .8 * noise(vec2(on.x * 60., atan(p.y, p.x) * 9.))); shine = .04; }
  } else {
    c = on.y < 1.5 ? vec3(.075, .072, .080) + .09 * on.x : on.y < 2.5 ? vec3(.90, .90, .88) : on.y < 3.5 ? vec3(.92, .28, .05) : on.y < 4.5 ? vec3(.80, .48, .42) : vec3(.80, .10, .04);
    shine = on.y < 1.5 ? .10 : .05;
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
