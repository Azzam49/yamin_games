/* Computer players in the modes of extras.js. Teams still use the brain in ai.js; here is what it does not know:
   two pumpkins, a hot one, the shoot-out, and everyone for themselves. */
(function (root) {
  'use strict';
  const { hypot, sin, cos, atan2, abs, min, max, PI, sign } = Math;

  /** A: ai.js, R: rules.js. */
  const make = (A, R) => {
    const { clamp, turnTo, WIND } = R, { meet, lane, openness, things, past, LEVELS } = A;

    /* ----- two pumpkins: somebody for each, and the one that is most dangerous is watched first ----- */
    const share = (s, team, levels, old) => {
      const sg = team ? -1 : 1, mine = s.animals.filter((a) => a.team === team), jobs = new Map(), time = (a, k) => (R.held(s, a) ? (s.balls[k].holder === a.i ? -3 : 99) : meet(s, a, 1, s.balls[k]).t + (levels[a.i] ? 0 : -0.15) - (old.jobs?.get(a.i)?.ball === k && old.jobs.get(a.i).job === 'ball' ? 0.3 : 0));
      const danger = s.balls.map((b) => { const h = b.holder >= 0 ? s.animals[b.holder] : null; return (h ? (h.team === team ? 1.2 : -0.5) : 0) + (b.x * sg) / s.hw; }), hot = danger[0] <= danger[1] ? 0 : 1, attack = s.balls.map((b) => b.holder >= 0 && s.animals[b.holder].team === team);
      if (mine.length === 1) { const a = mine[0], fear = levels[a.i] === 'hard' ? 0 : 0.45, k = time(a, 0) + clamp(danger[0], -1, 1) * fear <= time(a, 1) + clamp(danger[1], -1, 1) * fear ? 0 : 1; jobs.set(a.i, { job: 'ball', ball: k }); return { lead: a.i, attack: attack[k], jobs }; }
      let best = null; for (const a of mine) for (const o of mine) if (a !== o) { const t = time(a, 0) + time(o, 1); if (!best || t < best.t) best = { t, a, o }; }
      jobs.set(best.a.i, { job: 'ball', ball: 0 }); jobs.set(best.o.i, { job: 'ball', ball: 1 }); const rest = mine.filter((a) => a !== best.a && a !== best.o).sort((p, q) => p.x * sg - q.x * sg - (old.back === p.i ? 200 : 0) + (old.back === q.i ? 200 : 0)), [back] = rest;
      if (back) jobs.set(back.i, { job: 'back', ball: hot }); rest.slice(1).forEach((a) => jobs.set(a.i, { job: 'open', ball: attack[1 - hot] ? 1 - hot : hot, lane: a.y > 0 ? 1 : -1 }));
      return { lead: best.a.i, back: back?.i, attack: attack[0] || attack[1], jobs };
    };

    /* ----- hot pumpkin: away with it from the own half, and keep it in theirs ----- */
    const rid = (s, a, m, L, mates, foes, b, random) => {
      const other = things(s), all = other.length ? [...foes, ...other] : foes, sg = a.team ? -1 : 1, u = b.x * sg, near = min(...foes.map((o) => (o.state === 'tumble' ? 400 : hypot(o.x - b.x, o.y - b.y)))), off = (random() + random() - 1) * L.aim, late = b.damage > 0.6 + L.fuzz && random() < 0.5 + L.eyes * 0.5;
      if (u > s.hw * 0.12 && random() < L.eyes) return; // here it can stay: turn away from them and keep it
      if (u > s.hw * 0.3 && near > 95) return; if (u < 60 && !late && near > 190 && m.held < 1.2) return; // nobody near: walk it over
      let best = { v: -9 }; for (let k = -4; k <= 4; k++) { const w = (sg > 0 ? 0 : PI) + k * 0.3, far = 520 * s.size, x = clamp(b.x + cos(w) * far, -s.hw + 40, s.hw - 40), y = clamp(b.y + sin(w) * far, -s.hh + 40, s.hh - 40), v = lane(b.x, b.y, x, y, all) * 0.9 + (x * sg) / s.hw + openness(x, y, foes) * 0.5 + (random() - 0.5) * L.fuzz * 2; if (v > best.v) best = { v, x, y }; }
      let pass = null, top = 0.5; if (!late) for (const o of mates) { const d = hypot(o.x - b.x, o.y - b.y), v = lane(b.x, b.y, o.x, o.y, all) * (0.25 + 0.5 * openness(o.x, o.y, foes) + 0.6 * clamp((o.x * sg - max(u, 0)) / s.hw, -1, 0.6)); if (o.state !== 'tumble' && d > 110 && d < 700 * s.size && o.x * sg > 0 && v > top) { top = v; pass = o; } }
      m.kick = pass ? { p: 0.05, to: pass.i, off: off * 0.8, t: 0 } : { p: u < 0 ? 0.95 : 0.6, x: best.x, y: best.y, off, t: 0 };
    };

    const steer = (a, out, x, y, pace, stop = 45) => { const d = hypot(x - a.x, y - a.y), k = pace * clamp(d / stop, 0, 1); if (d > 5) { out.x = ((x - a.x) / d) * k; out.y = ((y - a.y) / d) * k; } };
    /** Turn, hold and let go: the same for everybody who kicks at a point. True while it is busy. */
    const kick = (a, b, m, out, dt, random, near = 0) => {
      const k = m.kick, w = atan2(k.y - b.y, k.x - b.x) + k.off; if (a.back) { if (k.back === undefined) k.back = cos(turnTo(a.face, w)) > -0.2 && near > 200 && random() < 0.8 ? 0.17 : 0; if (k.back > 0) { k.back -= dt; out.x = -cos(w); out.y = -sin(w); return; } }
      out.x = cos(w); out.y = sin(w); out.tap = k.t === 0; k.t += dt; out.hold = k.t < max(0.1, k.p * WIND); if (!out.hold) { m.kick = null; m.held = 0; }
    };

    /* ----- shoot-out ----- */
    const penalty = (s, a, L, m, out, dt, random) => {
      const h = s.shoot, [b] = s.balls, sg = h.team ? -1 : 1, g = s.animals[h.keeper]; if (m.turn !== h.n) Object.assign(m, { turn: h.n, wait: 0.5 + random() * 1.3, kick: null, held: 0, side: random() < 0.5 ? 1 : -1, react: 0.33 + L.react * (0.1 + random() * 0.3), guess: (random() - 0.5) * 2, dive: false, run: (random() - 0.5) * 150 });
      if (s.phase !== 'play') return;
      if (a.i === h.kicker) {
        if (h.kicked) return; if (m.kick) return kick(a, b, m, out, dt, random); m.wait -= dt; if (b.holder !== a.i) return steer(a, out, b.x, b.y, 0.8, 20); if (m.wait > 0) return steer(a, out, sg * h.line * 0.8, m.run, 0.55, 60);
        const open = random() < L.eyes ? (abs(g.y) < 8 ? m.side : -sign(g.y)) : m.side; m.kick = { p: 0.55 + random() * 0.4, x: sg * s.hw, y: open * s.gh * (0.62 + random() * 0.2), off: (random() + random() - 1) * L.aim * 0.55, t: 0 }; return;
      }
      if (a.i !== h.keeper) { if (random() < dt * 0.5) out.tap = true; return; }
      const x = sg * (s.hw - 58), flying = h.kicked && b.vx * sg > 60; if (!flying) return steer(a, out, x, clamp(b.y * 0.35, -s.gh * 0.5, s.gh * 0.5), L.pace * 0.8, 40);
      m.react -= dt; if (m.react > 0) return; const t = clamp((a.x - b.x) / (b.vx || 1), 0, 1.5), y = clamp(b.y + b.vy * t + m.guess * (1.25 - L.eyes) * 60, -s.gh - 10, s.gh + 10), d = y - a.y; out.x = 0; out.y = clamp(d / 24, -1, 1);
      if (!m.dive && abs(d) > a.speed * h.step * t * 0.85 + 26 && t < (abs(d) - 20) / 740 + 0.09 / max(L.eyes, 0.3)) { m.dive = true; out.y = sign(d); out.tackle = true; } // too far to run: dive, not too early
    };

    /* ----- everyone for themselves ----- */
    const alone = (s, a, L, m, out, dt, random, levels) => {
      const mine = s.doors[a.i], b = R.held(s, a) || s.balls[0], foes = s.animals.filter((o) => o !== a), other = things(s), all = other.length ? [...foes, ...other] : foes, to = (x, y, pace, stop) => steer(a, out, ...(other.length ? past(a, x, y, other) : [x, y]), pace, stop), home = hypot(b.x - mine.x, b.y - mine.y) || 1; m.think -= dt; const now = m.think <= 0; if (now) m.think = L.react * (0.7 + random() * 0.6);
      if (s.phase !== 'play') { m.kick = null; m.held = 0; m.way = undefined; m.job = ''; return; }
      if (b.holder === a.i) {
        m.held += dt; const near = min(...foes.map((o) => (o.state === 'tumble' ? 400 : hypot(o.x - b.x, o.y - b.y)))); if (m.kick) return kick(a, b, m, out, dt, random, near); const rich = s.score.reduce((p, q) => p + q, 0) / s.score.length;
        if (now || !m.aim) { // the door that is open, near and unguarded; those who are ahead are the better target
          let best = null; for (const d of s.doors) { if (d.i === a.i || d.shut > 0) continue; for (const k of [-0.5, 0, 0.5]) { const x = d.x - d.ny * d.w * k, y = d.y + d.nx * d.w * k, far = hypot(x - b.x, y - b.y), v = (0.15 + lane(b.x, b.y, x, y, all, 0.1)) * clamp(1.3 - far / (640 * s.size), 0.05, 1) + clamp((s.score[d.i] - rich) * 0.03, -0.12, 0.12) + (random() - 0.5) * L.fuzz * 1.4; if (!best || v > best.v) best = { v, x, y, far }; } } m.aim = best;
          if (best && m.held > 0.08 + L.wait * 0.7 && (best.v > (near < 110 ? 0.4 : 0.62) || m.held > 3.2)) { m.kick = { p: clamp(0.4 + best.far / 800, 0.5, 1), x: best.x, y: best.y, off: (random() + random() - 1) * L.aim, t: 0 }; return kick(a, b, m, out, dt, random, near); }
        }
        const goal = m.aim || { x: -mine.x, y: -mine.y }, way = atan2(goal.y - a.y, goal.x - a.x); if (now || m.way === undefined) { let best = -9; for (let k = -5; k <= 5; k++) { const w = way + k * 0.36, x = a.x + cos(w) * 110, y = a.y + sin(w) * 110; let v = cos(k * 0.36) - abs(turnTo(m.way ?? way, w)) * 0.16; for (const o of foes) if (o.state !== 'tumble') v -= max(0, 1 - hypot(o.x + o.vx * 0.2 - x, o.y + o.vy * 0.2 - y) / 130) * 1.4 * L.dodge; for (const o of other) v -= max(0, 1 - min(hypot(o.x - x, o.y - y), hypot(o.x - (a.x + x) / 2, o.y - (a.y + y) / 2)) / (o.r + a.r + 34)) * 2 * L.dodge; if ((x / (s.hw - 45)) ** 2 + (y / (s.hh - 45)) ** 2 > 1) v -= 0.7; if (v > best) { best = v; m.way = w; } } }
        const v = min(1, L.pace + 0.05); out.x = cos(m.way) * v; out.y = sin(m.way) * v; return;
      }
      m.held = 0; m.kick = null; m.aim = null; m.way = undefined; const holder = b.holder >= 0 ? s.animals[b.holder] : null;
      if (now && holder && a.rest <= 0 && a.state === 'run' && holder.safe <= 0 && holder.state === 'run') { const dx = holder.x + holder.vx * 0.16 - a.x, dy = holder.y + holder.vy * 0.16 - a.y, d = hypot(dx, dy); if (d > 45 && d < 190 && random() < L.tackle * (holder.hop && holder.hopRest <= 0 ? 1.1 - L.eyes : 1)) { const w = atan2(dy, dx) + (random() + random() - 1) * (0.42 + L.aim); out.x = cos(w); out.y = sin(w); out.tackle = true; return; } }
      const q = meet(s, a, L.eyes, b), open = mine.shut <= 0, danger = open && (home < 260 * s.size || (b.holder === -1 && (b.vx * mine.nx + b.vy * mine.ny) > 260 && home < 560 * s.size)); // is it coming for my door?
      if (now || !m.job) { let sooner = 0; for (const o of foes) if (meet(s, o, 1, b).t + 0.05 < q.t) sooner++; m.job = danger && q.t < (holder ? 0.3 : 0.8) ? 'ball' : sooner < (open ? 1 : 2) ? 'ball' : 'guard'; }
      if (m.job === 'ball') { const l = holder ? min(50, q.t * 150) / home : 0; return to(q.x + (mine.x - q.x) * l, q.y + (mine.y - q.y) * l, min(1, L.pace + 0.05), 18); }
      const far = open ? clamp(home * 0.16, 40, 80) : clamp(home * 0.4, 58, 260 * s.size), shot = b.holder === -1 && danger ? clamp(((a.x - b.x) * mine.nx + (a.y - b.y) * mine.ny) / max(60, b.vx * mine.nx + b.vy * mine.ny), 0, 1) * L.eyes : 0, tx = b.x + b.vx * shot, ty = b.y + b.vy * shot, l = hypot(tx - mine.x, ty - mine.y) || 1; to(mine.x + ((tx - mine.x) / l) * far, mine.y + ((ty - mine.y) / l) * far, danger ? 1 : L.pace, danger ? 14 : 30);
    };

    const memory = new WeakMap(), one = { shoot: penalty, each: alone };
    /** The whole field for the modes without two teams. */
    const think = (s, levels, dt, random, brain) => {
      let all = memory.get(brain); if (!all) memory.set(brain, (all = [])); return s.animals.map((a) => { if (!levels[a.i]) return null; const out = { x: 0, y: 0, hold: false, tap: false, tackle: false }; one[s.mode](s, a, LEVELS[levels[a.i]], (all[a.i] = all[a.i] || { think: random() * 0.3, held: 0 }), out, dt, random, levels); return out; });
    };
    return { share, rid, think, own: (s) => s.mode in one };
  };
  if (typeof module !== 'undefined') module.exports = { make }; else root.Farm = Object.assign(root.Farm || {}, { extrasAi: { make } });
})(typeof window === 'undefined' ? globalThis : window);
