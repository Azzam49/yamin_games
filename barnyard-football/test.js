// node barnyard-football/test.js                  rules, pumpkin, surprises, computers. Under a minute.
// node barnyard-football/test.js balance [n] [sizes] [level]   n matches (default 700) for each team size, such as 1,2: animals and sides must be even
// node barnyard-football/test.js same <folder>     the default game, step by step, against another copy of barnyard-football (an older version)
// node barnyard-football/test.js browser [part]    real Chrome with phones, one browser at a time. Parts: see test-browser.js
const assert = require('assert'), path = require('path'), { spawn } = require('child_process');
const R = require('./rules.js'), AI = require('./ai.js'), { rng } = require('../shared/core.js'), E = require('./extras.js'), L = require('./extras-lobby.js'), K = R.KINDS;
const NONE = { x: 0, y: 0, hold: false, tap: false, tackle: false }, [mode, a1, a2, a3] = process.argv.slice(2);
const roster = (n, m = n, kind = 'sheep') => [...Array(n).fill(0), ...Array(m).fill(1)].map((team, i) => ({ team, kind: Array.isArray(kind) ? kind[i % kind.length] : kind }));
/** A whole match between computers. levels: one for each animal. each(s) sees every step. */
const match = ({ who, levels, seed, surprises = true, seconds = 180, mods, each }) => { const r = rng(seed), s = R.create({ roster: who, surprises, seconds, mods, random: r }), think = AI.brain(r); while (s.phase !== 'over') { assert(s.t < 1200, 'a match must end'); R.step(s, think(s, levels)); each?.(s); if (s.phase === 'after') R.resume(s); } return s; };
const still = (s, n, inputs = [], each) => { for (let i = 0; i < n; i++) { R.step(s, typeof inputs === 'function' ? inputs(i) : inputs); each?.(s); } };
const begin = (who, opt = {}) => { const s = R.create({ roster: who, surprises: false, random: rng(3), ...opt }); still(s, s.shoot ? 80 : 60); assert.equal(s.phase, 'play'); return s; };
const place = (a, x, y, face = 0) => Object.assign(a, { x, y, vx: 0, vy: 0, face, state: 'run', rest: 0, safe: 0, deaf: 0 }), put = (s, x, y, vx = 0, vy = 0) => Object.assign(s.ball, { x, y, vx, vy, z: 0, vz: 0, holder: -1, ax: x, ay: y, still: 0, heat: 0, falling: false });

