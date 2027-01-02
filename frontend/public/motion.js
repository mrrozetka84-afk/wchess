// Movement is purely visual. The board and its hit targets already show the final position.
const preference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const running = new Set();
export const motionAllowed = () => !preference?.matches && !globalThis.document?.hidden;
preference?.addEventListener?.('change', () => {
  if (preference.matches) for (const animation of running) animation.cancel();
});

function play(node, frames, options, cleanup) {
  if (!node?.animate || !motionAllowed()) return cleanup?.();
  const animation = node.animate(frames, options);
  if (!animation) return cleanup?.();
  running.add(animation);
  const done = () => {
    if (running.delete(animation)) cleanup?.();
  };
  animation.onfinish = animation.oncancel = done;
}

const ease = 'cubic-bezier(.22,.72,.22,1)';
const identity = i => i;
export function travelFrames(from, to, knight = false) {
  const dx = (from % 8 - to % 8) * 100;
  const dy = ((from >> 3) - (to >> 3)) * 100;
  const distance = Math.hypot(dx, dy) / 100;
  const duration = Math.round(Math.min(285, 116 + 52 * Math.sqrt(distance) + (knight ? 35 : 0)));
  const lift = knight ? 24 : 3;
  const tilt = knight ? -Math.sign(dx) * 5 : 0;
  const frame = (offset, remaining, height, size, angle) => ({
    offset,
    transform: 'translate(' + dx * remaining + '%, ' + (dy * remaining - height) +
      '%) rotate(' + angle + 'deg) scale(' + size + ')'
  });
  // Nonlinear travel with a brief soft landing. Percentages follow the live square size.
  const frames = [
    frame(0, 1, 0, 1, 0),
    frame(.18, .86, lift * .55, knight ? 1.055 : 1.02, tilt * .6),
    frame(.43, .43, lift, knight ? 1.11 : 1.045, tilt),
    frame(.68, .09, lift * .38, 1.025, tilt * .3),
    frame(.84, 0, 0, .978, 0),
    frame(1, 0, 0, 1, 0)
  ];
  return {duration, frames};
}

export function animateMove(board, before, move, makePiece, view = identity, reverse = false) {
  if (!move || !before || !motionAllowed()) return;
  const {from, to, ep, castle, promo} = move;
  const cell = i => board.children[view(i)];
  const piece = i => cell(i)?.querySelector('.piece');
  function slide(a, b, delay = 0, hop = false) {
    if (reverse) [a, b] = [b, a];
    const target = cell(b), img = piece(b);
    const {duration, frames} = travelFrames(view(a), view(b), hop);
    if (img) {
      target.classList.add('in-flight');
      play(img, frames, {duration, delay, fill:'backwards'}, () => target.classList.remove('in-flight'));
    }
    return duration;
  }
  const moving = before.board[from];
  const duration = from < 0 ? 0 : slide(from, to, 0, moving?.toLowerCase() === 'n');
  if (castle) slide(from + (castle === 'k' ? 3 : -4), (from + to) / 2, 42);
  if (from < 0) cell(to)?.classList.add('placed');

  const lost = ep ? (from & 56) + to % 8 : to;
  const victim = before.board[lost];
  if (victim) {
    const target = cell(lost);
    if (reverse) {
      play(piece(lost), [{opacity:0, scale:'.68'}, {opacity:1, scale:'1'}],
        {duration:150, delay:45, easing:ease, fill:'backwards'});
    } else {
      const ghost = makePiece(victim.toLowerCase(), victim === victim.toUpperCase() ? 'w' : 'b');
      ghost.classList.add('taken-piece');
      ghost.setAttribute('aria-hidden', 'true');
      target.append(ghost);
      play(ghost, [{opacity:1, transform:'none'}, {opacity:0, transform:'scale(.55) translateY(9%)'}],
        {duration:125, delay:duration * .49, easing:'ease-in', fill:'both'}, () => ghost.remove());
    }
  }
  if (promo && !reverse) {
    const img = piece(to);
    if (img) {
      // Carry the pawn to the last rank, then reveal the promoted piece.
      const pawn = makePiece('p', moving === 'P' ? 'w' : 'b');
      const path = travelFrames(view(from), view(to));
      pawn.setAttribute('aria-hidden','true');
      cell(to).append(pawn);
      play(pawn, path.frames.map(f=>({...f, opacity:f.offset < .84 ? 1 : 0})),
        {duration, fill:'both'}, () => pawn.remove());
    play(img, [{opacity:0, scale:'.7'}, {opacity:1, scale:'1.1', offset:.65}, {opacity:1, scale:'1'}],
      {duration:210, delay:duration * .8, easing:ease, fill:'backwards'});
  }
  return promo&&!reverse?duration*.8+210:duration;
}
}

export function stampPair(board, index) {
  if (!motionAllowed()) return;
  const mirror = (7 - (index >> 3)) * 8 + index % 8;
  for (const i of [index, mirror]) {
    const cell = board.children[i];
    const delay = i === index ? 0 : 55;
    play(cell.querySelector('.piece'), [{transform:'translateY(-13%) scale(.82)', opacity:.4},
      {transform:'translateY(0) scale(1.055)', opacity:1, offset:.7}, {transform:'none'}],
      {duration:225, delay, easing:ease, fill:'backwards'});
    play(cell, [{boxShadow:'inset 0 0 0 3px #d5ecff'}, {boxShadow:'inset 0 0 0 0 transparent'}],
      {duration:350, delay, easing:'ease-out'});
  }
}
