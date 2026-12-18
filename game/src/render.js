// render.js — paints Sporecrown into the DOM: title screen, the duel table with
// both hands and boards, big readable cards, intent banner, and win/loss flourishes.
import { SUITS, SUIT_ORDER, cardById } from './cards.js';
import { canPlay, canAttack, legalTargets, DIFFICULTIES } from './state.js';

const el = (tag, cls, html) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  return node;
};

// Original drawn art: six mushroom-creature silhouettes, recoloured per suit.
export function mushroomArt(def) {
  const suit = SUITS[def.suit];
  const spots = [[38, 26], [66, 18], [88, 30], [52, 36], [76, 40]]
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${4 + (i % 3)}" fill="#fff7e0" opacity=".85"/>`).join('');
  const caps = [
    `<path d="M14 44 Q64 2 114 44 Q64 56 14 44Z" fill="${suit.color}"/>`,
    `<path d="M20 46 Q30 8 64 8 Q98 8 108 46 Q64 56 20 46Z" fill="${suit.color}"/>`,
    `<path d="M10 40 Q64 -6 118 40 L104 50 Q64 40 24 50Z" fill="${suit.color}"/>`,
    `<path d="M26 48 L40 14 Q64 4 88 14 L102 48 Q64 58 26 48Z" fill="${suit.color}"/>`,
    `<circle cx="64" cy="34" r="26" fill="${suit.color}"/><path d="M64 8 L72 30 L96 30 L76 44 L84 66 L64 52 L44 66 L52 44 L32 30 L56 30Z" fill="#fff7e0" opacity=".9"/>`,
    `<path d="M30 46 Q34 16 64 14 Q94 16 98 46 Q64 54 30 46Z" fill="${suit.color}"/><circle cx="64" cy="12" r="7" fill="${suit.color}"/>`,
  ];
  const eyes = def.type === 'spell' ? '' :
    `<circle cx="54" cy="62" r="4.5" fill="#201409"/><circle cx="74" cy="62" r="4.5" fill="#201409"/>
     <path d="M56 74 Q64 80 72 74" stroke="#201409" stroke-width="3" fill="none" stroke-linecap="round"/>
     <circle cx="44" cy="70" r="5" fill="#ffb4a2" opacity=".8"/><circle cx="84" cy="70" r="5" fill="#ffb4a2" opacity=".8"/>`;
  return `<svg viewBox="0 0 128 84" preserveAspectRatio="xMidYMid meet">
    <rect width="128" height="84" fill="${suit.dark}"/>
    <circle cx="18" cy="14" r="2" fill="#fff" opacity=".8"/><circle cx="110" cy="10" r="2.4" fill="#fff" opacity=".7"/>
    <circle cx="96" cy="24" r="1.6" fill="#fff" opacity=".8"/><circle cx="30" cy="30" r="1.6" fill="#fff" opacity=".6"/>
    <ellipse cx="64" cy="86" rx="72" ry="20" fill="#0e2416"/>
    <path d="M50 84 L54 48 Q64 42 74 48 L78 84Z" fill="#f7ead0"/>
    ${caps[def.art % caps.length]}${def.type === 'spell' ? '' : spots}${eyes}
    <text x="116" y="78" font-size="19" font-weight="900" fill="${suit.color}">${suit.glyph}</text>
  </svg>`;
}