/* ---------- rules ---------- */
const rules = () => {
  { // dribble it to the right, turn round with it, and score by walking in
    const s = begin(roster(3)), a = s.animals[0]; s.animals.slice(1).forEach((o, i) => place(o, -500, -250 + i * 90)); place(s.animals[5], s.hw - 60, -320); place(a, -100, 200); put(s, -40, 200); still(s, 60, [{ ...NONE, x: 1 }]); assert.equal(s.ball.holder, 0, 'walking into the pumpkin takes it'); assert(a.x > 120, 'runs at once'); assert(s.ball.x > a.x + 30, 'the pumpkin is in front');
    still(s, 45, [{ ...NONE, x: -1 }]); assert.equal(s.ball.holder, 0, 'a quick turn does not lose it'); assert(s.ball.x < a.x - 30); let n = 0; while (s.phase === 'play' && n++ < 900) still(s, 1, [{ ...NONE, x: 1, y: (0 - a.y) / 200 }]); assert.deepEqual([s.score, a.goals], [[1, 0], 1]); assert(s.ball.inside);
    still(s, 200); assert.equal(s.phase, 'after'); R.resume(s); assert.equal(s.phase, 'ready'); const near = (t) => Math.min(...s.animals.filter((o) => o.team === t).map((o) => Math.hypot(o.x, o.y))); assert(near(1) < near(0), 'the team that conceded kicks off');
  }
  { // holding makes a harder kick; a tap still counts when it is pressed and released between two steps; a goat kicks harder than a chicken
    const shoot = (kind, hold) => { const s = begin(roster(3, 3, kind)); s.animals.slice(1).forEach((o, i) => place(o, 550, -300 + i * 40)); place(s.animals[0], -300, 250); put(s, -250, 250); still(s, 3); let top = 0; still(s, hold + 12, (i) => [{ ...NONE, x: -1, tap: i === 0, hold: i < hold }], () => { if (s.ball.holder === -1) top = Math.max(top, Math.hypot(s.ball.vx, s.ball.vy)); }); return top; };
    assert(shoot('sheep', 40) > shoot('sheep', 0) * 1.8, 'hold for power'); assert(shoot('sheep', 0) > 350, 'a tap passes'); for (const k of ['sheep', 'pig', 'chicken']) assert(shoot('goat', 40) > shoot(k, 40) * 1.1, 'the goat kicks harder than the ' + k);
  }
  { // pressed a little too early: it leaves as soon as the pumpkin arrives
    const s = begin(roster(3)); s.animals.slice(1).forEach((o, i) => place(o, 550, -300 + i * 40)); place(s.animals[0], 0, 0); put(s, 130, 0, -420, 0); let kicked = false; still(s, 30, (i) => [{ ...NONE, tap: i === 0, x: 0.2, y: 0.9 }], () => { kicked = kicked || s.events.some((e) => e.type === 'kick'); }); assert(kicked, 'an early press is remembered');
  }
  { // help: a pass bends to a teammate, a shot into the door, but never a kick in quite another direction
    const s = begin(roster(3)), [a, b] = s.animals; s.animals.slice(2).forEach((o, i) => place(o, -500, -300 + i * 40)); place(a, 0, 0); put(s, 50, 0); place(b, 300, 120); const to = Math.atan2(120, 250); let k = R.aim(s, a, to - 0.35, 0.05); assert.equal(k.kind, 'pass'); assert.equal(k.to, 1); assert(Math.abs(k.dir - to) < 0.12); k = R.aim(s, a, Math.PI * 0.9, 0.05); assert.equal(k.to, -1); assert(Math.abs(k.dir - Math.PI * 0.9) < 1e-9);
    place(b, -400, 300); put(s, 350, 0); k = R.aim(s, a, 0.45, 1); assert.equal(k.kind, 'shot'); assert(Math.abs(350 + 0 * k.dir) && Math.abs(Math.tan(k.dir) * (s.hw - 350)) < s.gh + 12, 'nearly on target goes in');
  }
  { // tackles: a hit tumbles and frees the pumpkin, a miss slides, teammates are safe, nobody is hit twice in a row
    const s = begin(roster(3)), [a, m] = s.animals, o = s.animals[3], away = [m, s.animals[2], s.animals[4], s.animals[5]]; away.forEach((p, i) => place(p, -550, -200 + i * 90)); place(a, 0, 0); place(o, 150, 0, Math.PI); put(s, 100, 0); still(s, 2); assert.equal(s.ball.holder, 3); still(s, 25, (i) => [{ ...NONE, x: 1, tackle: i === 0 }]); assert.equal(o.state, 'tumble'); assert.notEqual(s.ball.holder, 3); assert.equal(a.tackles, 1); still(s, 80); assert.equal(o.state, 'run'); assert(o.safe > 0); a.rest = 0; place(a, o.x - 120, o.y); o.safe = 1; still(s, 20, (i) => [{ ...NONE, x: 1, tackle: i === 0 }]); assert.notEqual(o.state, 'tumble', 'a moment of peace after a tumble');
    place(a, 0, -200); place(m, 90, -200); a.rest = 0; let slid = false; still(s, 40, (i) => [{ ...NONE, x: 1, tackle: i === 0 }], () => { slid = slid || a.state === 'slide'; assert.notEqual(m.state, 'tumble'); }); assert(slid, 'a miss ends in the mud');
  }
  { // fences: it comes back, stays inside and never rests in a corner, on every pitch
    for (const n of [1, 2, 3, 4]) for (let i = 0; i < 40; i++) { const r = rng(i), s = begin(roster(n), { random: r }); s.animals.forEach((a, k) => place(a, 0, -20 + k)); put(s, (r() < 0.5 ? -1 : 1) * (s.hw - 60), (r() < 0.5 ? -1 : 1) * (s.hh - 40), (r() - 0.5) * 1600, (r() - 0.5) * 1600); s.ball.damage = 0; still(s, 420, [], () => { if (s.phase === 'play') assert(Math.abs(s.ball.x) <= s.hw && Math.abs(s.ball.y) <= s.hh, 'inside'); }); if (s.phase === 'play' && s.ball.holder < 0) assert(!(Math.abs(s.ball.x) > s.hw - 45 && Math.abs(s.ball.y) > s.hh - 45), 'not in a corner'); }
  }
  { // a crowd pushing from all sides, and somebody hiding it in a corner: it always gets out
    const s = begin(roster(4)); s.animals.forEach((a, i) => place(a, s.hw - 90 + Math.cos(i) * 60, s.hh - 90 + Math.sin(i) * 60)); put(s, s.hw - 60, s.hh - 60); s.ball.damage = -9; const x = s.ball.x, y = s.ball.y; let out = false; still(s, 420, () => s.animals.map((a) => { const d = Math.hypot(s.hw - a.x, s.hh - a.y) || 1; return { ...NONE, x: (s.hw - a.x) / d, y: (s.hh - a.y) / d }; }), () => { out = out || Math.hypot(s.ball.x - x, s.ball.y - y) > 170; }); assert(out, 'it squirts out of a crowd');
  }
  { // cracks, bursts, a new one falls near by but never next to a goal
    const s = begin(roster(3)); s.animals.forEach((a, i) => place(a, -300, -200 + i * 60)); put(s, s.hw - 80, -200, 0, -700); s.ball.damage = 0.999; const seen = []; still(s, 200, [], () => seen.push(...s.events.map((e) => e.type))); for (const e of ['bounce', 'burst', 'fresh', 'land']) assert(seen.includes(e), e); assert(Math.abs(s.ball.x) < s.hw * 0.75); assert(s.ball.damage < 0.1);
  }
  { // own goals count for the others and cost the scorer no point; a save and an assist are remembered
    const s = begin(roster(3)); s.animals.forEach((a, i) => place(a, 0, -200 + i * 60)); place(s.animals[0], -s.hw + 130, 0, Math.PI); place(s.animals[1], -s.hw + 35, 200); put(s, -s.hw + 80, 0); still(s, 120, [{ ...NONE, x: -1 }]); assert.deepEqual(s.score, [0, 1]); assert(s.last.own && s.animals[0].own === 1 && s.animals[0].goals === 0);
    const q = begin(roster(3)); q.animals.forEach((a, i) => place(a, -300, -250 + i * 80)); q.ball.by = 1; q.ball.prev = 0; q.ball.prevAt = q.t; put(q, q.hw - 60, 0, 700, 0); still(q, 20); assert.deepEqual([q.last.by, q.last.assist], [1, 0]);
  }
  { // three or four: the goose comes out when the whole team ran off, goes home again, and stays in while somebody is at home
    const go = (home) => { const s = begin(roster(3)), g = s.geese[1]; s.animals.forEach((a, i) => place(a, -300, -250 + i * 80)); if (home) place(s.animals[4], s.hw - 90, -150); assert.equal(g.out, 0); put(s, 40, -200, 420, 0); s.ball.damage = -9; let out = 0; still(s, 90, [], () => { out = Math.max(out, g.out); }); if (!home) { assert(out === 1 && Math.abs(g.y) < s.gh); put(s, -200, 200); still(s, 40); } assert.equal(g.out, 0); return out; }; assert.equal(go(false), 1); assert.equal(go(true), 0);
  }
  { // time: a shot on its way still counts; a draw goes on, the fences move, everybody stays inside, the next goal ends it
    let s = begin(roster(3)); s.animals.forEach((a, i) => place(a, -300, -250 + i * 80)); s.clock = 0.05; place(s.animals[5], s.hw - 40, -300); s.ball.shotBy = 0; s.ball.by = 0; put(s, s.hw - 400, 0, 900, 0); s.ball.shot = 1.6; still(s, 60); assert.deepEqual(s.score, [1, 0], 'the last shot counts'); still(s, 200); R.resume(s); assert.equal(s.phase, 'over');
    s = begin(roster(4)); s.clock = 0.1; const { hw, hh } = s; still(s, 60 * 50, [], () => s.animals.forEach((a) => assert(Math.abs(a.x) < s.hw && Math.abs(a.y) < s.hh))); assert(s.golden > 0 && s.hw < hw * 0.8 && s.hh < hh * 0.6); put(s, s.hw - 40, 0, 800, 0); s.ball.by = 0; still(s, 220); R.resume(s); assert.equal(s.phase, 'over');
  }
  { // every surprise is announced at least 1.8 seconds before anything happens, comes and goes, and can be turned off
    for (const kind of ['rain', 'tractor', 'dog']) { const s = begin(roster(3)); R.announce(s, kind); assert.deepEqual(s.events.map((e) => e.type), ['announce']); still(s, 100, [], () => { assert(s.rain === 0 && (!s.tractor || Math.abs(s.tractor.y) > s.hh + 60) && (!s.dog || s.dog.state === 'wait')); }); still(s, 60 * 25, [], () => { if (s.phase === 'after') R.resume(s); }); assert(!s.now && !s.tractor && !s.dog && s.rain === 0, kind + ' ends'); }
    let n = 0; for (let i = 0; i < 6; i++) match({ who: roster(3), levels: Array(6).fill('medium'), seed: i, surprises: false, each: (s) => { n += s.events.filter((e) => e.type === 'announce').length; } }); assert.equal(n, 0, 'surprises off');
  }
  { // the four of old have no trait at all; the new ones have one each
    for (const k of R.CLASSIC) { const [a] = R.create({ roster: roster(1, 1, k) }).animals; assert(a.turn === 15 && !a.quick && !a.web && !a.back && !a.hop, k); }
    const turned = (kind, n) => { const s = begin(roster(3, 3, kind)), [a] = s.animals; place(a, 0, 0); a.vx = a.speed; put(s, 500, 300); still(s, n, [{ ...NONE, x: -1 }]); return a.vx; }; assert(turned('cow', 10) > turned('sheep', 10) + 40, 'a cow turns slowly');
    const wall = (kind) => { const s = begin(roster(1, 1, [kind, kind])); return s.animals[0].r; }; assert(wall('cow') > Math.max(...R.CLASSIC.map(wall)), 'and is the widest');
    const slip = (kind) => { const s = begin(roster(3, 3, kind)), [a] = s.animals; s.now = { kind: 'rain', t: 5 }; s.rain = 1; place(a, 0, 0); a.vx = a.speed; put(s, 500, 300); still(s, 8, [{ ...NONE, y: 1 }]); return a.vx; }; assert(slip('duck') < slip('sheep') * 0.65, 'a duck does not slip');
  }
  { // a donkey kicks hardest behind itself, and does not turn round for it
    const shoot = (kind, back) => { const s = begin(roster(3, 3, kind)), [a] = s.animals; s.animals.slice(1).forEach((o, i) => place(o, 550, -300 + i * 40)); place(a, 0, 250, 0); put(s, 50, 250); still(s, 3); let top = 0, face = 0; still(s, 50, (i) => [{ ...NONE, x: i < 34 ? 0 : back ? -1 : 1, tap: i === 0, hold: i < 40 }], () => { for (const e of s.events) if (e.type === 'kick') { top = e.speed; face = a.face; } }); return [top, face]; };
    const [behind, face] = shoot('donkey', true), [ahead] = shoot('donkey', false); assert(behind > ahead * 1.2, `${behind} ${ahead}`); assert(Math.cos(face) > 0.5, 'still looking ahead'); assert(behind > shoot('goat', true)[0], 'harder than a goat'); assert(Math.abs(shoot('sheep', true)[0] - shoot('sheep', false)[0]) < 1);
  }
  { // a rabbit hops over the first tackle with its pumpkin, and is hit while it rests
    const s = begin(roster(3, 3, 'rabbit')), a = s.animals[0], o = s.animals[3]; s.animals.forEach((p, i) => place(p, -550, -200 + i * 70)); const charge = () => { place(a, 0, 0); place(o, 150, 0, Math.PI); put(s, 102, 0); still(s, 2); o.safe = 0; assert.equal(s.ball.holder, 3); const seen = []; still(s, 30, (i) => [{ ...NONE, x: 1, tackle: i === 0 }], () => seen.push(...s.events.map((e) => e.type))); return seen; };
    let seen = charge(); assert(seen.includes('hop') && !seen.includes('tumble') && s.ball.holder === 3, 'hops clear'); assert(o.hopRest > 10); seen = charge(); assert(seen.includes('tumble') && !seen.includes('hop'), 'needs a rest'); still(s, 60 * R.ANIMALS.rabbit.hop); assert.equal(o.hopRest, 0);
  }
  console.log('rules: dribbling, kicking, aiming, tackling, fences, crowds, bursting, own goals, extra time, surprises, traits');
};

