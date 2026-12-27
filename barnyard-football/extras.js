/* What is not in the normal game: other ways to play. rules.js asks this file only when one of them is chosen, so a normal match never notices it.
   Every mode, its name and its one short line are here too, for the lobby and the big screen. */
(function (root) {
  'use strict';
  const { hypot, sin, cos, atan2, abs, min, max, PI, exp, sign, sqrt } = Math, TAU = PI * 2;
  const MODES = {
    classic: { name: 'Classic', line: 'Most goals wins', start: '' },
    five: { name: 'First to 5', line: 'No clock: five goals win', start: 'First to five goals wins!' },
    two: { name: 'Two Pumpkins', line: 'Two in play at once', start: 'Two pumpkins! Watch them both' },
    hot: { name: 'Hot Pumpkin', line: 'No goals: don’t let it burst on your half', start: 'It will burst! Not on your half' },
    shoot: { name: 'Shoot-out', line: 'One kicks, one defends, in turns', start: '' },
    each: { name: 'Solo', line: 'No teams: guard your door. From 3 players', start: 'Guard your door, score in the others', min: 3 },
  };
  const PITCHES = {
    meadow: { name: 'Meadow', line: 'The green field' },
    snow: { name: 'Snow', line: 'Everything slides, and the snowbanks are soft', start: 'Careful, it’s slippery!' },
    orchard: { name: 'Orchard', line: 'Trees to bounce off. Apples make you fast', start: 'Eat the apples, they make you fast!' },
  };
  const RULES = {
    off: { name: 'None', line: 'One special rule for the match' },
    surprise: { name: 'Surprise me', line: 'Another one for every match' },
    giant: { name: 'Giant pumpkin', line: 'Hard to miss, hard to stop' },
    bouncy: { name: 'Bouncy fences', line: 'Everything comes back faster' },
    wide: { name: 'Wide doors', line: 'More goals for everybody' },
    moonlight: { name: 'Moonlight', line: 'By the light of the lanterns' },
    fast: { name: 'Quick feet', line: 'Everybody runs faster' },
    tiny: { name: 'Tiny animals', line: 'Small feet, huge kicks' },
  };
  /** Surprises that can be added. They come first, so each of them really appears. */
  const NEWS = ['moles', 'hay', 'ducks'];
  const NORMAL = { mode: 'classic', pitch: 'meadow', rule: 'off', length: 180, moles: false, hay: false, ducks: false, dances: false };
  /** Does this value of a setting go with the others? value null asks whether the setting matters at all right now. */
  const fits = (id, value, m) => {
    const { mode } = m; if (id === 'length') return mode !== 'five' && mode !== 'shoot';
    if (id === 'pitch') return !(value === 'orchard' && mode === 'shoot'); // trees in the way of the only kick
    if (id === 'rule') return !({ hot: ['wide'], shoot: ['bouncy', 'tiny', 'fast'] }[mode] || []).includes(value);
    if (NEWS.includes(id)) return mode !== 'shoot' && !(id === 'hay' && mode === 'each'); // no bale through the sheds
    return true;
  };
  /** What really counts: everything that does not go together is back to normal. */
  const fit = (mods) => { const m = { ...NORMAL, ...mods }; for (const id in NORMAL) if (!fits(id, m[id], m)) m[id] = NORMAL[id]; return m; };
  /** One of the farm rules that go with the rest, another one than last time. */
  const draw = (mods, random, last) => { const list = Object.keys(RULES).filter((k) => k !== 'off' && k !== 'surprise' && k !== last && fits('rule', k, mods)); return list[Math.floor(random() * list.length)]; };
  const FIVE = 5, SHOTS = [0, 5, 6, 6, 8], EXTRA = 8, RUNUP = 7, WORTH = 2, DOOR = 33;

  /** K: the tools of rules.js. */
  const make = (K) => {
    const { say, loose, freshBall, clamp, turnTo, free, touch } = K;

    /** Set up a match with changes. It runs before the first kick-off. */
    const prepare = (s, mods) => {
      const m = fit(mods), n = s.animals.length; s.mode = m.mode; if (m.mode === 'five') s.timed = false; if (m.mode === 'hot') s.news = ['rain', 'tractor']; if (m.mode === 'each') s.news = ['rain', 'dog']; // no dog that runs off with a hot pumpkin, no tractor through the sheds
      if (m.mode === 'hot') { s.hot = true; s.geese = []; s.brittle = 0; }
      if (m.mode === 'two') { s.gh *= 0.76; s.animals.forEach((o) => { o.speed = 338 + (o.speed - 338) * 0.5; o.grip = 11 + (o.grip - 11) * 0.5; o.hop *= 1.6; }); } // twice as many chances, so smaller doors; and twice as much running, so the quick ones are not that much quicker
      if (m.mode === 'shoot') {
        const k = max(1, n / 2), size = 0.86; Object.assign(s, { size, hw: 665 * size, hh: 379 * size, corner: 135 * size, full: [665 * size, 379 * size], gh: 122, geese: [], brittle: 0, timed: false, surprises: false });
        s.animals.forEach((o) => { o.kick = o.back ? 1.087 : 1; o.r = 29 + (o.r - 29) * 0.3; o.speed = 338 + (o.speed - 338) * 0.5; }); // with a single kick, a strong one or a big goalkeeper would be everything
        s.shoot = { n: -1, step: 0.6, first: s.random() < 0.5 ? 0 : 1, rounds: SHOTS[k], marks: [[], []], sides: [0, 1].map((t) => s.animals.filter((a) => a.team === t).map((a) => a.i)), kicker: -1, keeper: -1, team: 0, left: RUNUP, kicked: false, since: 0, touched: false, sudden: false };
      }
      if (m.mode === 'each') ring(s, n);
      s.dances = m.dances; s.pitch = m.pitch; if (m.pitch === 'snow') { Object.assign(s, { drag: 0.36, rub: 9, grip: 0.5, web: 0.63, spring: 0.52 }); s.news = s.news.filter((k) => k !== 'rain'); s.animals.forEach((a) => { a.grip *= a.mass ** 0.2; if (a.web) a.speed *= 0.952; }); } // the heavy ones sink in and slip less; a duck hardly slips, but wades
      if (m.pitch === 'orchard') { s.trees = plant(s, n); s.apples = []; s.animals.forEach((a) => { a.hop *= 1.3; }); s.ripe = 3 + s.random() * 3; }
      s.rule = m.rule === 'surprise' ? draw(m, s.random) : m.rule; const all = (f) => s.animals.forEach(f), k = s.rule;
      if (k === 'giant') { s.ballR = 31; s.gh += 12; all((a) => { a.kick *= a.back ? 0.91 : 0.95; a.r = 29 + (a.r - 29) * 0.5; a.hop *= 1.4; if (a.quick) a.quick = 1.05; }); } if (k === 'bouncy') { s.spring = s.pitch === 'snow' ? 0.95 : 1.14; s.rubber = 0.9; } if (k === 'wide') { s.gh = min(s.gh * 1.42, s.hh * 0.5); all((a) => { a.hop *= 1.6; }); }
      if (k === 'moonlight') s.night = true; if (k === 'fast') all((a) => { a.speed += 74; a.grip = 12.4 + (a.grip - 11) * 0.7; a.kick *= a.back ? 1 : 1.06; a.hop *= 1.5; if (a.quick) a.quick = 1.05; }); if (k === 'tiny') all((a) => { a.r = 20.3 + (a.r - 29) * 0.4; a.kick *= 1.28; a.speed = 338 + (a.speed - 338) * 0.5; a.grip = 11 + (a.grip - 11) * 0.5; a.hop *= 1.4; }); // too small to be in the way, so being slow would hurt more
      if (s.round && (k === 'giant' || k === 'wide')) { const w = DOOR + (k === 'wide' ? 15 : 10); s.gh = s.door = w; for (const d of s.doors) d.wide = d.w = w; }
      const more = NEWS.filter((k) => m[k]); if (more.length) { s.deck = s.surprises ? shuffle(s, s.news) : []; if (!s.surprises) s.news = more; else s.news = [...s.news, ...more]; s.deck.push(...shuffle(s, more)); s.surprises = true; s.next = 8 + s.random() * 4; s.gap = [7, 7]; s.due = more.length; }
    };
    const shuffle = (s, list) => list.map((k) => [s.random(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

    /* ----- things that stand in the way: trees, moles and ducklings. All of them round, none of them moved by anybody ----- */
    const hard = (s, f) => { for (const o of s.trees) f(o, 'tree'); if (!s.now) return; if (s.moles && s.now.kind === 'moles') { for (const o of s.moles) if (o.up > 0.5) f(o, 'mole'); } if (s.ducks && s.now.kind === 'ducks') for (const o of s.ducks) if (abs(o.y) < s.hh + 30) f(o, 'duck'); };
    const solid = (s, a) => hard(s, (o) => { const dx = a.x - o.x, dy = a.y - o.y, d = hypot(dx, dy) || 1, over = a.r + o.r - d; if (over <= 0 || a.air) return; a.x += (dx / d) * over; a.y += (dy / d) * over; const v = (a.vx * dx + a.vy * dy) / d; if (v < 0) { const k = a.state === 'run' ? 1 : 1.5; a.vx -= (dx / d) * v * k; a.vy -= (dy / d) * v * k; } });
    const knock = (s, b) => hard(s, (o, what) => {
      const dx = b.x - o.x, dy = b.y - o.y, d = hypot(dx, dy) || 1, over = b.r + o.r - d; if (over <= 0) return; const nx = dx / d, ny = dy / d; b.x += nx * over; b.y += ny * over; const v = b.vx * nx + b.vy * ny;
      if (what === 'mole') { const w = atan2(ny, nx) + (s.random() - 0.5) * 1.6, h = b.holder >= 0 ? s.animals[b.holder] : null; if (h) h.deaf = 0.35; loose(b); b.vx = cos(w) * 470; b.vy = sin(w) * 470; b.vz = 400; b.shot = 0; b.passTo = -1; o.toss = 0.4; say(s, 'mole', { x: o.x, y: o.y }); return; }
      if (v >= 0) return; const k = 1 + (what === 'duck' ? 0.5 : s.spring); b.vx -= nx * v * k; b.vy -= ny * v * k; if (v < -150) { say(s, 'bounce', { x: b.x - nx * b.r, y: b.y - ny * b.r, nx: -nx, ny: -ny, v: -v, what }); b.vz = min(170, -v * 0.25); if (what === 'tree') { o.shake = 1; if (v < -430 && s.apples.length < 4) drop(s, o); } if (what === 'duck') o.hop = 0.5; }
    });
    /** Never so close to a fence, a door, a tree or the middle that something could get stuck there. */
    const clear = (s, x, y, room = 95) => (s.round ? (x / (s.hw - room)) ** 2 + (y / (s.hh - room)) ** 2 < 1 && s.doors.every((d) => hypot(d.x - x, d.y - y) > 170) : abs(x) < s.hw - room - 40 && abs(y) < s.hh - room) && hypot(x, y) > 90 && s.trees.every((o) => hypot(o.x - x, o.y - y) > room + 40);

    /* ----- orchard ----- */
    const TREE = 30, plant = (s, n) => {
      const at = (x, y, seed) => ({ x, y, r: TREE, shake: 0, seed }); if (!s.round) return (n > 2 ? [[-0.6, -0.48], [0.6, 0.48], [-0.6, 0.48], [0.6, -0.48]] : [[0.32, -0.42], [-0.32, 0.42]]).map(([x, y], i) => at(x * s.hw, y * s.hh, i)); // the same from both sides
      const w = s.doors.map((d) => atan2(d.y / s.hh, d.x / s.hw)).sort((p, q) => p - q), every = { 6: 2, 8: 2, 7: 2 }[n] || 1; return w.filter((_, i) => i % every === 0 && !(n === 7 && i === 6)).map((p, i) => { const q = p + PI / n; return at(cos(q) * s.hw * 0.52, sin(q) * s.hh * 0.52, i); });
    };
    /** An apple comes down next to a tree. Its shadow shows where, a good second before. */
    const drop = (s, o) => { for (let k = 0; k < 12; k++) { const w = s.random() * TAU, d = o.r + 45 + s.random() * 75, x = o.x + cos(w) * d, y = o.y + sin(w) * d; if (s.round ? (x / (s.hw - 45)) ** 2 + (y / (s.hh - 45)) ** 2 > 1 : abs(x) > s.hw - 45 || abs(y) > s.hh - 45) continue; s.apples.push({ x, y, z: 420, vz: 0, left: 10 }); say(s, 'apple', { x, y }); return; } };
    const orchard = (s, dt) => {
      for (const o of s.trees) o.shake = max(0, o.shake - dt * 1.6); const near = s.trees.filter((o) => !s.round && (abs(o.x) > s.hw - 95 || abs(o.y) > s.hh - 95)); for (const o of near) { s.trees.splice(s.trees.indexOf(o), 1); say(s, 'fell', { x: o.x, y: o.y }); } // the fences are coming closer
      if (s.phase === 'play' && s.trees.length && (s.ripe -= dt) <= 0) { s.ripe = 4.5 + s.random() * 4; if (s.apples.length < 3) { const o = s.trees[Math.floor(s.random() * s.trees.length)]; o.shake = 0.7; drop(s, o); } }
      for (let i = s.apples.length - 1; i >= 0; i--) {
        const o = s.apples[i]; if (o.z > 0) { o.vz -= 620 * dt; o.z = max(0, o.z + o.vz * dt); if (!o.z) say(s, 'plop', { x: o.x, y: o.y }); } else o.left -= dt; if (o.left <= 0 || (!s.round && (abs(o.x) > s.hw - 20 || abs(o.y) > s.hh - 20))) { s.apples.splice(i, 1); continue; }
        if (o.z > 40) continue; const a = s.animals.find((a) => free(a) && hypot(a.x - o.x, a.y - o.y) < a.r + 15); if (a) { s.apples.splice(i, 1); a.zip = 2.8; say(s, 'munch', { a: a.i, x: o.x, y: o.y }); }
      }
    };

    /* ----- more surprises: molehills, a bale of hay, a family of ducks ----- */
    /** Where a bale rolls: somewhere in the middle, and not through a tree. */
    const track = (s) => { let x = 0; for (let k = 0; k < 20; k++) { x = (s.random() - 0.5) * s.hw * 0.62; if (s.trees.every((o) => abs(o.x - x) > o.r + 60)) break; } return x; };
    const arrive = (s, kind) => {
      if (NEWS.includes(kind) && --s.due <= 0) s.gap = [26, 16]; // everything has been there once: no hurry any more
      if (kind === 'moles') { s.moles = []; for (let k = 0; k < 60 && s.moles.length < 4; k++) { const x = (s.random() - 0.5) * s.hw * 1.3, y = (s.random() - 0.5) * s.hh * 1.3; if (clear(s, x, y) && clear(s, -x, -y) && s.moles.every((o) => hypot(o.x - x, o.y - y) > 130 && hypot(o.x + x, o.y + y) > 130) && hypot(x, y) > 80) for (const e of [1, -1]) s.moles.push({ x: x * e, y: y * e, r: 21, up: 0, at: s.moles.length * 0.9, toss: 0 }); } }
      if (kind === 'hay') { const dir = s.random() < 0.5 ? 1 : -1; s.tractor = { hay: true, x: track(s), y: -dir * (s.hh + 170), dir, v: 330, w: 48, l: 44, again: 1, on: false }; }
      if (kind === 'ducks') { const dir = s.random() < 0.5 ? 1 : -1, x = track(s); s.ducks = Array.from({ length: 7 }, (_, i) => ({ x, y: -dir * (s.hh + 60 + i * 34), r: i ? 13 : 22, hop: 0, i, face: (dir * PI) / 2 })); Object.assign(s.now, { dir, x }); }
    };
    /** One step of them. True when it is over. */
    const happen = (s, n, dt) => {
      if (n.kind === 'moles') { const end = 17; for (const o of s.moles) { const q = (n.t - 1.9 - o.at) % 3.6, on = n.t > 1.9 + o.at && n.t < end && q < 2.3; o.up = clamp(o.up + (on ? dt : -dt) * 4, 0, 1); o.toss = max(0, o.toss - dt); } if (n.t > end + 1) { s.moles = null; return true; } }
      if (n.kind === 'ducks' && n.t > 1.6) { let gone = true; for (const o of s.ducks) { o.hop = max(0, o.hop - dt); o.y += n.dir * 92 * dt; const x = n.x + sin(o.y / 85) * 34; o.face = atan2(n.dir * 92, (x - o.x) / dt || 0); o.x = x; if (o.y * n.dir < s.hh + 70) gone = false; } if (gone) { s.ducks = null; return true; } }
      return false;
    };

    /* ----- everyone for themselves: a round paddock with a small door for everybody ----- */
    const ring = (s, n) => {
      const size = [0, 0, 0, 0.9, 0.96, 1, 1, 1, 1][n], b = 338 * size, a = b * [0, 0, 0, 1.22, 1.54, 1.5, 1.54, 1.58, 1.68][n], start = s.random() * n | 0;
      Object.assign(s, { size, hw: a, hh: b, full: [a, b], corner: 135 * size, round: true, gh: DOOR, geese: [], score: s.animals.map(() => 0), brittle: 1.2 });
      s.animals.forEach((o) => { o.team = o.i; o.r = 29 + (o.r - 29) * 0.4; o.mass **= 0.6; o.hop *= 1.6; }); // in front of a small door being big would be everything
      const at = s.animals.map((_, k) => (n % 2 ? PI / 2 : PI / n) + (k / n) * TAU);
      s.doors = s.animals.map((_, i) => { const w = at[(i + start) % n], x = a * cos(w), y = b * sin(w), l = hypot(cos(w) / a, sin(w) / b); return { i, x, y, nx: cos(w) / a / l, ny: sin(w) / b / l, wide: DOOR, w: DOOR, shut: 0, lost: 0 }; });
    };
    /** Seen from a door: u along it, v outwards. */
    const from = (d, x, y) => ({ u: (x - d.x) * -d.ny + (y - d.y) * d.nx, v: (x - d.x) * d.nx + (y - d.y) * d.ny });
    /** Keep a circle inside the round fence. HIT is filled in like in rules.js. */
    const oval = (s, o, r, bounce, HIT) => {
      const A = s.hw - r, B = s.hh - r, f = (o.x / A) ** 2 + (o.y / B) ** 2; if (f <= 1) return null; const k = 1 / sqrt(f); o.x *= k; o.y *= k;
      let nx = o.x / (A * A), ny = o.y / (B * B); const l = hypot(nx, ny) || 1; nx /= l; ny /= l; const v = o.vx * nx + o.vy * ny; if (v > 0) { o.vx -= nx * v * (1 + bounce); o.vy -= ny * v * (1 + bounce); }
      HIT.nx = nx; HIT.ny = ny; HIT.v = v; return HIT;
    };
    /** The pumpkin near the doors: 'in' when it went in, 'near' when it is in an open doorway, where there is no fence. */
    const doorway = (s, b) => { for (const d of s.doors) { if (d.shut > 0) continue; const { u, v } = from(d, b.x, b.y); if (abs(u) < d.w && v > -b.r * 0.7) { scored(s, b, d); return 'in'; } if (abs(u) < d.w - 4 && v > -b.r - 14) return 'near'; } return ''; };
    /** Two points for a goal, one lost for the owner of the door, but nobody goes below zero. That door stays shut for a while, so nobody is everybody's target. */
    const scored = (s, b, d) => {
      const own = d.i, by = b.by !== own ? b.by : b.prev >= 0 && b.prev !== own && s.t - b.prevAt < 4 ? b.prev : -1, k = s.balls.indexOf(b); if (by >= 0) { s.score[by] += WORTH; s.animals[by].goals++; } else s.animals[own].own++;
      s.score[own] = max(0, s.score[own] - 1); d.lost++; d.shut = 11; say(s, 'point', { a: by, owner: own, x: b.x, y: b.y, nx: d.nx, ny: d.ny });
      const mean = s.doors.reduce((n, o) => n + o.lost, 0) / s.doors.length; for (const o of s.doors) o.wide = (s.door || DOOR) * (1 - 0.09 * clamp(o.lost - mean, 0, 4)); // whoever has let in many gets a smaller door
      const c = (s.balls[k] = freshBall(s, d.x * 0.42 + (s.random() - 0.5) * 60, d.y * 0.42 + (s.random() - 0.5) * 60)); c.z = 1900; // the next one comes down near whoever let it in
      c.falling = true; c.px = c.x; c.py = c.y; c.pz = c.z; say(s, 'fresh', { x: c.x, y: c.y });
    };
    const doors = (s, dt) => { for (const d of s.doors) { const was = d.shut; d.shut = max(0, d.shut - dt); d.w += (d.wide - d.w) * min(1, dt * 3); if (was && !d.shut) say(s, 'open', { owner: d.i, x: d.x, y: d.y }); } };
    const lineUp = (s) => {
      s.animals.forEach((a) => { const d = s.doors[a.i]; Object.assign(a, { x: d.x - d.nx * 92, y: d.y - d.ny * 92, vx: 0, vy: 0, face: atan2(-d.ny, -d.nx), state: 'run', left: 0, rest: 0, safe: 0, deaf: 0, wind: -1, wantFor: 0, spin: 0 }); });
      s.balls = [freshBall(s, 0, 0)]; s.phase = 'ready'; s.wait = 0.9;
    };
    /** Help with aiming at one of the other doors: a kick that nearly goes in, goes in. */
    const aimEach = (s, a, b, dir, p, strong) => {
      let best = null; for (const d of s.doors) {
        if (d.i === a.i || d.shut > 0) continue; const f = cos(dir) * d.nx + sin(dir) * d.ny; if (f < 0.12) continue; const q = ((d.x - b.x) * d.nx + (d.y - b.y) * d.ny) / f, { u } = from(d, b.x + cos(dir) * q, b.y + sin(dir) * q), k = clamp(u, -d.w + 18, d.w - 18), x = d.x - d.ny * k, y = d.y + d.nx * k, way = atan2(y - b.y, x - b.x), miss = abs(turnTo(dir, way)), far = hypot(x - b.x, y - b.y);
        if (miss < 0.24 && (p > 0.3 ? far < s.hw * 1.5 : far < 330 * s.size) && (!best || miss < best.miss)) best = { miss, way };
      }
      const speed = (500 + 640 * p ** 0.85) * strong; return best ? { dir: dir + turnTo(dir, best.way) * 0.5, speed: max(speed, 740 * strong), kind: 'shot', to: -1 } : { dir, speed, kind: 'kick', to: -1 };
    };

    /* ----- hot pumpkin: it bursts after an uncertain time, and the half it is in loses the point ----- */
    const light = (s, b) => { b.fuse = { t: 0, ripe: 9 + s.random() * 7, late: 2.5 + s.random() * 6 }; };
    const smoulder = (s, b, dt) => {
      if (!b.fuse) light(s, b); const f = b.fuse, was = b.damage; f.t += dt; b.damage = min(1, 0.1 + (0.9 * f.t) / f.ripe); if (was < 1 && b.damage >= 1) say(s, 'ripe', { hot: true });
      if (f.t < f.ripe + f.late || abs(b.x) < 6) return false; // exactly on the line it waits
      const team = b.x > 0 ? 0 : 1, by = b.by >= 0 && s.animals[b.by].team === team ? s.animals[b.by] : null, { x, y } = b; if (by) by.goals++; s.score[team]++; b.gone = true; loose(b); b.vx = b.vy = 0;
      s.phase = 'goal'; s.wait = 2.3; s.last = { team, by: by ? by.i : -1, own: false, assist: -1, hot: true, ball: s.balls.indexOf(b), y, speed: 0, golden: s.golden > 0 }; s.goals.push(s.last); say(s, 'burst', { x, y, hot: true }); say(s, 'goal', s.last); return true;
    };

    /* ----- shoot-out: one kicks, one defends, everybody else cheers ----- */
    const turn = (s) => {
      const h = s.shoot, k = ++h.n, round = k >> 1, t = (k + h.first) % 2, sg = t ? -1 : 1, mine = h.sides[t], theirs = h.sides[1 - t]; Object.assign(h, { team: t, kicker: mine[round % mine.length], keeper: theirs[(round + 1) % theirs.length], left: RUNUP, kicked: false, since: 0, touched: false, line: s.hw * (0.2 + 0.07 * clamp(round - h.rounds + 1, 0, 4)), sudden: round >= h.rounds }); // extra kicks come from closer and closer, and after EXTRA of them it is a draw
      const seats = [0, 0]; for (const a of s.animals) {
        const on = a.i === h.kicker || a.i === h.keeper; let x, y; if (a.i === h.kicker) { x = -sg * 75; y = 0; } else if (a.i === h.keeper) { x = sg * (s.hw - 58); y = 0; } else { const q = seats[a.team]++; x = (a.team ? 1 : -1) * (330 + (q >> 1) * 112); y = (q % 2 ? 1 : -1) * (s.hh - 46); }
        Object.assign(a, { tx: x, ty: y, look: on ? (a.i === h.kicker ? (t ? PI : 0) : t ? 0 : PI) : y > 0 ? -PI / 2 : PI / 2, on, state: 'run', left: 0, rest: 0, safe: 0, deaf: on ? 0 : 99, wind: -1, wantFor: 0, spin: 0, air: 0, buck: 0 }); if (k === 0) Object.assign(a, { x, y, vx: 0, vy: 0, face: a.look });
      }
      s.balls = [freshBall(s, -sg * 6, 0)]; s.phase = 'ready'; s.wait = k ? 1.75 : 1.2; h.called = false;
    };
    /** Everybody walks to their place for the next kick. */
    const walk = (s, dt) => { const h = s.shoot; if (!h.called) { h.called = true; say(s, 'turn', { a: h.kicker, keeper: h.keeper, sudden: h.sudden }); } for (const a of s.animals) { const dx = a.tx - a.x, dy = a.ty - a.y, d = hypot(dx, dy), v = min(620, d * 5); a.vx = d > 1 ? (dx / d) * v : 0; a.vy = d > 1 ? (dy / d) * v : 0; a.x += a.vx * dt; a.y += a.vy * dt; a.run += v * dt * 0.045; a.face += turnTo(a.face, d > 24 ? atan2(dy, dx) : a.look) * min(1, dt * 11); a.mud = max(0, a.mud - dt / 9); } };
    /** Only two of them play; a tap from anybody else is a cheer. */
    const allow = (s, inputs) => {
      const h = s.shoot, none = { x: 0, y: 0, hold: false, tap: false, tackle: false }; return s.animals.map((a, i) => {
        const n = inputs[i] || none; if (a.i === h.kicker) return h.kicked ? none : { ...n, tackle: false }; if (a.i === h.keeper) return { ...n, x: n.x * h.step, y: n.y * h.step, tap: false, hold: false }; // small steps on the line: a corner needs a dive
        if (n.tap || n.tackle) { if (!(a.cheer > 0.12)) { a.cheer = 0.45; say(s, 'cheer', { a: a.i }); } } return none;
      });
    };
    const limits = (s) => {
      const h = s.shoot, sg = h.team ? -1 : 1, a = s.animals[h.kicker], g = s.animals[h.keeper]; for (const o of s.animals) o.cheer = max(0, (o.cheer || 0) - 1 / 60);
      const x = clamp(a.x * sg, -s.hw * 0.5, h.line); if (x !== a.x * sg) { a.x = x * sg; a.vx *= 0.5; } a.y = clamp(a.y, -s.hh * 0.6, s.hh * 0.6);
      const near = clamp(g.x * sg, s.hw - 130, s.hw - g.r - 8); if (near !== g.x * sg) { g.x = near * sg; g.vx = 0; } const y = clamp(g.y, -s.gh - 34, s.gh + 34); if (y !== g.y) { g.y = y; g.vy = 0; }
      for (const o of s.animals) if (!o.on) { o.deaf = 99; o.x = o.tx; o.y = o.ty; o.vx = o.vy = 0; }
    };
    /** Is this kick over? A goal is noticed in rules.js. */
    const judge = (s, dt) => {
      const h = s.shoot, sg = h.team ? -1 : 1, [b] = s.balls; if (!h.kicked) { h.left -= dt; if (s.events.some((e) => e.type === 'kick' && e.a === h.kicker)) { h.kicked = true; s.animals[h.kicker].deaf = 99; } else if (b.holder === h.keeper) end(s, 'saved'); else if (h.left <= 0) end(s, 'late'); return; }
      h.since += dt; if (b.holder === h.keeper || s.events.some((e) => e.type === 'block' && e.a === h.keeper)) h.touched = true;
      const v = hypot(b.vx, b.vy); if (b.holder === h.keeper || h.since > 3 || v < 70 || (h.since > 0.1 && b.vx * sg < 40)) end(s, h.touched ? 'saved' : 'missed');
    };
    const end = (s, how) => { const h = s.shoot, b = s.balls[0]; h.marks[h.team].push(false); if (how === 'saved' && b.holder !== h.keeper) s.animals[h.keeper].saves++; s.phase = 'goal'; s.wait = 1.7; s.last = { team: 1 - h.team, by: how === 'saved' ? h.keeper : -1, own: false, assist: -1, miss: how, ball: 0, y: b.y, speed: 0, golden: h.sudden }; say(s, 'miss', { a: h.kicker, keeper: h.keeper, how }); };
    /** Is it decided? Not before everybody has kicked once, and only after both teams kicked equally often, unless nobody can catch up. */
    const decided = (s) => {
      const h = s.shoot, [p, q] = h.marks.map((m) => m.length), [x, y] = s.score, left = [max(0, h.rounds - p), max(0, h.rounds - q)]; if (min(p, q) < h.sides[0].length) return false; if (p >= h.rounds && q >= h.rounds) return p === q && (x !== y || p >= h.rounds + EXTRA); return x > y + left[1] || y > x + left[0];
    };

    return { prepare, solid, knock, orchard, arrive, happen, track, oval, doorway, doors, lineUp, aimEach, light, smoulder, turn, walk, allow, limits, judge, decided, from };
  };

  const api = { MODES, PITCHES, RULES, NEWS, draw, NORMAL, FIVE, SHOTS, DOOR, fit, fits, make };
  if (typeof module !== 'undefined') module.exports = api; else root.Farm = Object.assign(root.Farm || {}, { extras: api });
})(typeof window === 'undefined' ? globalThis : window);