function heroPortrait(suitKey) {
  const suit = SUITS[suitKey];
  return `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#12261a"/>
    <path d="M8 30 Q32 2 56 30 Q32 38 8 30Z" fill="${suit.color}"/>
    <circle cx="24" cy="20" r="4" fill="#fff7e0"/><circle cx="42" cy="16" r="3" fill="#fff7e0"/>
    <path d="M24 58 L27 34 Q32 31 37 34 L40 58Z" fill="#f7ead0"/>
    <circle cx="28" cy="43" r="2.6" fill="#201409"/><circle cx="36" cy="43" r="2.6" fill="#201409"/>
    <path d="M28 50 Q32 53 36 50" stroke="#201409" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
}

// One card face. opts: {unit} for board stats, {keyHint}, extra classes.
export function cardElement(def, opts = {}) {
  const suit = SUITS[def.suit];
  const card = el('div', `card suit-${def.suit} ${opts.cls || ''}`);
  if (opts.uid !== undefined) card.dataset.uid = opts.uid;
  const atk = opts.unit ? opts.unit.atk : def.atk;
  const hp = opts.unit ? opts.unit.hp : def.hp;
  const kw = (opts.unit ? opts.unit.kw : def.kw) || [];
  card.innerHTML = `
    <div class="cost" title="Energy cost">${def.cost}</div>
    <div class="suit-glyph" title="${suit.name} suit">${suit.glyph}</div>
    <div class="art">${mushroomArt(def)}</div>
    ${kw.length ? `<div class="kw-row">${kw.map((k) => `<span class="kw">${k}</span>`).join('')}</div>` : ''}
    <div class="cname">${def.name}</div>
    <div class="ctext">${def.text}</div>
    ${def.type === 'unit'
      ? `<div class="stats"><span class="atk">⚔ ${atk}</span><span class="hp ${opts.unit && hp < opts.unit.maxHp ? 'hurt' : ''}">♥ ${hp}</span></div>`
      : `<div class="spell-tag">✦ SPELL ✦</div>`}
    ${opts.keyHint ? `<div class="key-hint">${opts.keyHint}</div>` : ''}`;
  return card;
}

function heroChip(game, who, ui, handlers) {
  const side = game[who];
  const chip = el('div', 'chip hero-chip');
  chip.dataset.hero = who;
  const targetingHero = ui.targeting && legalTargets(game, 'player')
    .some((t) => t.kind === 'hero' && t.who === who);
  const spellHero = ui.targeting?.def?.target === 'any' && who === 'rival';
  if (targetingHero || spellHero) {
    chip.classList.add('targetable');
    chip.onclick = () => handlers.onHero(who);
  }
  chip.innerHTML = `
    <div class="portrait">${heroPortrait(who === 'player' ? 'thorn' : 'void')}</div>
    <div><div class="who">${side.name}</div>
    <div class="hp-big">♥ ${side.hp}<small> / ${side.maxHp}</small></div></div>`;
  return chip;
}

function piles(side) {
  const wrap = el('div', 'piles');
  wrap.innerHTML = `
    <div class="pile deck"><b>${side.deck.length}</b><span>DECK</span></div>
    <div class="pile"><b>${side.discard.length}</b><span>COMPOST</span></div>`;
  return wrap;
}

function boardRow(game, who, ui, handlers) {
  const row = el('div', 'board-row');
  const side = game[who];
  const legal = ui.attackerUid ? legalTargets(game, 'player') : [];
  side.board.forEach((unit, i) => {
    const def = cardById(unit.id);
    const classes = [];
    if (who === 'player' && !ui.busy && canAttack(game, 'player', unit.uid) && !ui.targeting) classes.push('ready');
    if (who === 'player' && !unit.ready && !unit.frozen) classes.push('sleeping');
    if (unit.frozen) classes.push('frozen');
    if (ui.attackerUid === unit.uid) classes.push('attacker');
    if (legal.some((t) => t.kind === 'unit' && t.uid === unit.uid)) classes.push('targetable');
    if (ui.targeting && ui.targeting.def.target === 'enemyUnit' && who === 'rival') classes.push('targetable');
    if (ui.targeting && ui.targeting.def.target === 'any' && who === 'rival') classes.push('targetable');
    if (ui.targeting && ui.targeting.def.target === 'allyUnit' && who === 'player') classes.push('ally-target');
    if (ui.shaking?.has(unit.uid)) classes.push('shaking');
    const card = cardElement(def, {
      unit, uid: unit.uid, cls: classes.join(' '),
      keyHint: who === 'player' ? 'ZXCV'[i] : null,
    });
    card.style.animationDelay = `${i * 60}ms`;
    card.onclick = () => handlers.onUnit(who, unit.uid);
    row.appendChild(card);
  });
  for (let i = side.board.length; i < 4; i++) row.appendChild(el('div', 'slot-empty', '🍄'));
  return row;
}

function cycleLegend() {
  const parts = SUIT_ORDER.map((key) => {
    const s = SUITS[key];
    return `<b style="background:${s.color}" title="${s.name}">${s.glyph}</b>`;
  });
  return `<span class="cycle">SUITS ${parts.join(' &gt; ')} &gt; ${parts[0]}</span><span>+2 DMG</span>`;
}

function renderTable(stage, ui, handlers) {
  const game = ui.game;
  const table = el('div', 'table');

  const top = el('div', 'topbar');
  top.appendChild(heroChip(game, 'rival', ui, handlers));
  const intent = el('div', 'intent');
  intent.textContent = ui.busy
    ? `${game.rival.name} is plotting…`
    : game.intent?.text || 'Your move — chain two cards of one suit for Resonance.';
  top.appendChild(intent);
  const score = el('div', 'chip score-chip');
  score.innerHTML = `<b>TURN ${game.turn}</b><span>SCORE ${game.player.score} · RIVAL ${game.rival.score}</span>`;
  top.appendChild(score);
  table.appendChild(top);

  const oppRow = el('div', 'opp-row');
  oppRow.appendChild(el('div', 'row-label', 'RIVAL HAND'));
  const oppHand = el('div', 'opp-hand');
  game.rival.hand.forEach((_, i) => {
    const back = el('div', 'card-back');
    back.style.animationDelay = `${i * 70}ms`;
    back.title = 'A hidden rival card';
    oppHand.appendChild(back);
  });
  if (game.rival.hand.length === 0) oppHand.appendChild(el('div', 'hints', '(rival hand empty)'));
  oppRow.appendChild(oppHand);
  oppRow.appendChild(piles(game.rival));
  table.appendChild(oppRow);

  table.appendChild(boardRow(game, 'rival', ui, handlers));

  const mid = el('div', 'midline');
  mid.innerHTML = cycleLegend();
  const armed = game.lastSuitThisTurn;
  const meter = el('div', `resonance-meter ${armed ? 'lit' : ''}`);
  meter.textContent = armed
    ? `✦ RESONANCE ARMED: another ${SUITS[armed].glyph} ${SUITS[armed].name} card = +1⚡ & +1/+1`
    : '✦ Resonance: chain two cards of one suit in a turn';
  mid.appendChild(meter);
  table.appendChild(mid);

  table.appendChild(boardRow(game, 'player', ui, handlers));

  const bottom = el('div', 'bottom');
  const panel = el('div', 'player-panel');
  panel.appendChild(heroChip(game, 'player', ui, handlers));
  const energy = el('div', 'chip energy-row');
  const orbs = [];
  for (let i = 0; i < game.player.maxEnergy; i++) {
    orbs.push(`<span class="orb ${i < game.player.energy ? '' : 'spent'}"></span>`);
  }
  energy.innerHTML = `${orbs.join('')}<b>⚡ ${game.player.energy}/${game.player.maxEnergy}</b>`;
  panel.appendChild(energy);
  panel.appendChild(piles(game.player));
  bottom.appendChild(panel);

  const hand = el('div', 'hand');
  game.player.hand.forEach((held, i) => {
    const def = cardById(held.id);
    const playable = !ui.busy && canPlay(game, 'player', i).ok;
    const classes = [playable ? 'playable' : 'unplayable'];
    if (ui.selectedHand === i) classes.push('selected');
    if (playable && game.lastSuitThisTurn === def.suit) classes.push('resonant');
    const card = cardElement(def, { uid: held.uid, cls: classes.join(' '), keyHint: String(i + 1) });
    card.style.animationDelay = `${i * 60}ms`;
    card.onclick = () => handlers.onHand(i);
    hand.appendChild(card);
  });
  if (game.player.hand.length === 0) hand.appendChild(el('div', 'hints', 'Hand empty — end the turn to draw.'));
  bottom.appendChild(hand);

  const side = el('div', 'side-panel');
  const endBtn = el('button', 'btn', ui.busy ? 'RIVAL TURN…' : 'END TURN ⏎');
  endBtn.disabled = ui.busy || !!game.winner;
  endBtn.onclick = handlers.onEndTurn;
  side.appendChild(endBtn);
  const rowBtns = el('div');
  rowBtns.style.display = 'flex'; rowBtns.style.gap = '8px';
  const discardBtn = el('button', `btn ghost ${ui.discardMode ? 'on' : ''}`,
    ui.discardMode ? 'PICK A CARD TO COMPOST' : '♻ Compost +1⚡ (D)');
  discardBtn.style.flex = '1';
  discardBtn.disabled = ui.busy || game.discardedThisTurn;
  discardBtn.onclick = handlers.onDiscardToggle;
  const muteBtn = el('button', 'btn ghost', ui.muted ? '🔇' : '🔊');
  muteBtn.title = 'Mute (M)';
  muteBtn.onclick = handlers.onMute;
  const helpBtn = el('button', 'btn ghost', '?');
  helpBtn.title = 'How to play (H)';
  helpBtn.onclick = handlers.onHelp;
  rowBtns.append(discardBtn, muteBtn, helpBtn);
  side.appendChild(rowBtns);
  const log = el('div', 'chip log');
  log.innerHTML = game.log.slice(-4).map((line) => `<div>${line}</div>`).join('');
  side.appendChild(log);
  side.appendChild(el('div', 'hints',
    'Click / 1–7 play card · Z X C V pick attacker, then click target<br>Space end turn · D compost · M mute · H help'));
  bottom.appendChild(side);
  table.appendChild(bottom);
  stage.appendChild(table);
}

function renderTitle(stage, ui, handlers) {
  const screen = el('div', 'title-screen');
  const left = el('div', 'title-left');
  left.innerHTML = `
    <div class="game-logo">SPORE<br>CROWN</div>
    <div class="game-tagline">A mushroom card duel. Chain suits for <b>Resonance</b>,
      read the rival's <b>intent</b>, and crown your grove.</div>`;
  const diffRow = el('div', 'diff-row');
  for (const [key, diff] of Object.entries(DIFFICULTIES)) {
    const btn = el('button', `diff-btn ${ui.difficulty === key ? 'picked' : ''}`,
      `<b>${diff.label}</b><span>${diff.rivalName} · ♥ ${diff.rivalHp}<br>${diff.blurb}</span>`);
    btn.onclick = () => handlers.onDifficulty(key);
    diffRow.appendChild(btn);
  }
  left.appendChild(diffRow);
  const start = el('button', 'btn start-btn', '▶ START DUEL');
  start.onclick = handlers.onStart;
  left.appendChild(start);
  left.appendChild(el('div', 'title-keys',
    `<b>1–7</b> play a card &nbsp; <b>Z X C V</b> choose attacker &nbsp; <b>Space</b> end turn<br>
     <b>D</b> compost a card for +1⚡ &nbsp; <b>M</b> mute &nbsp; <b>H</b> help &nbsp; Mouse works everywhere too.`));
  screen.appendChild(left);

  const right = el('div', 'title-right');
  const showcase = el('div', 'showcase');
  for (const id of ['magma-elder', 'winter-matriarch', 'bramble-knight', 'eclipse-sovereign']) {
    showcase.appendChild(cardElement(cardById(id)));
  }
  right.appendChild(showcase);
  const howto = el('div', 'chip howto');
  howto.innerHTML = `<h3>HOW TO PLAY</h3>
    Spend <b>⚡ energy</b> to play units and spells. Units attack next turn (Swift ones now);
    <b>Guard</b> units must be fought first.<br>
    Suits beat suits for <b>+2 damage</b>: ● Ember &gt; ▲ Thorn &gt; ★ Void &gt; ◆ Frost &gt; ●.<br>
    Play two cards of one suit in a turn to trigger <b>Resonance</b> (+1⚡, +1/+1).
    The banner telegraphs the rival's next move — <b>counter it</b>. First hero to ♥ 0 loses the crown.`;
  right.appendChild(howto);
  screen.appendChild(right);
  const footer = el('div', 'title-footer');
  SUIT_ORDER.forEach((key, i) => {
    const suit = SUITS[key];
    const chip = el('div', 'suit-chip', `${suit.glyph} ${suit.name}<span>beats ${SUITS[suit.beats].glyph} ${SUITS[suit.beats].name} for +2 damage</span>`);
    chip.style.background = `linear-gradient(180deg, ${suit.color}, ${suit.dark})`;
    chip.style.color = '#fff';
    footer.appendChild(chip);
    if (i < SUIT_ORDER.length - 1) footer.appendChild(el('div', 'beats', '›'));
  });
  screen.appendChild(footer);
  stage.appendChild(screen);
}