/* ---------- whole matches ---------- */
const matches = () => {
  for (const [n, m] of [[1, 1], [2, 2], [3, 3], [4, 4]]) {
    const total = { goals: 0, bursts: 0, news: 0, golden: 0, stuck: 0, longest: 0 }, N = 24; for (let i = 0; i < N; i++) { let ax = 0, ay = 0, t = 0; const s = match({ who: roster(n, m, K), levels: Array(n + m).fill('medium'), seed: 50 + i, each: (q) => {
      for (const e of q.events) { if (e.type === 'burst') total.bursts++; if (e.type === 'announce') total.news++; } const b = q.ball; assert(Number.isFinite(b.x + b.y + b.vx + b.z) && q.animals.every((a) => Number.isFinite(a.x + a.y + a.face)), 'numbers'); if (q.phase === 'play' && !b.falling) assert(Math.abs(b.x) <= q.hw + 1 && Math.abs(b.y) <= q.hh + 1, 'the pumpkin stays inside');
      if (Math.hypot(b.x - ax, b.y - ay) > 80 || q.phase !== 'play') { ax = b.x; ay = b.y; t = q.t; } total.longest = Math.max(total.longest, q.t - t); } }); total.goals += s.score[0] + s.score[1]; total.golden += s.golden > 0; total.stuck = Math.max(total.stuck, s.golden); assert.notEqual(s.score[0], s.score[1]); }
    assert(total.longest < 6.5, `the pumpkin stood still for ${total.longest.toFixed(1)} s`); assert(total.goals / N > 3 && total.goals / N < 18); assert(total.stuck < 150, 'extra time must not drag on'); console.log(`${n} against ${m}: ${(total.goals / N).toFixed(1)} goals, ${(total.bursts / N).toFixed(1)} bursts, ${(total.news / N).toFixed(1)} surprises a match; ${total.golden} of ${N} to extra time, at most ${total.stuck.toFixed(0)} s; pumpkin in one place at most ${total.longest.toFixed(1)} s`);
  }
};
const levels = () => { for (const n of [1, 2, 4]) for (const [a, b] of [['medium', 'easy'], ['hard', 'medium']]) { const N = 30; let won = 0; for (let i = 0; i < N; i++) { const f = i % 2, who = roster(n, n, K), s = match({ who, levels: who.map((p) => (p.team === f ? a : b)), seed: 500 + i }); won += s.score[f] > s.score[1 - f]; } assert(won / N > 0.62, `${a} beats ${b} only ${won} of ${N}`); console.log(`${n} against ${n}: ${a} beats ${b} ${Math.round((won / N) * 100)}%`); } };
/** One computer plays with people-like partner 0: is that partner included, and does the team keep its shape? */
const mates = () => { for (const level of ['easy', 'medium', 'hard']) { const passes = [0, 0, 0, 0]; let near = 0, n = 0; for (let i = 0; i < 8; i++) { const r = rng(i + 1), who = roster(4), s = R.create({ roster: who, random: r }), one = AI.brain(r), two = AI.brain(r); while (s.phase !== 'over') { const x = one(s, who.map((_, k) => (k ? level : null))), y = two(s, who.map((_, k) => (k ? null : 'medium'))); assert.equal(x[0], null, 'never steers a person'); R.step(s, x.map((v, k) => v || y[k])); for (const e of s.events) if (e.type === 'kick' && e.kind === 'pass' && e.a > 0 && e.a < 4 && s.ball.passTo >= 0) passes[s.ball.passTo]++; if (s.phase === 'after') R.resume(s); if (s.phase === 'play') { n++; near += s.animals.filter((a) => a.team && Math.hypot(a.x - s.ball.x, a.y - s.ball.y) < 130).length; } } } const mean = passes.reduce((a, b) => a + b) / 4; assert(passes[0] > mean * 0.7, 'the person gets the pumpkin too'); assert(near / n < 2, 'not everybody chases the pumpkin'); console.log(`${level} teammates: ${passes[0]} passes to the person, ${(mean).toFixed(0)} on average; ${(near / n).toFixed(1)} of 4 near the pumpkin`); } };

