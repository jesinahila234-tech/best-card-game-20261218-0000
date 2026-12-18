// main.js — Sporecrown's entry point: wires state, AI, rendering, input and sound
// into one duel loop, plus ?demo= states used to photograph the real game.
import { cardById } from './cards.js';
import {
  createGame, canPlay, playCard, attack, legalTargets, canAttack,
  discardForEnergy, endTurn, logLine,
} from './state.js';
import { planIntent, rivalStep } from './ai.js';
import { renderStage, spawnFloater } from './render.js';
import { attachKeyboard, fitStageToWindow } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';

const stage = document.getElementById('stage');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);

const ui = {
  screen: 'title', game: null, difficulty: 'keeper',
  selectedHand: null, attackerUid: null, targeting: null,
  discardMode: false, busy: false, help: false, toast: null,
  muted: false, shaking: new Set(), targetCursor: 0,
};

let toastTimer = null;
function toast(text) {
  ui.toast = text;
  render();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast = null; render(); }, 1900);
}

function render() { renderStage(stage, ui, handlers); }
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Turn logic events into sound, shake and floating numbers after a repaint.
function playEventFx(events) {
  for (const ev of events) {
    if (ev.type === 'summon') sfx.playCard(cardById(ui.game[ev.who].board.find((u) => u.uid === ev.uid)?.id || 'thornpup').suit);
    else if (ev.type === 'spell') sfx.spell(ev.suit);
    else if (ev.type === 'resonance') {
      sfx.resonance();
      spawnFloater(stage, `[data-hero="${ev.who}"]`, '✦ RESONANCE +1⚡', 'info');
    } else if (ev.type === 'attack') sfx.attack();
    else if (ev.type === 'damage') {
      sfx.hurt();
      const selector = ev.hero ? `[data-hero="${ev.who}"]` : `[data-uid="${ev.uid}"]`;
      spawnFloater(stage, selector, `-${ev.amount}`);
      if (!ev.hero) {
        const node = stage.querySelector(selector);
        if (node) { node.classList.add('shaking'); setTimeout(() => node.classList.remove('shaking'), 400); }
      }
    } else if (ev.type === 'heal' && ev.amount > 0) {
      sfx.heal();
      spawnFloater(stage, `[data-hero="${ev.who}"]`, `+${ev.amount} ♥`, 'heal');
    } else if (ev.type === 'death') {
      sfx.death();
      spawnFloater(stage, `[data-hero="${ev.who}"]`, `${ev.name} falls`, 'info');
    } else if (ev.type === 'freeze') sfx.freeze();
    else if (ev.type === 'advantage') {
      spawnFloater(stage, `[data-uid="${ev.uid}"]`, 'SUIT +2!', 'info');
    } else if (ev.type === 'buff') {
      spawnFloater(stage, `[data-uid="${ev.uid}"]`, `+${ev.amount}/+${ev.amount}`, 'heal');
    } else if (ev.type === 'refused') { sfx.refused(); toast(ev.why); }
  }
  if (ui.game?.winner === 'player') sfx.victory();
  if (ui.game?.winner === 'rival') sfx.defeat();
}

function clearSelection() {
  ui.selectedHand = null;
  ui.attackerUid = null;
  ui.targeting = null;
  ui.discardMode = false;
}

function startDuel() {
  ui.game = createGame({ seed: seed + Math.floor(Math.random() * 100000), difficulty: ui.difficulty });
  ui.screen = 'table';
  ui.busy = false;
  clearSelection();
  ui.game.intent = planIntent(ui.game);
  sfx.draw();
  render();
}

async function runRivalTurn() {
  const game = ui.game;
  ui.busy = true;
  clearSelection();
  endTurn(game, 'player'); // hands over, rival draws and refills
  render();
  await wait(650);
  let guard = 0;
  while (guard++ < 30 && !game.winner) {
    const events = rivalStep(game);
    if (!events) break;
    render();
    playEventFx(events);
    await wait(720);
  }
  if (!game.winner) {
    endTurn(game, 'rival'); // back to the player with a fresh draw
    game.intent = planIntent(game);
    sfx.turn();
    sfx.draw();
  }
  ui.busy = false;
  render();
}