function renderOverlay(stage, ui, handlers) {
  const game = ui.game;
  const won = game.winner === 'player';
  const overlay = el('div', `overlay ${won ? 'win' : 'lose'}`);
  if (won) {
    const colors = ['#a3e635', '#facc15', '#ff7a3c', '#4cc9f0', '#c77dff', '#7ed957'];
    for (let i = 0; i < 46; i++) {
      const bit = el('div', 'confetti');
      bit.style.left = `${(i * 173) % 1240 + 20}px`;
      bit.style.top = `${-30 - (i % 7) * 26}px`;
      bit.style.background = colors[i % colors.length];
      bit.style.animationDelay = `${(i % 12) * 0.14}s`;
      overlay.appendChild(bit);
    }
  }
  overlay.appendChild(el('div', 'verdict', won ? '👑 VICTORY!' : '💀 DEFEAT'));
  overlay.appendChild(el('div', 'verdict-sub', won
    ? `The grove crowns you, Sporewarden. ${game.rival.name} composts gracefully.`
    : `${game.rival.name} keeps the crown… this time. The spores remember.`));
  const stats = el('div', 'final-stats');
  stats.innerHTML = `
    <div class="chip"><b>♥ ${Math.max(0, game.player.hp)} — ${Math.max(0, game.rival.hp)}</b><span>FINAL LIFE</span></div>
    <div class="chip"><b>${game.turn}</b><span>TURNS</span></div>
    <div class="chip"><b>${game.player.score}</b><span>SCORE</span></div>
    <div class="chip"><b>✦ ${game.resonanceCount}</b><span>RESONANCES</span></div>`;
  overlay.appendChild(stats);
  const again = el('button', 'btn start-btn', '↻ PLAY AGAIN');
  again.onclick = handlers.onAgain;
  overlay.appendChild(again);
  const title = el('button', 'btn ghost', 'Back to title');
  title.onclick = handlers.onTitle;
  overlay.appendChild(title);
  stage.appendChild(overlay);
}