/* ---------- everything that is not in the normal game ---------- */
const solo = (n, kind = K) => roster(n, 0, kind);
/** Nothing changed is the same as no changes at all, and the lobby can only end up with things that go together. */
const lobby = () => {
  const run = (mods, i) => { const n = 1 + (i % 4), r = rng(i), s = R.create({ roster: roster(n, n, K), random: r, mods }), think = AI.brain(r); let sum = 0; for (let k = 0; k < 9000 && s.phase !== 'over'; k++) { R.step(s, think(s, Array(2 * n).fill('medium'))); sum += s.ball.x + s.ball.y * 3 + s.animals[0].face; if (s.phase === 'after') R.resume(s); } return [sum, r(), ...s.score].join(); };
  for (let i = 0; i < 8; i++) assert.equal(run(null, i), run({ ...E.NORMAL }, i), 'nothing switched on is the normal game');
  assert.deepEqual(L.MODS.map((m) => [m.id, m.value ?? false]), Object.keys(E.NORMAL).map((id) => [id, E.NORMAL[id]]), 'every change has its switch, and all are off');
  for (const m of L.MODS) { assert((m.note || '').length <= 42, m.id); for (const c of m.choices || []) assert(c.value === false || c.label, m.id); } for (const x of L.MIXES) { assert.deepEqual(E.fit(x.set), { ...E.NORMAL, ...x.set }, x.id + ' goes together'); }
  for (const { line } of Object.values(E.MODES)) assert(line.length <= 48, line);
  console.log(`lobby: nothing switched on is the normal game; ${L.MODS.length} changes, ${L.MIXES.length} mixes`);
};
/** Whole matches of one way to play, with random animals. Checks what must always hold and returns what happened. */
const watch = (mods, n, N, { level = 'medium', seed = 1, seconds = 180, surprises = true } = {}) => {
  const got = { t: 0, points: 0, longest: 0, longTime: 0, events: {}, news: new Set() }; for (let i = 0; i < N; i++) {
    const r = rng(seed * 100 + i), kinds = Array.from({ length: 8 }, () => K[Math.floor(r() * K.length)]), who = mods.mode === 'each' ? solo(n, kinds) : roster(Math.ceil(n / 2), Math.ceil(n / 2), kinds), spots = []; let fly = 0;
    if (mods.help) who[0].help = true; const s = match({ who, levels: who.map((_, k) => (Array.isArray(level) ? level[(k + i) % level.length] : level)), seed: seed * 1000 + i, seconds, surprises, mods, each: (q) => {
      for (const e of q.events) { got.events[e.type] = (got.events[e.type] || 0) + 1; if (e.type === 'announce') got.news.add(e.kind); }
      assert(q.animals.every((a) => Number.isFinite(a.x + a.y + a.face + a.vx)), 'numbers'); if (q.phase !== 'play') { spots.length = 0; return; }
      for (const a of q.animals) assert(q.round ? (a.x / q.hw) ** 2 + (a.y / q.hh) ** 2 < 1.01 : Math.abs(a.x) < q.hw + 1 && Math.abs(a.y) < q.hh + 1, 'everybody stays inside');
      q.balls.forEach((b, k) => { assert(Number.isFinite(b.x + b.y + b.vx + b.z), 'numbers'); fly = b.falling ? fly + 1 : 0; assert(fly < 200, 'it comes down'); if (b.falling || b.inside || b.gone) { spots[k] = null; return; } assert(q.round ? (b.x / q.hw) ** 2 + (b.y / q.hh) ** 2 < 1.12 : Math.abs(b.x) <= q.hw + 1 && Math.abs(b.y) <= q.hh + 1, 'the pumpkin stays inside'); const p = spots[k]; if (!p || Math.hypot(b.x - p.x, b.y - p.y) > 80) spots[k] = { x: b.x, y: b.y, t: q.t }; else got.longest = Math.max(got.longest, q.t - p.t); for (const o of q.trees) assert(b.z > 60 || Math.hypot(b.x - o.x, b.y - o.y) > o.r + b.r - 26, 'not inside a tree'); });
      const held = q.balls.filter((b) => b.holder >= 0).map((b) => b.holder); assert.equal(new Set(held).size, held.length, 'nobody has two');
    } }); got.t += s.t / N; got.longTime = Math.max(got.longTime, s.t); got.points += s.score.reduce((a, b) => a + b, 0) / N; got.last = s;
  } return got;
};
const brief = ({ last, news, ...g }) => JSON.stringify({ ...g, news: [...news] }), line = (name, n, g) => console.log(`${name}, ${n} players: ${g.points.toFixed(1)} points in ${g.t.toFixed(0)} s, at most ${g.longTime.toFixed(0)} s; pumpkin in one place at most ${g.longest.toFixed(1)} s`);
const modes = () => {
  { // five goals end it, whatever the time
    for (const n of [2, 8]) { const g = watch({ mode: 'five' }, n, 8); assert.equal(Math.max(...g.last.score), 5); assert(g.longTime < 700 && g.longest < 6.5); line('First to 5', n, g); }
  }
  { // two pumpkins: always two, both kick off again after a goal
    for (const n of [2, 4, 8]) { const g = watch({ mode: 'two' }, n, 8); assert.equal(g.last.balls.length, 2); assert(g.points > 4 && g.points < 30 && g.longest < 9, brief(g)); line('Two Pumpkins', n, g); }
    const s = begin(roster(3), { mods: { mode: 'two' } }), [a] = s.animals; s.animals.slice(1).forEach((o, i) => place(o, -500, -250 + i * 90)); place(a, 0, 0); Object.assign(s.balls[0], { x: 45, y: 0 }); Object.assign(s.balls[1], { x: 300, y: 0 }); still(s, 70, [{ ...NONE, x: 1 }]); assert.equal(s.balls.filter((b) => b.holder === 0).length, 1, 'nobody takes two');
  }
  { // hot: no doors; it bursts after an uncertain time, shows it, and the half it is in loses the point
    const at = []; for (let i = 0; i < 30; i++) { const s = begin(roster(2), { mods: { mode: 'hot' }, random: rng(i) }); s.animals.forEach((a, k) => place(a, -300, -100 + k * 60)); put(s, 200, 0); let t = 0, was = 0, ripe = 0; while (s.phase === 'play') { still(s, 1); t += 1 / 60; assert(s.ball.damage >= was, 'closer and closer'); was = s.ball.damage; if (s.events.some((e) => e.type === 'ripe')) ripe = t; } assert(ripe && t - ripe > 2.4, 'announced'); assert.deepEqual(s.score, [1, 0]); at.push(t); } assert(Math.min(...at) > 11 && Math.max(...at) < 25 && Math.max(...at) - Math.min(...at) > 5, 'uncertain');
    const s = begin(roster(2), { mods: { mode: 'hot' } }); put(s, s.hw - 40, 0, 900, 0); still(s, 40); assert.deepEqual(s.score, [0, 0], 'no goals'); for (const n of [2, 4, 8]) { const g = watch({ mode: 'hot' }, n, 8); assert(g.points > 5 && g.points < 18 && g.longest < 6.5 && !g.news.has('dog'), brief(g)); line('Hot Pumpkin', n, g); }
  }
  { // a goal is possible against every computer, and a person who reacts after 0.3 s has to dive for a corner
    for (const level of ['easy', 'hard']) { const g = watch({ mode: 'shoot' }, 2, 40, { level }), share = (g.points * 40) / g.events.turn; assert(share > 0.3 && share < 0.85, `${level}: ${share}`); }
    const duel = (spot, dive) => { let kicks = 0, goals = 0; for (let q = 0; q < 16; q++) {
      const s = begin([0, 1].map((team) => ({ team, kind: K[(q * (team * 2 + 1) + team) % 8] })), { mods: { mode: 'shoot' }, random: rng(q + 1) }); let was = -1, left = 0, at = 0, side = 1, dove = false; while (s.phase !== 'over') {
        const h = s.shoot, [b] = s.balls; if (h.n !== was) { was = h.n; left = at = 0; dove = false; side = (q + was) % 3 ? 1 : -1; kicks++; } if (h.kicked) at += 1 / 60;
        R.step(s, s.animals.map((a) => { if (s.phase !== 'play') return NONE; if (a.i === h.kicker) { const g = h.team ? -1 : 1; if (b.holder !== a.i && !left) return { ...NONE, x: (b.x - a.x) / 60, y: (b.y - a.y) / 60 }; if (!left && a.x * g < h.line * 0.7 && h.left > 3) return { ...NONE, x: g }; const w = Math.atan2(spot * s.gh * side - b.y, g * s.hw - b.x); return { ...NONE, x: Math.cos(w), y: Math.sin(w), tap: ++left === 1, hold: left < 27 }; }
          if (at < 0.3) return NONE; const d = b.y + b.vy * Math.max(0, (a.x - b.x) / (b.vx || 1)) - a.y; if (dive && !dove && Math.abs(d) > 45) { dove = true; return { ...NONE, y: Math.sign(d), tackle: true }; } return { ...NONE, y: Math.max(-1, Math.min(1, d / 25)) }; })); if (s.phase === 'after') R.resume(s);
      } goals += s.score[0] + s.score[1]; } return goals / kicks; };
    const middle = duel(0, true), run = duel(0.85, false), dive = duel(0.85, true); assert(middle < 0.1 && dive < run - 0.12 && dive > 0.2, [middle, run, dive].join()); console.log(`people in the shoot-out: ${Math.round(run * 100)}% of the corners go in when the goalkeeper runs, ${Math.round(dive * 100)}% when they dive, ${Math.round(middle * 100)}% down the middle`);
  }
  { // extra kicks come from closer: two goalkeepers who follow the pumpkin and two who always kick at the middle: a draw in the end
    const s = begin(roster(1), { mods: { mode: 'shoot' } }); let n = 0; while (s.phase !== 'over') { assert(++n < 60 * 600, 'never ends'); const h = s.shoot, [b] = s.balls; R.step(s, s.animals.map((a) => (a.i === h.kicker ? { ...NONE, x: h.team ? -1 : 1, y: 0.1, tap: b.holder === a.i && h.left < 5.5 && h.left > 5.4, hold: h.left > 5.1 } : { ...NONE, y: Math.max(-1, Math.min(1, (b.y - a.y) / 30)) }))); if (s.phase === 'after') R.resume(s); }
    assert(s.score[0] !== s.score[1] || s.shoot.marks[0].length === s.shoot.rounds + 8, 'eight extra pairs'); assert(s.shoot.line > s.hw * 0.45, 'closer and closer');
  }
  { // shoot-out: turns, everybody kicks, nobody else moves, a tap is a cheer, equal numbers of kicks decide
    for (const n of [2, 4, 6, 8]) { const g = watch({ mode: 'shoot' }, n, 12), s = g.last, [x, y] = s.shoot.marks; assert(Math.abs(x.length - y.length) <= 1 && x.length >= n / 2); assert.notEqual(s.score[0], s.score[1]); assert(g.longTime < 260); const kicks = g.events.turn, share = (g.points * 12) / kicks; assert(share > 0.3 && share < 0.8, 'goals ' + share); console.log(`Shoot-out, ${n} players: ${(kicks / 12).toFixed(1)} kicks, ${Math.round(share * 100)}% go in, ${g.t.toFixed(0)} s, at most ${g.longTime.toFixed(0)} s`); }
    const s = begin(roster(3), { mods: { mode: 'shoot' } }), h = s.shoot, o = s.animals.find((a) => !a.on), { x, y } = o, seen = []; still(s, 60, () => s.animals.map((a) => ({ ...NONE, x: 1, y: 1, tap: a === o })), () => seen.push(...s.events.map((e) => e.type + e.a))); assert(seen.includes('cheer' + o.i) && o.x === x && o.y === y, 'others cheer and stay'); const [k, g] = [s.animals[h.kicker], s.animals[h.keeper]]; assert(k.team !== g.team && Math.abs(g.y) <= s.gh + 34); let t = 0; while (s.phase === 'play') { still(s, 1); assert(++t < 60 * 8, 'seven seconds'); } assert.equal(s.last.miss, 'late');
  }
  { // everyone for themselves: doors, points, a rest for a door that let one in, nobody below zero
    const s = begin(solo(4), { mods: { mode: 'each' } }), d = s.doors[1]; s.animals.forEach((a, i) => place(a, -20 + i * 15, 0)); s.score[1] = 0; put(s, d.x - d.nx * 80, d.y - d.ny * 80, d.nx * 700, d.ny * 700); s.ball.by = 0; still(s, 12); assert.deepEqual([s.score[0], s.score[1], s.animals[0].goals], [2, 0, 1]); assert(d.shut > 10 && s.ball.falling, 'shut for a while, and a new pumpkin'); s.ball.falling = false; put(s, d.x - d.nx * 80, d.y - d.ny * 80, d.nx * 700, d.ny * 700); s.ball.by = 2; still(s, 14); assert.equal(s.score[2], 0, 'a shut door is a fence');
    d.shut = 0; put(s, d.x - d.nx * 80, d.y - d.ny * 80, d.nx * 700, d.ny * 700); s.ball.by = 1; s.score[1] = 3; still(s, 12); assert.equal(s.score[1], 2, 'its own door costs a point'); still(s, 120); assert(d.wide < E.DOOR, 'a smaller door for whoever let in many');
    for (const n of [3, 5, 8]) { const g = watch({ mode: 'each' }, n, 8); assert(g.longest < 6.5 && !g.news.has('tractor') && Math.min(...g.last.score) >= 0, brief(g)); line('Solo', n, g); }
  }
};
const pitches = () => {
  { // snow: it slides far, animals slip, a duck hardly does; no rain
    const roll = (pitch) => { const s = begin(roster(3), { mods: { pitch } }); s.animals.forEach((a, i) => place(a, -550, -200 + i * 70)); put(s, -400, 250, 500, 0); still(s, 120); return s.ball.x; }; assert(roll('snow') > roll('meadow') + 90, 'slides far');
    const slip = (kind, pitch) => { const s = begin(roster(3, 3, kind), { mods: { pitch } }), [a] = s.animals; place(a, 0, 0); a.vx = a.speed; put(s, 500, 300); still(s, 10, [{ ...NONE, x: -1 }]); return a.vx; }; assert(slip('sheep', 'snow') > slip('sheep', 'meadow') + 80 && slip('duck', 'snow') < slip('sheep', 'snow') - 40);
    const g = watch({ pitch: 'snow' }, 6, 6); assert(!g.news.has('rain')); line('Snow', 6, g);
  }
  { // orchard: the trees stand the same for both sides, everything bounces off, there is always a way round, apples make fast
    for (const mode of ['classic', 'each']) for (const n of [2, 3, 4, 5, 6, 7, 8]) { if (mode === 'each' ? n < 3 : n % 2) continue; const s = R.create({ roster: mode === 'each' ? solo(n) : roster(n / 2), random: rng(n), mods: { mode, pitch: 'orchard' } }); assert(s.trees.length > 1); for (const o of s.trees) { if (mode !== 'each') { assert(s.trees.some((p) => Math.hypot(p.x + o.x, p.y - o.y) < 1 || Math.hypot(p.x + o.x, p.y + o.y) < 1)); assert(Math.min(s.hw - Math.abs(o.x), s.hh - Math.abs(o.y)) - o.r > 95, 'room at the fence'); } else { assert(Math.sqrt((o.x / s.hw) ** 2 + (o.y / s.hh) ** 2) < 0.7); assert(s.doors.every((d) => Math.hypot(d.x - o.x, d.y - o.y) > 130)); } assert(s.trees.every((p) => p === o || Math.hypot(p.x - o.x, p.y - o.y) > 170) && s.animals.every((a) => Math.hypot(a.x - o.x, a.y - o.y) > a.r + o.r)); } }
    const s = begin(roster(3), { mods: { pitch: 'orchard' } }), [o] = s.trees, [a] = s.animals; s.animals.forEach((p, i) => place(p, 0, -200 + i * 70)); put(s, o.x + 150, o.y, -700, 0); const seen = []; still(s, 40, [], () => seen.push(...s.events)); assert(seen.some((e) => e.what === 'tree') && s.ball.vx > 0, 'bounces off a tree'); place(a, o.x - 120, o.y); put(s, 500, 300); still(s, 90, [{ ...NONE, x: 1 }]); assert(Math.hypot(a.x - o.x, a.y - o.y) > a.r + o.r - 2, 'nobody runs through a tree');
    s.apples = [{ x: 100, y: 0, z: 0, vz: 0, left: 5 }]; place(a, 40, 0); still(s, 30, [{ ...NONE, x: 1 }]); assert(a.zip > 2 && a.vx > a.speed * 1.1); s.clock = 0.05; s.score = [1, 1]; still(s, 60 * 60); assert(s.phase !== 'play' || !s.trees.some((o) => Math.abs(o.x) > s.hw - 95 || Math.abs(o.y) > s.hh - 95), 'no tree where the fences close in');
    for (const n of [2, 6, 8]) { const g = watch({ pitch: 'orchard' }, n, 6); assert(g.longest < 7.5 && g.events.munch > 5, brief(g)); line('Orchard', n, g); }
  }
};
const farmRules = () => {
  const base = R.create({ roster: roster(3), random: rng(1) }), of = (rule, mode = 'classic') => begin(mode === 'each' ? solo(4) : roster(3), { mods: { mode, rule } });
  assert(of('giant').ball.r > 28 && of('giant').gh > base.gh); assert(of('wide').gh > base.gh * 1.3 && of('wide', 'each').doors[0].w > E.DOOR + 9); assert(of('moonlight').night && !of('off').night); assert(of('fast').animals[0].speed > base.animals[0].speed * 1.15); const tiny = of('tiny').animals[0]; assert(tiny.r < 22 && tiny.kick > 1.2);
  const back = (rule) => { const s = of(rule); s.animals.forEach((a, i) => place(a, -300, -200 + i * 70)); put(s, 300, s.hh - 120, 0, 700); still(s, 30); return -s.ball.vy; }; assert(back('bouncy') > back('off') + 150, 'comes back faster');
  const seen = new Set(); let last = ''; for (let i = 0; i < 60; i++) { const k = E.draw({ mode: 'hot' }, Math.random, last); assert.notEqual(k, last); assert(k !== 'wide' && k !== 'off' && k !== 'surprise'); seen.add((last = k)); } assert.equal(seen.size, 5, 'a surprise draws them all, never the same twice');
  for (const rule of Object.keys(E.RULES).slice(2)) for (const n of [2, 8]) { const g = watch({ rule }, n, 6); assert(g.points > 2.5 && g.points < 26 && g.longest < 7.5, rule + brief(g)); line(E.RULES[rule].name, n, g); }
};
const news = () => {
  { // moles toss it, ducklings are never pushed or hurt, a bale rolls through twice, and all of them come in every match
    let s = begin(roster(3), { mods: { moles: true } }); R.announce(s, 'moles'); assert(s.moles.length >= 2); still(s, 60 * 3); const o = s.moles.find((x) => x.up > 0.9); s.animals.forEach((a, i) => place(a, -560, -200 + i * 70)); put(s, o.x + 60, o.y, -300, 0); const seen = []; still(s, 20, [], () => seen.push(...s.events.map((e) => e.type))); assert(seen.includes('mole') && Math.hypot(s.ball.vx, s.ball.vy) > 300); still(s, 60 * 20); assert(!s.now && !s.moles);
    s = begin(roster(3), { mods: { ducks: true } }); R.announce(s, 'ducks'); still(s, 60 * 5); const d = s.ducks.find((x) => Math.abs(x.y) < s.hh - 60), [a] = s.animals; put(s, 480, 300); place(a, d.x - 90, d.y); const before = s.ducks.map((x) => x.i); still(s, 40, [{ ...NONE, x: 1, tackle: true }]); assert.equal(s.ducks.length, before.length); assert(a.state !== 'tumble'); still(s, 60 * 15); assert(!s.now && !s.ducks);
    s = begin(roster(3), { mods: { hay: true } }); R.announce(s, 'hay'); let turns = 0, dir = s.tractor.dir; still(s, 60 * 16, [], () => { if (s.tractor && s.tractor.dir !== dir) { dir = s.tractor.dir; turns++; } }); assert(turns === 1 && !s.tractor && !s.now);
  }
  for (const [mode, seconds] of [['classic', 120], ['two', 120], ['hot', 120], ['each', 120], ['classic', 180]]) for (const surprises of [true, false]) { const mods = E.fit({ mode, moles: true, hay: true, ducks: true }), want = E.NEWS.filter((k) => mods[k]); for (let i = 0; i < 5; i++) { const g = watch(mods, 6, 1, { seconds, surprises, seed: i + 1 }); for (const k of want) assert(g.news.has(k), `${k} in every match: ${mode} ${seconds} ${[...g.news]}`); if (!surprises) assert.equal(g.news.size, want.length, 'the others are off'); } }
  { // extra help: a wider way into the goal, shorter tumbles, harder to rob
    const one = (help) => { const s = R.create({ roster: roster(3).map((p, i) => (i ? p : { ...p, help })), surprises: false, random: rng(3) }); still(s, 60); return s; }; const s = one(true), q = one(false); for (const x of [s, q]) { x.animals.slice(1).forEach((o, i) => place(o, -500, -250 + i * 90)); place(x.animals[0], 250, 0); put(x, 300, 0); } assert.equal(R.aim(s, s.animals[0], 0.6, 1).kind, 'shot'); assert.notEqual(R.aim(q, q.animals[0], 0.6, 1).kind, 'shot');
    let won = 0; const N = 40; for (let i = 0; i < N; i++) { const f = i % 2, who = roster(2).map((p) => ({ ...p, help: p.team === f })), x = match({ who, levels: who.map(() => 'medium'), seed: 900 + i }); won += x.score[f] > x.score[1 - f]; } assert(won / N > 0.55 && won / N < 0.92, 'helps, but does not decide: ' + won / N); console.log(`surprises: each of them in every match; extra help wins ${Math.round((won / N) * 100)}% of matches between equals`);
  }
};
/** Anything the lobby can end up with, picked at random: it must always play to the end. */
const mixed = (from) => {
  const N = 26, r = rng(9000 + +from), worst = { longest: 0 }; for (let i = 0; i < N; i++) {
    const raw = Object.fromEntries(L.MODS.map((m) => [m.id, m.choices ? m.choices[Math.floor(r() * m.choices.length)].value : r() < 0.5])); if (i < L.MIXES.length && from === '0') Object.assign(raw, E.NORMAL, L.MIXES[i].set); const mods = E.fit(raw), n = mods.mode === 'each' ? 3 + Math.floor(r() * 6) : 2 * (1 + Math.floor(r() * 4)), how = JSON.stringify(mods) + n;
    try { const g = watch(mods, n, 1, { seed: +from * 100 + i, seconds: mods.length, surprises: r() < 0.5, level: ['easy', 'medium', 'hard'] }); assert(g.longest < 10, 'pumpkin in one place for ' + g.longest); assert(g.longTime < 900, 'too long ' + g.longTime); if (g.longest > worst.longest) Object.assign(worst, { longest: g.longest, how }); } catch (e) { e.message += '\n' + how; throw e; }
  } console.log(`mixed ${from}: ${N} random combinations played to the end; pumpkin in one place at most ${worst.longest.toFixed(1)} s`);
};
/** A better computer must win in every way to play. */
const skill = (mode) => {
  for (const [a, b] of [['medium', 'easy'], ['hard', 'medium']]) for (const n of mode === 'each' ? [4] : [2, 6]) { const N = n === 2 ? 60 : 24; // more luck with two
    let won = 0; for (let i = 0; i < N; i++) { const f = i % 2, who = mode === 'each' ? solo(n) : roster(n / 2, n / 2, K), good = (k) => (mode === 'each' ? k % 2 === f : who[k].team === f), s = match({ who, levels: who.map((_, k) => (good(k) ? a : b)), seed: 700 + i, mods: { mode } }), top = Math.max(...s.score); won += who.some((p, k) => good(k) && s.score[mode === 'each' ? k : p.team] === top); }
    assert(won / N > 0.55, `${mode}: ${a} beats ${b} only ${won} of ${N}`); console.log(`${E.MODES[mode].name}, ${n} players: ${a} beats ${b} ${Math.round((won / N) * 100)}%`);
  }
};

