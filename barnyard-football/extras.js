/* What is not in the normal game: other ways to play. rules.js asks this file only when one of them is chosen, so a normal match never notices it.
   Every mode, its name and its one short line are here too, for the lobby and the big screen. */
(function (root) {
  'use strict';
  const { hypot, sin, cos, atan2, abs, min, max, PI, exp, sign, sqrt } = Math, TAU = PI * 2;
  const MODES = {
    classic: { name: 'Classic', line: 'Most goals wins' },
    five: { name: 'First to 5', line: 'No clock: five goals win' },
    two: { name: 'Two Pumpkins', line: 'Two in play at once' },
    hot: { name: 'Hot Pumpkin', line: 'No goals: it bursts, so keep it over there' },
    shoot: { name: 'Shoot-out', line: 'One kicks, one defends, in turns' },
    each: { name: 'For Themselves', line: 'Guard your door, score in the others. 3 players or more' },
  };
  const NORMAL = { mode: 'classic', length: 180 };
  const FIVE = 5, SHOTS = [0, 5, 6, 6, 8], RUNUP = 7, WORTH = 2, DOOR = 33;

  /** K: the tools of rules.js. */
  const make = (K) => {
    const { say, loose, freshBall, clamp, turnTo } = K;

    /** Set up a match with changes. It runs before the first kick-off. */
    const prepare = (s, mods) => {
      const m = { ...NORMAL, ...mods }, n = s.animals.length; s.mode = m.mode; if (m.mode === 'five') s.timed = false;
      if (m.mode === 'hot') { s.hot = true; s.geese = []; s.brittle = 0; }
      if (m.mode === 'two') s.gh *= 0.76; // twice as many chances, so smaller doors
      if (m.mode === 'shoot') {
        const k = max(1, n / 2), size = 0.86; Object.assign(s, { size, hw: 665 * size, hh: 379 * size, corner: 135 * size, full: [665 * size, 379 * size], gh: 116, geese: [], brittle: 0, timed: false, surprises: false });
        s.shoot = { n: -1, first: s.random() < 0.5 ? 0 : 1, rounds: SHOTS[k], marks: [[], []], sides: [0, 1].map((t) => s.animals.filter((a) => a.team === t).map((a) => a.i)), kicker: -1, keeper: -1, team: 0, left: RUNUP, kicked: false, since: 0, touched: false, sudden: false };
      }
      if (m.mode === 'each') ring(s, n);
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
      const mean = s.doors.reduce((n, o) => n + o.lost, 0) / s.doors.length; for (const o of s.doors) o.wide = DOOR * (1 - 0.09 * clamp(o.lost - mean, 0, 4)); // whoever has let in many gets a smaller door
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
      const h = s.shoot, k = ++h.n, round = k >> 1, t = (k + h.first) % 2, sg = t ? -1 : 1, mine = h.sides[t], theirs = h.sides[1 - t]; Object.assign(h, { team: t, kicker: mine[round % mine.length], keeper: theirs[(round + 1) % theirs.length], left: RUNUP, kicked: false, since: 0, touched: false, line: s.hw * 0.4, sudden: round >= h.rounds });
      const seats = [0, 0]; for (const a of s.animals) {
        const on = a.i === h.kicker || a.i === h.keeper; let x, y; if (a.i === h.kicker) { x = -sg * 75; y = 0; } else if (a.i === h.keeper) { x = sg * (s.hw - 58); y = 0; } else { const q = seats[a.team]++; x = (a.team ? 1 : -1) * (52 + (q >> 1) * 76); y = (q % 2 ? 1 : -1) * (s.hh - 46); }
        Object.assign(a, { tx: x, ty: y, look: on ? (a.i === h.kicker ? (t ? PI : 0) : t ? 0 : PI) : y > 0 ? -PI / 2 : PI / 2, on, state: 'run', left: 0, rest: 0, safe: 0, deaf: on ? 0 : 99, wind: -1, wantFor: 0, spin: 0, air: 0, buck: 0 }); if (k === 0) Object.assign(a, { x, y, vx: 0, vy: 0, face: a.look });
      }
      s.balls = [freshBall(s, -sg * 6, 0)]; s.phase = 'ready'; s.wait = k ? 1.75 : 1.2; say(s, 'turn', { a: h.kicker, keeper: h.keeper, sudden: h.sudden });
    };
    /** Everybody walks to their place for the next kick. */
    const walk = (s, dt) => { for (const a of s.animals) { const dx = a.tx - a.x, dy = a.ty - a.y, d = hypot(dx, dy), v = min(620, d * 5); a.vx = d > 1 ? (dx / d) * v : 0; a.vy = d > 1 ? (dy / d) * v : 0; a.x += a.vx * dt; a.y += a.vy * dt; a.run += v * dt * 0.045; a.face += turnTo(a.face, d > 24 ? atan2(dy, dx) : a.look) * min(1, dt * 11); a.mud = max(0, a.mud - dt / 9); } };
    /** Only two of them play; a tap from anybody else is a cheer. */
    const allow = (s, inputs) => {
      const h = s.shoot, none = { x: 0, y: 0, hold: false, tap: false, tackle: false }; return s.animals.map((a, i) => {
        const n = inputs[i] || none; if (a.i === h.kicker) return h.kicked ? none : { ...n, tackle: false }; if (a.i === h.keeper) return { ...n, tap: false, hold: false };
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
      const h = s.shoot, [p, q] = h.marks.map((m) => m.length), [x, y] = s.score, left = [max(0, h.rounds - p), max(0, h.rounds - q)]; if (min(p, q) < h.sides[0].length) return false; if (p >= h.rounds && q >= h.rounds) return p === q && x !== y; return x > y + left[1] || y > x + left[0];
    };

    return { prepare, oval, doorway, doors, lineUp, aimEach, light, smoulder, turn, walk, allow, limits, judge, decided, from };
  };

  const api = { MODES, NORMAL, FIVE, SHOTS, make };
  if (typeof module !== 'undefined') module.exports = api; else root.Farm = Object.assign(root.Farm || {}, { extras: api });
})(typeof window === 'undefined' ? globalThis : window);