function renderHelp(stage, handlers) {
  const wrap = el('div', 'help-overlay');
  const card = el('div', 'chip help-card');
  card.innerHTML = `<h2>🍄 How Sporecrown works</h2>
    <p><b>Goal:</b> bring the rival hero from ♥ 30 to 0 before they do the same to you.</p>
    <p><b>Energy ⚡</b> refills and grows each round (3 → 8). Units need a turn to ready up unless
    <b>Swift</b>; <b>Guard</b> must be attacked first; <b>Spiky</b> reflects 1; <b>Drain</b> heals its hero;
    <b>Bloom</b> heals when played.</p>
    <p><b>Suit advantage +2 damage:</b> ● Ember beats ▲ Thorn beats ★ Void beats ◆ Frost beats ● Ember.
    Colour and shape both mark the suit.</p>
    <p><b>Resonance:</b> your second card of the same suit in one turn refunds 1⚡ and gains +1/+1
    (spells hit/heal 1 harder). Watch the meter under the board.</p>
    <p><b>Intent:</b> the amber banner announces the rival's next play and strike — freeze, guard or race it.</p>
    <p><b>Compost (D):</b> once per turn, discard a hand card for +1⚡. Hand limit 7; an empty deck bites (fatigue).</p>
    <p><b>Keys:</b> 1–7 play card · Z X C V attacker · ←/→ + Enter pick target · Space end turn · Esc cancel · M mute.</p>`;
  const close = el('button', 'btn', 'Back to the duel');
  close.style.marginTop = '14px';
  close.onclick = handlers.onCloseHelp;
  card.appendChild(close);
  wrap.appendChild(card);
  wrap.onclick = (e) => { if (e.target === wrap) handlers.onCloseHelp(); };
  stage.appendChild(wrap);
}