/* ---------- balance ---------- */
/** N matches with random animals. Prints one line of JSON for balance() to add up. */
const sample = (n, N, from, level, opt) => {
  const r = rng(from), out = []; for (let i = 0; i < N; i++) { const who = roster(n).map((p) => ({ ...p, kind: K[Math.floor(r() * K.length)] })), s = match({ who, levels: who.map(() => level), seed: from * 7919 + i, ...JSON.parse(opt || '{}') }); out.push([...K.map((k) => who.filter((p) => p.kind === k && !p.team).length - who.filter((p) => p.kind === k && p.team).length), s.score[0], s.score[1]]); }
  process.stdout.write(JSON.stringify(out) + '\n');
};
/** How much one of each animal changes the chance to win, and the goals. */
const balance = async (N, sizes, level = 'medium', opt = '{}') => {
  const cores = Math.max(2, require('os').cpus().length - 1), jobs = sizes.flatMap((n) => Array.from({ length: cores }, (_, c) => [n, c])), all = new Map(sizes.map((n) => [n, []])); let next = 0;
  await Promise.all(Array.from({ length: cores }, async () => { while (next < jobs.length) { const [n, c] = jobs[next++]; all.get(n).push(...JSON.parse(await output(['sample', n, Math.ceil(N / cores), n * 100 + c + 1, level, opt]))); } }));
  for (const n of sizes) {
    const rows = all.get(n), fit = (y) => { const m = K.length, A = K.map((_, i) => K.map((_, j) => rows.reduce((q, x) => q + x[i] * x[j], 0) + 1)), v = K.map((_, i) => rows.reduce((q, x, k) => q + x[i] * y[k], 0)); for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k < m; k++) A[j][k] -= f * A[i][k]; v[j] -= f * v[i]; } return v.map((x, i) => x / A[i][i]); };
    const win = fit(rows.map((x) => (x.at(-2) > x.at(-1) ? 0.5 : -0.5))), goals = fit(rows.map((x) => x.at(-2) - x.at(-1))), left = rows.filter((x) => x.at(-2) > x.at(-1)).length, sign = (x, d) => (x >= 0 ? '+' : '') + x.toFixed(d);
    console.log(`${n} against ${n}, ${level}, ${rows.length} matches (give or take ${(100 / Math.sqrt((rows.length * n) / 1)).toFixed(1)}%): Foxes win ${((left / rows.length) * 100).toFixed(1)}%; ${K.map((k, i) => `${k} ${sign(win[i] * 100, 1)}% (${sign(goals[i], 2)})`).join(', ')}`);
  }
};
/** The default game must never change by accident: every step, compared with another copy of this folder, such as an older version. */
const same = (dir, n) => {
  const old = path.resolve(dir), games = [{ R, AI }, { R: require(old + '/rules.js'), AI: require(old + '/ai.js') }]; let steps = 0; n = +n;
  for (let i = 0; i < 12; i++) {
    const r = rng(i * 31 + n), who = roster(n).map((p) => ({ ...p, kind: R.CLASSIC[Math.floor(r() * 4)] })), level = ['easy', 'medium', 'hard'][i % 3], two = games.map((g) => { const q = rng(i + 1), s = g.R.create({ roster: who, random: q }); return { ...g, s, think: g.AI.brain(q) }; });
    while (two[0].s.phase !== 'over') { for (const g of two) { g.R.step(g.s, g.think(g.s, who.map(() => level))); if (g.s.phase === 'after') g.R.resume(g.s); } steps++; const [x, y] = two.map(({ s }) => [s.phase, s.clock, ...s.score, s.ball.x, s.ball.y, s.ball.z, s.ball.damage, ...s.animals.flatMap((a) => [a.x, a.y, a.face, a.state, a.wind])].join()); assert.equal(x, y, `match ${i}, step ${steps}`); }
  }
  console.log(`${n} against ${n}: the same as ${dir} in all ${steps} steps of 12 matches`);
};
const output = (args) => new Promise((done, fail) => { let text = ''; const p = spawn(process.execPath, [__filename, ...args.map(String)], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', (d) => { text += d; }); p.on('exit', (c) => (c ? fail(new Error(args.join(' '))) : done(text))); });
const parallel = async (jobs, cores = Math.max(2, require('os').cpus().length - 1)) => { const left = jobs.slice(); await Promise.all(Array.from({ length: cores }, async () => { while (left.length) await one(left.shift()); })); }, one = (args) => new Promise((done, fail) => spawn(process.execPath, [__filename, ...args.map(String)], { stdio: 'inherit' }).on('exit', (c) => (c ? fail(new Error(args.join(' '))) : done())));

module.exports = { match, roster };
if (require.main === module) (async () => {
  if (mode === 'sample') return sample(+a1, +a2, +a3, ...process.argv.slice(6));
  if (mode === 'balance') return balance(+a1 || 700, (a2 || '1,2,3,4').split(',').map(Number), a3, process.argv[6]);
  if (mode === 'same') return a2 ? same(a1, a2) : parallel([1, 2, 3, 4].map((n) => ['same', a1, n]));
  if (mode === 'browser') return require('./test-browser.js')(a1);
  if (mode) return { rules, matches, levels, mates, lobby, modes, skill, pitches, farmRules, news, mixed }[mode](a1);
  await parallel([['rules'], ['matches'], ['levels'], ['mates'], ['lobby'], ['modes'], ['pitches'], ['farmRules'], ['news'], ...[0, 1, 2, 3].map((k) => ['mixed', k]), ...['five', 'two', 'hot', 'shoot', 'each'].map((m) => ['skill', m])]); console.log('All good. Also run: node barnyard-football/test.js browser');
})().catch((e) => { console.error(e); process.exit(1); });
