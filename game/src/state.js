// state.js — pure duel logic for Sporecrown: turns, energy, resonance combos,
// combat with suit advantage, and win/loss. No DOM, so node can test it directly.
import { cardById, buildDeck, suitBonus } from './cards.js';

export const BOARD_MAX = 4;
export const HAND_MAX = 7;
export const ENERGY_CAP = 8;

let uidCounter = 1;
const nextUid = () => uidCounter++;

// Deterministic little RNG so ?seed= deals the same duel every load.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const DIFFICULTIES = {
  sprout: { label: 'Sprout', rivalHp: 26, rivalName: 'Pip the Sprout', blurb: 'A gentle first duel' },
  keeper: { label: 'Keeper', rivalHp: 30, rivalName: 'Maren, Grove Keeper', blurb: 'A fair fight' },
  elder:  { label: 'Elder',  rivalHp: 34, rivalName: 'The Eclipse Elder', blurb: 'Reads your hand, punishes greed' },
};

function makeSide(name, hp, deckIds) {
  return {
    name, hp, maxHp: hp,
    deck: deckIds, hand: [], board: [], discard: [],
    energy: 0, maxEnergy: 0, score: 0, fatigue: 0,
  };
}

export function createGame({ seed = 1, difficulty = 'keeper' } = {}) {
  uidCounter = 1;
  const rng = makeRng(seed);
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.keeper;
  const game = {
    rng, difficulty, turn: 1, phase: 'player', winner: null,
    player: makeSide('You, the Sporewarden', 30, buildDeck(rng)),
    rival: makeSide(diff.rivalName, diff.rivalHp, buildDeck(rng)),
    lastSuitThisTurn: null, resonanceCount: 0, discardedThisTurn: false,
    log: [], intent: null,
  };
  for (let i = 0; i < 5; i++) { drawCard(game, 'player'); drawCard(game, 'rival'); }
  startTurn(game, 'player');
  logLine(game, `Turn 1 — your move, Sporewarden.`);
  return game;
}

export function logLine(game, text) {
  game.log.push(text);
  if (game.log.length > 40) game.log.shift();
}

export function drawCard(game, who) {
  const side = game[who];
  if (side.deck.length === 0) {
    side.fatigue += 1;
    damageHero(game, who, side.fatigue, 'fatigue');
    return null;
  }
  const id = side.deck.pop();
  if (side.hand.length >= HAND_MAX) {
    side.discard.push(id);
    logLine(game, `${side.name}'s hand is full — ${cardById(id).name} is composted.`);
    return null;
  }
  const card = { uid: nextUid(), id };
  side.hand.push(card);
  return card;
}

export function startTurn(game, who) {
  const side = game[who];
  side.maxEnergy = Math.min(ENERGY_CAP, 3 + Math.floor((game.turn - 1) / 1) * 0 + energyForTurn(game.turn, who));
  side.energy = side.maxEnergy;
  for (const unit of side.board) {
    if (unit.frozen) { unit.frozen = false; unit.ready = false; }
    else unit.ready = true;
  }
  game.lastSuitThisTurn = null;
  game.discardedThisTurn = false;
  game.phase = who;
}

// Energy ramps 3,4,5,... up to 8 as rounds pass; the rival mirrors the player.
function energyForTurn(turn, who) {
  return Math.min(ENERGY_CAP - 3, Math.floor((turn - 1) / 1)) + (who === 'rival' ? 0 : 0);
}

export function damageHero(game, who, amount, source = '') {
  const side = game[who];
  side.hp -= amount;
  const other = who === 'player' ? 'rival' : 'player';
  if (source !== 'fatigue') game[other].score += amount;
  checkWinner(game);
  return amount;
}

export function healHero(game, who, amount) {
  const side = game[who];
  const healed = Math.min(amount, side.maxHp - side.hp);
  side.hp += healed;
  return healed;
}

export function checkWinner(game) {
  if (game.winner) return game.winner;
  if (game.rival.hp <= 0 && game.player.hp <= 0) game.winner = 'draw';
  else if (game.rival.hp <= 0) game.winner = 'player';
  else if (game.player.hp <= 0) game.winner = 'rival';
  if (game.winner) game.phase = 'over';
  return game.winner;
}

const otherSide = (who) => (who === 'player' ? 'rival' : 'player');