// Full repaint of the stage from UI state; cheap at this size and always in sync.
export function renderStage(stage, ui, handlers) {
  stage.innerHTML = '';
  for (let i = 0; i < 26; i++) {
    const spore = el('div', 'spore');
    const size = 5 + (i * 37) % 13;
    spore.style.width = spore.style.height = `${size}px`;
    spore.style.left = `${(i * 211) % 1240 + 16}px`;
    spore.style.top = `${(i * 149) % 740 + 20}px`;
    spore.style.animationDelay = `${(i % 9) * 0.8}s`;
    stage.appendChild(spore);
  }
  if (ui.screen === 'title') renderTitle(stage, ui, handlers);
  else {
    renderTable(stage, ui, handlers);
    if (ui.game.winner) renderOverlay(stage, ui, handlers);
  }
  if (ui.help) renderHelp(stage, handlers);
  if (ui.toast) stage.appendChild(el('div', 'toast', ui.toast));
  const status = document.getElementById('status');
  if (status && ui.game) {
    status.textContent = `Turn ${ui.game.turn}. Your life ${ui.game.player.hp}, rival life ${ui.game.rival.hp}.`;
  }
}

// Floating damage/heal numbers pinned to a card or hero chip after a repaint.
export function spawnFloater(stage, selector, text, cls = '') {
  const host = stage.querySelector(selector);
  if (!host) return;
  host.style.position = host.style.position || 'relative';
  const floater = el('div', `floater ${cls}`, text);
  host.appendChild(floater);
  setTimeout(() => floater.remove(), 1100);
}
