// ai.js — the rival's brain: a readable, counterable opponent. It telegraphs its
// intent before your turn, trades with suit advantage, respects Guards, and goes
// for lethal when it smells it. Difficulty changes how sharply it plays.
import { cardById, SUITS } from './cards.js';
import { canPlay, playCard, attack, legalTargets, canAttack, discardForEnergy } from './state.js';

const unitValue = (u) => u.atk * 2 + u.hp + (u.kw.includes('guard') ? 2 : 0);

// What the rival plans to do next turn, shown to the player as an intent banner
// so every enemy move can be read and countered in advance.
export function planIntent(game) {
  const rival = game.rival;
  const nextEnergy = Math.min(8, 3 + game.turn); // energy it will have next round
  const playable = rival.hand
    .map((h) => cardById(h.id))
    .filter((d) => d.cost <= nextEnergy)
    .sort((a, b) => (b.cost - a.cost) || ((b.atk || 0) - (a.atk || 0)));
  const readyAtk = rival.board.reduce((sum, u) => sum + (u.frozen ? 0 : u.atk), 0);
  const guards = game.player.board.filter((u) => u.kw.includes('guard'));
  let strike;
  if (readyAtk >= game.player.hp && guards.length === 0) strike = 'go for the killing blow on your hero';
  else if (guards.length > 0) strike = `chew through your Guard (${cardById(guards[0].id).name})`;
  else if (game.player.board.length > 0) strike = 'hunt your weakest unit';
  else strike = 'strike your hero directly';
  const play = playable[0]
    ? `play ${playable[0].name} (${SUITS[playable[0].suit].glyph} ${playable[0].cost} energy)`
    : 'hold its cards and gather spores';
  return { text: `Rival intent: ${play}, then ${strike}.`, card: playable[0] || null, readyAtk };
}

// Pick the rival's best spell target, or null to hold the spell.
function spellTarget(game, def, difficulty) {
  const player = game.player;
  if (def.id === 'spark-volley') {
    if (player.hp <= 3) return { kind: 'hero', who: 'player' };
    const killable = player.board.filter((u) => u.hp <= 3).sort((a, b) => unitValue(b) - unitValue(a))[0];
    if (killable) return { kind: 'unit', who: 'player', uid: killable.uid };
    if (difficulty === 'sprout') return { kind: 'hero', who: 'player' };
    return null;
  }
  if (def.id === 'deep-freeze') {
    const threat = [...player.board].sort((a, b) => b.atk - a.atk)[0];
    return threat && threat.atk >= 3 ? { kind: 'unit', who: 'player', uid: threat.uid } : null;
  }
  if (def.id === 'spore-bloom') {
    const own = [...game.rival.board].sort((a, b) => unitValue(b) - unitValue(a))[0];
    return own ? { kind: 'unit', who: 'rival', uid: own.uid } : null;
  }
  if (def.id === 'void-rift') {
    return player.board.length >= 2 ? { kind: 'none' } : null;
  }
  return { kind: 'none' };
}

// One rival action (a card play, a compost, or an attack) as an events array,
// or null when the rival is done. The UI animates these one at a time.
export function rivalStep(game) {
  const difficulty = game.difficulty;
  const rng = game.rng;
  if (game.winner) return null;
  const options = game.rival.hand
    .map((h, i) => ({ i, def: cardById(h.id) }))
    .filter(({ i }) => canPlay(game, 'rival', i).ok)
    .map((o) => ({ ...o, target: o.def.type === 'spell' ? spellTarget(game, o.def, difficulty) : null }))
    .filter((o) => o.def.type === 'unit' || o.target);
  if (options.length > 0) {
    options.sort((a, b) => {
      const echoA = game.lastSuitThisTurn === a.def.suit ? 3 : 0;
      const echoB = game.lastSuitThisTurn === b.def.suit ? 3 : 0;
      const scoreA = a.def.cost + echoA + (difficulty === 'sprout' ? rng() * 4 : 0);
      const scoreB = b.def.cost + echoB + (difficulty === 'sprout' ? rng() * 4 : 0);
      return scoreB - scoreA;
    });
    const pick = options[0];
    return playCard(game, 'rival', pick.i, pick.target);
  }
  if (game.rival.hand.length >= 6 && difficulty !== 'sprout' && !game.discardedThisTurn) {
    const idx = game.rival.hand.findIndex((h) => cardById(h.id).cost > game.rival.maxEnergy + 2);
    if (idx >= 0) return discardForEnergy(game, 'rival', idx);
  }
  const attackers = game.rival.board.filter((u) => canAttack(game, 'rival', u.uid));
  if (attackers.length > 0) {
    const unit = attackers.sort((a, b) => b.atk - a.atk)[0];
    const target = chooseAttackTarget(game, unit, difficulty);
    if (!target) { unit.ready = false; return rivalStep(game); }
    return attack(game, 'rival', unit.uid, target);
  }
  return null;
}

// One full rival turn as a list of event batches (used by logic tests).
export function rivalTakeTurn(game) {
  const steps = [];
  let guard = 0;
  while (guard++ < 30) {
    const step = rivalStep(game);
    if (!step) break;
    steps.push(step);
  }
  return steps;
}

function chooseAttackTarget(game, unit, difficulty) {
  const targets = legalTargets(game, 'rival');
  const hero = targets.find((t) => t.kind === 'hero');
  const units = targets.filter((t) => t.kind === 'unit')
    .map((t) => ({ t, u: game.player.board.find((x) => x.uid === t.uid) }));
  // Lethal: everything to the face.
  if (hero && game.player.hp <= unit.atk) return hero;
  if (difficulty === 'sprout' && hero && game.rng() < 0.5) return hero;
  // Favourable trades: kill a unit and survive, preferring suit advantage.
  const trades = units
    .map(({ t, u }) => {
      const dealt = unit.atk + (SUITS[unit.suit].beats === u.suit ? 2 : 0);
      const kills = dealt >= u.hp;
      const survives = u.atk < unit.hp;
      return { t, u, score: (kills ? unitValue(u) : 0) + (survives ? 3 : -unitValue(unit) / 2) };
    })
    .sort((a, b) => b.score - a.score);
  if (trades.length > 0 && trades[0].score > 2) return trades[0].t;
  if (hero) return hero; // no good trade: pressure the hero
  return trades[0]?.t || null; // Guards leave no choice
}