// Can this hand card be played right now? Returns {ok} or {ok:false, why}.
export function canPlay(game, who, handIndex) {
  const side = game[who];
  const held = side.hand[handIndex];
  if (!held) return { ok: false, why: 'No such card' };
  const def = cardById(held.id);
  if (game.winner) return { ok: false, why: 'The duel is over' };
  if (def.cost > side.energy) return { ok: false, why: `Needs ${def.cost} energy` };
  if (def.type === 'unit' && side.board.length >= BOARD_MAX) return { ok: false, why: 'Board is full (4)' };
  if (def.target === 'enemyUnit' && game[otherSide(who)].board.length === 0) return { ok: false, why: 'No enemy unit to freeze' };
  if (def.target === 'allyUnit' && side.board.length === 0) return { ok: false, why: 'No friendly unit to bless' };
  return { ok: true, def };
}

// Resonance: playing a card whose suit matches your previous card this turn
// refunds 1 energy and strengthens the card (+1/+1 unit, +1 spell damage/heal).
export function resonanceArmed(game, def) {
  return game.lastSuitThisTurn === def.suit;
}

// Play a hand card. target: {kind:'hero', who} | {kind:'unit', who, uid} | null.
// Returns an events array the UI animates: {type, ...}.
export function playCard(game, who, handIndex, target = null) {
  const check = canPlay(game, who, handIndex);
  if (!check.ok) return [{ type: 'refused', why: check.why }];
  const side = game[who];
  const foe = game[otherSide(who)];
  const held = side.hand[handIndex];
  const def = check.def;
  const events = [];
  const resonance = resonanceArmed(game, def);
  side.energy -= def.cost;
  side.hand.splice(handIndex, 1);
  game.lastSuitThisTurn = def.suit;
  if (resonance) {
    game.resonanceCount += 1;
    side.energy = Math.min(ENERGY_CAP + 2, side.energy + 1);
    events.push({ type: 'resonance', who, suit: def.suit });
    logLine(game, `Resonance! ${def.name} echoes the last ${def.suit} card (+1 energy).`);
  }
  if (def.type === 'unit') {
    const unit = {
      uid: held.uid, id: def.id, suit: def.suit,
      atk: def.atk + (resonance ? 1 : 0),
      hp: def.hp + (resonance ? 1 : 0),
      maxHp: def.hp + (resonance ? 1 : 0),
      kw: [...def.kw], ready: def.kw.includes('swift'), frozen: false, justPlayed: true,
    };
    side.board.push(unit);
    events.push({ type: 'summon', who, uid: unit.uid, name: def.name });
    logLine(game, `${side.name} plays ${def.name} (${unit.atk}/${unit.hp}).`);
    if (def.bloom) {
      const healed = healHero(game, who, def.bloom + (resonance ? 1 : 0));
      events.push({ type: 'heal', who, amount: healed });
    }
    if (def.draw) for (let i = 0; i < def.draw; i++) drawCard(game, who);
  } else {
    side.discard.push(def.id);
    events.push({ type: 'spell', who, name: def.name, suit: def.suit });
    logLine(game, `${side.name} casts ${def.name}.`);
    resolveSpell(game, who, def, target, resonance, events);
  }
  sweepDead(game, events);
  checkWinner(game);
  return events;
}

function resolveSpell(game, who, def, target, resonance, events) {
  const bonus = resonance ? 1 : 0;
  const foeWho = otherSide(who);
  if (def.id === 'spark-volley') {
    const amount = 3 + bonus;
    if (target?.kind === 'hero') {
      damageHero(game, target.who, amount);
      events.push({ type: 'damage', who: target.who, amount, hero: true });
    } else if (target?.kind === 'unit') {
      hurtUnit(game, target.who, target.uid, amount, events, who);
    }
  } else if (def.id === 'deep-freeze') {
    const unit = game[foeWho].board.find((u) => u.uid === target?.uid);
    if (unit) {
      unit.frozen = true; unit.ready = false;
      events.push({ type: 'freeze', who: foeWho, uid: unit.uid });
      logLine(game, `${cardById(unit.id).name} is frozen solid.`);
    }
    drawCard(game, who);
  } else if (def.id === 'spore-bloom') {
    const unit = game[who].board.find((u) => u.uid === target?.uid);
    if (unit) {
      unit.atk += 2 + bonus; unit.hp += 2 + bonus; unit.maxHp += 2 + bonus;
      events.push({ type: 'buff', who, uid: unit.uid, amount: 2 + bonus });
    }
  } else if (def.id === 'void-rift') {
    for (const unit of [...game[foeWho].board]) {
      hurtUnit(game, foeWho, unit.uid, 3 + bonus, events, who);
    }
  }
}

// Damage one unit; handles Spiky reflection and death sweeping later.
export function hurtUnit(game, who, uid, amount, events, sourceWho = null) {
  const unit = game[who].board.find((u) => u.uid === uid);
  if (!unit) return 0;
  unit.hp -= amount;
  events.push({ type: 'damage', who, uid, amount });
  if (sourceWho && unit.kw.includes('spiky') && amount > 0) {
    events.push({ type: 'spiky', who, uid });
  }
  return amount;
}

