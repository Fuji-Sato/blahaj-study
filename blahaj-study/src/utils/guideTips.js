// Contextual nudges, all routed through the voice pools (varied + no repeats).
import { voice } from './voice';

const roomPart = (c) => (c.room ? ` · ${c.room}` : '');

export const tipFor = {
  notesEmpty: (course) => voice('tip_notesEmpty', { course }),
  notes: () => voice('tip_notes'),
  cardsEmpty: () => voice('tip_cardsEmpty'),
  cards: () => voice('tip_cards'),
  formulas: () => voice('tip_formulas'),
  formulasEmpty: () => voice('tip_formulasEmpty'),
  problems: () => voice('tip_problems'),
  problemsEmpty: () => voice('tip_problemsEmpty'),
  gameLocked: (n) => voice('tip_gameLocked', { n, s: n === 1 ? '' : 's' }),
  game: () => voice('tip_game'),
  match: () => voice('tip_match'),
  gates: () => voice('tip_gates'),
  unlocked: () => voice('tip_unlocked'),
  focusStart: () => voice('focusStart'),
  breakStart: () => voice('breakStart'),
  focusDone: () => voice('focusDone'),
  breakDone: () => voice('breakDone'),
  classSoon: (c, min, time) => voice('classSoon', { subject: c.subject, min, room: roomPart(c), time }),
  classVerySoon: (c, min) => voice('classVerySoon', { subject: c.subject, min, room: roomPart(c) }),
  classNow: (c) => voice('classNow', { subject: c.subject, room: roomPart(c) }),
};
