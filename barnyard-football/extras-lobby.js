/* What can be changed in the lobby (Modifications), and what is offered together. What each change does is in extras.js. */
(function (root) {
  'use strict';
  const E = typeof module !== 'undefined' ? require('./extras.js') : root.Farm.extras, { MODES, PITCHES, RULES, NORMAL, fits } = E, { max } = Math;
  const list = (all) => Object.entries(all).map(([value, { name }]) => ({ value, label: name }));
  const MODS = [
    { id: 'mode', label: 'Way to play', all: MODES, value: NORMAL.mode, choices: list(MODES) },
    { id: 'pitch', label: 'Pitch', all: PITCHES, value: NORMAL.pitch, choices: list(PITCHES) },
    { id: 'rule', label: 'Farm Rule', all: RULES, value: NORMAL.rule, choices: list(RULES) },
    { id: 'length', label: 'Match length', note: 'For matches with a clock', value: NORMAL.length, choices: [{ value: 120, label: '2 min' }, { value: 180, label: '3 min' }, { value: 300, label: '5 min' }] },
    { id: 'moles', label: 'Molehills', note: 'Moles that toss the pumpkin away', extra: true },
    { id: 'hay', label: 'Rolling hay', note: 'A bale rolls over the pitch, twice', extra: true },
    { id: 'ducks', label: 'Duckling parade', note: 'Mind the little ones', extra: true },
    { id: 'dances', label: 'Goal dances', note: 'Every animal celebrates its own way', extra: true },
  ];
  const MIXES = [
    { id: 'winter', label: 'Winter evening', note: 'Snow, moonlight and ducklings', set: { pitch: 'snow', rule: 'moonlight', ducks: true, dances: true } },
    { id: 'solo', label: 'Solo in the orchard', note: 'Everyone for themselves among the trees', set: { mode: 'each', pitch: 'orchard', ducks: true, dances: true } },
    { id: 'chaos', label: 'Big chaos', note: 'Two pumpkins, bouncy fences, moles and hay', set: { mode: 'two', rule: 'bouncy', moles: true, hay: true, dances: true } },
    { id: 'quick', label: 'Quick duel', note: 'A shoot-out with a giant pumpkin', set: { mode: 'shoot', rule: 'giant', dances: true } },
  ];
  /** The lobby only offers what goes together, and explains what is chosen. */
  const wire = (party) => {
    for (const m of party.modList) {
      const { all, choices } = MODS.find((x) => x.id === m.id); if (all) Object.defineProperty(m, 'note', { get: () => all[party.mods[m.id]].line });
      Object.defineProperty(m, 'choices', { get: () => (m.onOff ? choices || SWITCH : choices.filter((c) => c.value === party.mods[m.id] || fits(m.id, c.value, party.mods))) });
      if (m.id !== 'mode') m.when = (mods) => fits(m.id, mods[m.id] === m.value ? null : mods[m.id], mods);
    }
    /** "Surprise me": a way to play, somewhere, with a rule and two extras that all go together. */
    party.surprise = () => {
      const set = { ...NORMAL }, some = (id, list) => Cozy.pick(list.filter((v) => fits(id, v, set))); set.mode = some('mode', Object.keys(MODES).filter((k) => (MODES[k].min || 2) <= max(2, party.phones.people.length + party.bots)));
      set.pitch = some('pitch', Object.keys(PITCHES)); set.rule = some('rule', Object.keys(RULES).filter((k) => k !== 'off')); for (const m of Cozy.shuffle(MODS.filter((m) => m.extra && fits(m.id, true, set)), Math.random).slice(0, 2)) set[m.id] = true; party.mix(set);
    };
    Object.defineProperty(party, 'min', { get: () => MODES[party.mods.mode].min || 2 });
  };
  const SWITCH = [{ value: false, label: 'Off' }, { value: true, label: 'On' }];
  const api = { MODS, MIXES, wire };
  if (typeof module !== 'undefined') module.exports = api; else root.Farm = Object.assign(root.Farm || {}, { lobby: api });
})(typeof window === 'undefined' ? globalThis : window);