export function sweepDead(game, events = []) {
  for (const who of ['player', 'rival']) {
    const side = game[who];
    for (const unit of [...side.board]) {
      if (unit.hp <= 0) {
        side.board = side.board.filter((u) => u.uid !== unit.uid);
        side.discard.push(unit.id);
        events.push({ type: 'death', who, uid: unit.uid, name: cardById(unit.id).name });
        logLine(game, `${cardById(unit.id).name} crumbles into spores.`);
      }
    }
  }
  return events;
}

// Legal attack targets for a unit: Guards first, otherwise any enemy unit or the hero.
export function legalTargets(game, who) {
  const foeWho = otherSide(who);
  const guards = game[foeWho].board.filter((u) => u.kw.includes('guard'));
  const pool = guards.length > 0 ? guards : game[foeWho].board;
  const targets = pool.map((u) => ({ kind: 'unit', who: foeWho, uid: u.uid }));
  if (guards.length === 0) targets.push({ kind: 'hero', who: foeWho });
  return targets;
}

export function canAttack(game, who, uid) {
  const unit = game[who].board.find((u) => u.uid === uid);
  if (!unit || game.winner) return false;
  return unit.ready && !unit.frozen && unit.atk > 0;
}

// One unit attacks a target. Suit advantage adds +2; defenders strike back.
export function attack(game, who, uid, target) {
  const events = [];
  if (!canAttack(game, who, uid)) return [{ type: 'refused', why: 'That unit cannot attack' }];
  const legal = legalTargets(game, who);
  const isLegal = legal.some((t) => t.kind === target.kind && t.who === target.who && t.uid === target.uid);
  if (!isLegal) return [{ type: 'refused', why: 'A Guard blocks that path' }];
  const attacker = game[who].board.find((u) => u.uid === uid);
  attacker.ready = false;
  events.push({ type: 'attack', who, uid, target });
  if (target.kind === 'hero') {
    damageHero(game, target.who, attacker.atk);
    events.push({ type: 'damage', who: target.who, amount: attacker.atk, hero: true });
    logLine(game, `${cardById(attacker.id).name} strikes ${game[target.who].name} for ${attacker.atk}.`);
    if (attacker.kw.includes('drain')) {
      const healed = healHero(game, who, attacker.atk);
      events.push({ type: 'heal', who, amount: healed });
    }
  } else {
    const defender = game[target.who].board.find((u) => u.uid === target.uid);
    const bonus = suitBonus(attacker.suit, defender.suit);
    const dealt = attacker.atk + bonus;
    if (bonus > 0) events.push({ type: 'advantage', who, uid, amount: bonus });
    hurtUnit(game, target.who, defender.uid, dealt, events, who);
    logLine(game, `${cardById(attacker.id).name} hits ${cardById(defender.id).name} for ${dealt}${bonus ? ' (suit advantage +2)' : ''}.`);
    if (attacker.kw.includes('drain')) {
      const healed = healHero(game, who, dealt);
      events.push({ type: 'heal', who, amount: healed });
    }
    // Defender strikes back, plus Spiky thorns.
    const backBonus = suitBonus(defender.suit, attacker.suit);
    hurtUnit(game, who, attacker.uid, defender.atk + backBonus, events, target.who);
    if (defender.kw.includes('spiky')) hurtUnit(game, who, attacker.uid, 1, events, target.who);
  }
  sweepDead(game, events);
  checkWinner(game);
  return events;
}

// Discard one hand card for +1 energy, once per turn: the hand-management lever.
export function discardForEnergy(game, who, handIndex) {
  const side = game[who];
  if (game.discardedThisTurn || !side.hand[handIndex]) {
    return [{ type: 'refused', why: 'Already composted a card this turn' }];
  }
  const [held] = side.hand.splice(handIndex, 1);
  side.discard.push(held.id);
  side.energy += 1;
  game.discardedThisTurn = true;
  logLine(game, `${side.name} composts ${cardById(held.id).name} for +1 energy.`);
  return [{ type: 'discard', who, name: cardById(held.id).name }];
}

// End the current side's turn and hand over, drawing for the next side.
export function endTurn(game, who) {
  for (const unit of game[who].board) unit.justPlayed = false;
  const next = otherSide(who);
  if (next === 'player') game.turn += 1;
  drawCard(game, next);
  startTurn(game, next);
  logLine(game, next === 'player' ? `Turn ${game.turn} — your move.` : `${game.rival.name} takes the turn.`);
  checkWinner(game);
}