const handlers = {
  onDifficulty(key) { ui.difficulty = key; sfx.draw(); render(); },
  onStart() { startDuel(); },
  onAgain() { startDuel(); },
  onTitle() { ui.screen = 'title'; ui.game = null; render(); },
  onMute() { ui.muted = !ui.muted; setMuted(ui.muted); render(); },
  onHelp() { ui.help = !ui.help; render(); },
  onCloseHelp() { ui.help = false; render(); },
  onCancel() { clearSelection(); render(); },
  onDiscardToggle() {
    if (ui.screen !== 'table' || ui.busy || ui.game.winner) return;
    if (ui.game.discardedThisTurn) { toast('Already composted a card this turn'); return; }
    ui.discardMode = !ui.discardMode;
    ui.targeting = null; ui.attackerUid = null;
    render();
  },
  onHand(index) {
    const game = ui.game;
    if (ui.screen !== 'table' || ui.busy || !game || game.winner) return;
    const held = game.player.hand[index];
    if (!held) return;
    if (ui.discardMode) {
      const events = discardForEnergy(game, 'player', index);
      ui.discardMode = false;
      render(); playEventFx(events);
      return;
    }
    const def = cardById(held.id);
    const check = canPlay(game, 'player', index);
    if (!check.ok) { sfx.refused(); toast(check.why); return; }
    if (def.type === 'spell' && def.target !== 'none') {
      ui.targeting = { handIndex: index, def };
      ui.selectedHand = index;
      ui.attackerUid = null;
      toast(def.target === 'allyUnit' ? 'Choose a friendly unit to bless' : 'Choose a target');
      render();
      return;
    }
    clearSelection();
    const events = playCard(game, 'player', index, null);
    game.intent = planIntent(game);
    render(); playEventFx(events);
  },
  onBoardSlot(slot) {
    const unit = ui.game?.player.board[slot];
    if (unit) handlers.onUnit('player', unit.uid);
  },
  onUnit(who, uid) {
    const game = ui.game;
    if (ui.screen !== 'table' || ui.busy || !game || game.winner) return;
    // Resolving a targeted spell?
    if (ui.targeting) {
      const { handIndex, def } = ui.targeting;
      const valid = (def.target === 'enemyUnit' && who === 'rival')
        || (def.target === 'any' && who === 'rival')
        || (def.target === 'allyUnit' && who === 'player');
      if (!valid) { toast('That is not a valid target'); return; }
      clearSelection();
      const events = playCard(game, 'player', handIndex, { kind: 'unit', who, uid });
      game.intent = planIntent(game);
      render(); playEventFx(events);
      return;
    }
    // Attacking with a chosen unit?
    if (ui.attackerUid && who === 'rival') {
      const attacker = ui.attackerUid;
      clearSelection();
      const events = attack(game, 'player', attacker, { kind: 'unit', who, uid });
      game.intent = planIntent(game);
      render(); playEventFx(events);
      return;
    }
    // Choosing an attacker?
    if (who === 'player') {
      if (!canAttack(game, 'player', uid)) {
        const unit = game.player.board.find((u) => u.uid === uid);
        toast(unit?.frozen ? 'Frozen — it cannot attack' : 'Not ready yet (attacks next turn)');
        sfx.refused();
        return;
      }
      ui.attackerUid = ui.attackerUid === uid ? null : uid;
      ui.targetCursor = 0;
      if (ui.attackerUid) toast('Choose a target — Guards first');
      render();
    }
  },
  onHero(who) {
    const game = ui.game;
    if (ui.busy || !game || game.winner) return;
    if (ui.targeting && who === 'rival') {
      const { handIndex } = ui.targeting;
      clearSelection();
      const events = playCard(game, 'player', handIndex, { kind: 'hero', who });
      game.intent = planIntent(game);
      render(); playEventFx(events);
      return;
    }
    if (ui.attackerUid && who === 'rival') {
      const attacker = ui.attackerUid;
      clearSelection();
      const events = attack(game, 'player', attacker, { kind: 'hero', who });
      game.intent = planIntent(game);
      render(); playEventFx(events);
    }
  },
  onCycleTarget(dir) {
    if (!ui.attackerUid) return;
    const targets = legalTargets(ui.game, 'player');
    ui.targetCursor = (ui.targetCursor + dir + targets.length) % targets.length;
    const t = targets[ui.targetCursor];
    toast(t.kind === 'hero' ? 'Target: rival hero (Enter)' : `Target: ${cardById(ui.game.rival.board.find((u) => u.uid === t.uid).id).name} (Enter)`);
  },
  onConfirm() {
    if (ui.screen === 'title') { startDuel(); return; }
    if (ui.game?.winner) { startDuel(); return; }
    if (ui.attackerUid) {
      const targets = legalTargets(ui.game, 'player');
      const t = targets[ui.targetCursor % targets.length];
      if (t.kind === 'hero') handlers.onHero('rival');
      else handlers.onUnit('rival', t.uid);
    }
  },
  onEndTurn() {
    if (ui.screen !== 'table' || ui.busy || !ui.game || ui.game.winner) return;
    runRivalTurn();
  },
};

