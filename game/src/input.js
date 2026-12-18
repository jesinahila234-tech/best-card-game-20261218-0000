// input.js — keyboard play for Sporecrown: number keys for the hand, Z X C V for
// attackers, arrows + Enter to confirm a target, Space to end the turn.
// Mouse input lives on the elements render.js paints; both paths share handlers.

export function attachKeyboard(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat && event.key !== ' ') return;
    const key = event.key;
    if (key >= '1' && key <= '7') { handlers.onHand(Number(key) - 1); return; }
    switch (key.toLowerCase()) {
      case 'z': case 'x': case 'c': case 'v':
        handlers.onBoardSlot('zxcv'.indexOf(key.toLowerCase()));
        break;
      case ' ':
        event.preventDefault();
        handlers.onEndTurn();
        break;
      case 'enter': handlers.onConfirm(); break;
      case 'arrowleft': event.preventDefault(); handlers.onCycleTarget(-1); break;
      case 'arrowright': event.preventDefault(); handlers.onCycleTarget(1); break;
      case 'd': handlers.onDiscardToggle(); break;
      case 'm': handlers.onMute(); break;
      case 'h': handlers.onHelp(); break;
      case 'escape': handlers.onCancel(); break;
      default: break;
    }
  });
}

// Fit the fixed 1280x800 stage into any desktop window without distortion.
export function fitStageToWindow(stage) {
  const fit = () => {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
    stage.style.transform = `scale(${scale})`;
  };
  window.addEventListener('resize', fit);
  fit();
}