// A rich mid-duel tableau built through the game's own state, for screenshots
// and for players who open ?demo=table. Nothing here is faked pixels.
function demoGame(winner = null) {
  const game = createGame({ seed: 20261218, difficulty: 'keeper' });
  const unit = (id, atk, hp, ready = true) => {
    const def = cardById(id);
    return { uid: Math.floor(Math.random() * 1e9), id, suit: def.suit, atk, hp, maxHp: def.hp, kw: [...def.kw], ready, frozen: false, justPlayed: false };
  };
  game.turn = 6;
  game.player.hp = 24; game.player.score = 14;
  game.rival.hp = 18; game.rival.score = 11;
  game.player.energy = 5; game.player.maxEnergy = 8;
  game.player.board = [unit('bramble-knight', 3, 4), unit('embercap-brute', 4, 2), unit('gloom-bat', 2, 2)];
  game.rival.board = [unit('glacier-tortoise', 2, 7), unit('thornpup', 3, 2), unit('starved-oracle', 2, 3)];
  game.player.hand = ['spark-volley', 'ashwing', 'spore-bloom', 'rime-sprite', 'void-rift']
    .map((id, i) => ({ uid: 9000 + i, id }));
  game.rival.hand = ['magma-elder', 'cinder-imp', 'deep-freeze', 'thornpup', 'pollen-pixie']
    .map((id, i) => ({ uid: 9500 + i, id }));
  game.player.deck = game.player.deck.slice(0, 11);
  game.rival.deck = game.rival.deck.slice(0, 12);
  game.player.discard = ['cinder-imp', 'deep-freeze', 'thornpup'];
  game.rival.discard = ['rime-sprite', 'spark-volley'];
  game.lastSuitThisTurn = 'ember';
  game.resonanceCount = 3;
  game.log = [
    'Maren, Grove Keeper plays Glacier Tortoise (2/7).',
    'Gloom Bat strikes Maren, Grove Keeper for 2.',
    'Resonance! Embercap Brute echoes the last ember card (+1 energy).',
    'Turn 6 — your move.',
  ];
  game.intent = planIntent(game);
  if (winner === 'player') { game.rival.hp = 0; game.winner = 'player'; game.phase = 'over'; }
  if (winner === 'rival') { game.player.hp = 0; game.winner = 'rival'; game.phase = 'over'; }
  return game;
}

const demo = params.get('demo');
if (demo === 'table' || demo === 'win' || demo === 'lose') {
  ui.game = demoGame(demo === 'table' ? null : demo === 'win' ? 'player' : 'rival');
  ui.screen = 'table';
} else if (demo === 'title') {
  ui.screen = 'title';
}
fitStageToWindow(stage);
attachKeyboard(handlers);
render();
