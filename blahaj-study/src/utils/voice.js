// Blåhaj's voice. Large, context-specific line pools + a recent-lines buffer so he
// never repeats any of his last 5 lines. `{name}` is the user's nickname (lines that
// use it are skipped until a nickname is set). Other `{vars}` are filled per call.

const HISTORY = 5;
let nickname = '';
const recent = [];

export const setVoiceName = (n) => {
  nickname = (n ?? '').trim();
};
export const getVoiceName = () => nickname;

const LINES = {
  // ---------- ambient ----------
  idle: [
    'hii~ wanna study together? ( ˙꒳˙ )',
    'one card, just one! …okay maybe two~',
    'rawr~ (that means “you can do it” in shark)',
    'I believe in your brain ♡',
    'a little focus swim? 25 mins, I’ll come too~',
    'snacks are earned by quizzes… just saying (｡•̀ᴗ-)✧',
    '{name}! you’re here~ my fins are wiggling ♡',
    'psst {name}~ the Formula vault misses you',
    'tiny progress is still progress, {name} ( ˘ᵕ˘ )',
    'poke me if you’re bored~ I’m very squishy',
    'what are we learning today? I brought my thinking fin~',
    'a problem a day keeps the panic away~ rawr',
  ],
  studying: [
    'glasses on. we are SO locked in ( •̀ ω •́ )✧',
    'shh… I’m taking notes too~',
    'keep swimming, {name}, you’re doing great ♡',
    'one idea at a time, we got this~',
    'deep water, deep focus ( ˙꒳˙ )',
    'phone face-down? good. I’m watching~ (just kidding ♡)',
    'brain gains in progress… do not disturb~',
    'you + me + 25 minutes = unstoppable ٩(ˊᗜˋ)و',
    'focus bubble activated~ blub blub',
  ],
  sleepy: [
    'break time… zzz… stretch your fins~',
    'drink some water! I’m napping ( ˘ᵕ˘ ) zzz',
    'resting is studying too, it’s science~',
    'mmh… five more minutes…',
    'go look at something far away~ eyes need breaks too ♡',
    'snack break? I’ll be right here… zzz',
    '{name}… I’m dreaming about fish… ( ˘ω˘ )',
  ],
  happy: [
    'yaaay~ you’re amazing ♡',
    'big brain energy (๑˃ᴗ˂)ﻭ',
    'wheee~ keep it going!',
    'that’s my {name}!! rawr~',
    'look at you go~ ✧',
  ],

  // ---------- greetings ----------
  greetMorning: ['good morning {name}~ ☀️ ready to swim?', 'morning~ ( ˙꒳˙ ) let’s make today a good one', 'rise and shine, {name}! I saved you a fish ♡', 'mornin’~ coffee for you, kelp for me~'],
  greetAfternoon: ['good afternoon {name}~ ✧', 'hii~ afternoon study swim?', 'afternoon slump? one Exam Cram round wakes you up~', 'hey {name}~ lunch digested? brain time ♡'],
  greetEvening: ['good evening {name}~ 🌙', 'evening review is the best review~ ( ˘ᵕ˘ )', 'hi hi~ a cozy study session tonight?', 'welcome back {name}~ let’s do a few cards ♡'],
  greetNight: ['it’s late, {name}… don’t forget to sleep~ ( ˘ᵕ˘ )', 'night owl mode? I’ll keep you company~ zzz', 'just a little review, then bed, okay? ♡'],

  // ---------- flashcards ----------
  mastered: ['mastered~ into my treasure chest it goes ✧', 'you KNOW this one! rawr ♡', 'another one down~ (๑˃ᴗ˂)ﻭ', 'starred in my heart forever~ ♡', 'memorized! your brain is so cool, {name}~', 'ding! mastered ✧'],
  deckMastered: ['the WHOLE deck?! you’re a legend ٩(ˊᗜˋ)و', 'all mastered!! I’m doing happy flips~', '{name} cleared the deck!! rawr rawr~'],
  unmastered: ['no worries~ we’ll practice this one more ♡', 'back in the practice pile~ that’s how learning works!', 'it’s okay~ we’ll swim back to it ( ˘ᵕ˘ )', 'still learning is still learning~ ♡'],
  newCard: ['ooh a new card~ delicious knowledge nom ♡', 'card added! my tummy rumbles~', 'yesss more cards~ ( ˙꒳˙ )', 'into the deck it goes~ ✧', 'new card, new brain cell~ rawr'],
  shuffle: ['shuffle shuffle~ no peeking! (｡•̀ᴗ-)✧', 'mixed it up~ surprise me!', 'swish swish~ random order ♡', 'shuffled! now it’s a real test~'],
  starred: ['starred~ that one’s important ✧', 'pinned to the top for you~ ♡', 'key item noted! ( ˙꒳˙ )b'],

  // ---------- notes ----------
  newNote: ['fresh page~ what are we writing? ✏️', 'blank note! I love that new-note smell~', 'write it like you’re teaching me ( ˙꒳˙ )', 'new note~ I’ll guard it with my fins ♡'],
  deleteNote: ['note tossed into the deep sea~ blub 🌊', 'bye bye note~', 'poof! gone~ ( ˘ᵕ˘ )'],

  // ---------- formulas & problems ----------
  newFormula: ['formula saved to the vault~ 🔒✧', 'ooh math! looks so pretty rendered~', 'vault +1! you’ll thank yourself during the exam ♡'],
  newProblem: ['practice problem added~ let’s crush it ( •̀ ω •́ )✧', 'a new challenge appears! rawr~', 'problem saved~ future {name} will be ready'],
  solved: ['SOLVED~ you’re a problem-eating shark ♡', 'nom nom, problem devoured ✧', 'yesss! one more solved ٩(ˊᗜˋ)و', 'look at that solution~ so clean!'],
  practice: ['marked for practice~ we’ll come back to it ♡', 'needs practice is fine! that’s the point~', 'noted~ we’ll swim through it again ( ˘ᵕ˘ )'],

  // ---------- courses ----------
  newCourse: ['new course: {course}~ let’s dive in! 🌊', '{course}! ooh fancy~ ( ˙꒳˙ )', 'made {course} for you~ ✧'],
  deleteCourse: ['bye bye {course}~ onwards! 🦈', '{course} swam away~ ( ˘ᵕ˘ )'],
  renamedCourse: ['renamed to {course}~ ✧', 'new name, same smart you~ ♡'],

  // ---------- games ----------
  correct: ['nom nom! correct~ ♡', 'yummy answer~ ✧', 'chomp! that’s right!', 'correct!! rawr~', 'you got it, {name}~', 'snack acquired~ (๑˃ᴗ˂)ﻭ', 'right on! my tummy thanks you ♡'],
  streak: ['{n} in a row?! you’re on fire~ ٩(ˊᗜˋ)و', '{n} streak!! I’m so full~ rawr', 'combo x{n}! ✧✧✧', '{n} straight!! {name} is unstoppable~'],
  bestStreak: ['new best streak: {n}! ♡', 'record broken! {n}~ ✧', '{n}! highest ever~ rawr'],
  miss: ['almost~ now you know it for next time ♡', 'oops~ it’s okay, we keep swimming ( ˘ᵕ˘ )', 'not quite, but that’s how learning works~', 'close one! you’ll get it next round ♡', 'mistakes are just snacks for your brain~'],
  matchPair: ['match! nom nom~', 'paired~ ✧', 'yes! those go together ♡', 'click! perfect pair~'],
  matchDone: ['all {n} pairs matched~ nom nom ♡', 'board cleared!! ✧', 'every pair found~ rawr!'],
  matchBest: ['new best: {time}!! (๑˃ᴗ˂)ﻭ', 'speedy shark! {time}~ ✧'],
  timeUp: ['time’s up~ but no stress! want a few more seconds? ♡', 'the clock ran out, not you~ keep going ( ˘ᵕ˘ )'],
  gateHit: ['nom nom! right gate~ ♡', 'swish! through the gate~ ✧', 'perfect lane~ rawr!', 'gate cleared~ snack get!'],
  gateMiss: ['oops, wrong gate~ we keep swimming ( ˘ᵕ˘ )', 'bonk~ that’s okay! ♡', 'not that one~ next gate!'],

  // ---------- pomodoro ----------
  focusStart: ['focus time~ 25 mins, phone face-down ( •̀ ω •́ )✧', 'glasses on! let’s go {name}~', 'timer started~ I’ll be quiet… mostly ♡'],
  breakStart: ['break time~ rest your eyes, I’m napping ( ˘ᵕ˘ ) zzz', 'stretch break! wiggle those fins~'],
  focusDone: ['session done!! so proud ♡ go stretch and drink water~', '25 minutes of greatness~ rawr! break time ✧', '{name} did a whole session!! ٩(ˊᗜˋ)و'],
  breakDone: ['break’s over~ let’s swim back in, rawr!', 'ready for round two? ( ˙꒳˙ )'],

  // ---------- schedule ----------
  classSoon: ['psst {name}! {subject} starts in {min} min{room}~ grab your stuff ( ˙꒳˙ )', '{subject} in {min} min{room}! don’t forget your notes~ ♡', 'heads up~ {subject} at {time}{room}, {min} min to go!'],
  classVerySoon: ['{subject} is about to start{room}!! go go go~ ♡', '{min} min till {subject}{room}! swim swim~'],
  classNow: ['{subject} is on now{room}~ good luck in class, rawr ♡', 'class time! {subject}{room} ( •̀ ω •́ )✧'],
  classToday: ['you have {count} class{es} today: {list} ✧', 'today’s lineup: {list}~ you got this {name} ♡'],
  scheduleSaved: ['{n} class block{s} saved! I’ll nudge you before class ♡', 'schedule updated~ I’ll keep an eye on the clock ( ˙꒳˙ )'],

  // ---------- misc ----------
  importDone: ['saved {cards} card{cs} + {notes} note{ns}~ nom nom ♡', 'imported! {cards} cards and {notes} notes~ ✧'],
  starterCourses: ['made you {n} starter course{s}~ let’s explore ♡', 'your courses are ready, {name}! ✧'],
  programSet: ['{program}~ ooh nice! *proud nod*', '{program}! I’ll tune my examples for you~'],
  outfit: ['do I look cute? ( ˙꒳˙ )✧', 'new look!! thank you {name}~ ♡', '*twirls* rawr~', 'fashion shark has arrived ✧', 'I feel so fancy~ (๑˃ᴗ˂)ﻭ'],
  unlocked: ['new outfit unlocked: {item}! go check the wardrobe~ ✧', 'yay! {item} unlocked~ ♡'],

  // ---------- contextual tips ----------
  tip_cards: ['tap a card to flip it~ know it by heart? mark it Mastered ✧', 'star the important cards~ then “Exam Cram” drills only what you’re still learning ♡', 'say the answer out loud before flipping~ it sticks better ( ˙꒳˙ )', 'use ← → and Space to zoom through cards~'],
  tip_cardsEmpty: ['this course has no cards yet (｡•́︿•̀｡) add one~ term on the front, answer on the back!', 'empty deck… my tummy is sad~ add your first card or import slides ♡'],
  tip_notes: ['one idea per line~ wrap math in $ like $V = IR$ and it renders pretty ✧', 'write it like you’re explaining it to me. I’m a plush, keep it simple ( ˙꒳˙ )', 'end your note with one question you still have~ future you will thank you ♡', 'right after class: 3 bullets before it all swims away~', 'star your key notes so they stay on top ✧'],
  tip_notesEmpty: ['no notes for {course} yet~ tap + or import your slides ♡', 'empty notebook~ jot today’s big ideas! ✏️'],
  tip_formulas: ['your formula vault~ ★ the ones you always forget, they float to the top ✧', 'tap “Copy LaTeX” to paste a formula anywhere~', 'check the variable list~ knowing what each symbol means is half the battle ♡'],
  tip_formulasEmpty: ['the vault is empty~ add one in LaTeX, like $\\sigma = \\frac{My}{I}$ ✧', 'no formulas yet~ add the ones you need for the exam ( ˙꒳˙ )'],
  tip_problems: ['try it on paper first~ peek at the hint only if stuck ♡', 'mark tricky ones “Needs Practice” and come back tomorrow~', 'write the given values and units first, always ( •̀ ω •́ )✧'],
  tip_problemsEmpty: ['no practice problems yet~ add one from your homework or past exams ♡', 'add a problem + its solution~ teaching future you ✧'],
  tip_game: ['pick the definition that matches~ every right answer = 1 snack ♡', 'snacks unlock outfits in my wardrobe~ just saying (｡•̀ᴗ-)✧'],
  tip_match: ['tap a term, then its definition~ the timer is gentle, promise ( ˙꒳˙ )', 'match all the pairs~ wrong taps just wiggle, no penalty ♡'],
  tip_gates: ['pick a lane before the gates reach me~ swipe or use ← → ! rawr~', 'tap a lane to swim there~ right gate = snack ♡'],
  tip_gameLocked: ['{n} more card{s} and we can play! my tummy is rumbling~', 'add {n} more card{s} to unlock the games~ ♡'],
  tip_unlocked: ['3 cards!! the games are open~ come play with me ٩(ˊᗜˋ)و', 'games unlocked~ rawr! ✧'],

  // ---------- peekaboo & section suggestions (he points at the section) ----------
  peekPop: ['boo! hehe you found me~ ( ˙꒳˙ )', 'peekaboo~! ♡', 'eep! I was hiding~ rawr', 'you caught me peeking hehe~ (≧▽≦)', 'hi hi! *pops out* ✧'],
  suggest_formulas: ['psst {name}~ your Formula Vault has {n} formulas, quick review? ✧', 'formula check! peek at the vault over there~ ♡', 'wanna glance at your formulas? they’re right there~'],
  suggest_problems: ['a practice problem a day keeps the panic away~ try one? ( •̀ ω •́ )✧', '{n} problem{s} still need practice~ over here! ♡', 'feel like solving something? the Problems tab is waiting~'],
  suggest_games: ['snack break? play a quick game with me~ nom nom ♡', 'games = snacks = new outfits for me~ just saying (｡•̀ᴗ-)✧', 'quick round of Gate Swim? rawr~'],
  suggest_cards: ['{n} cards still learning~ a quick Exam Cram? ( ˙꒳˙ )', 'flip a few cards with me~ right here ♡'],
  suggest_notes: ['jot a 3-bullet summary of today’s class? notes are here~ ✏️', 'your notes miss you~ over here! ♡'],
  suggest_schedule: ['add your classes and I’ll remind you before each one~ ♡', 'tap here to set up your class schedule~ I’m a great alarm clock ( ˙꒳˙ )'],
  suggest_timer: ['start a 25-min focus swim? I’ll wear my glasses~ ( •̀ ω •́ )✧', 'timer’s right here~ let’s focus together ♡'],

  // ---------- petting ----------
  pet_squeak: ['*squeak!* ♡ hehe~', '*squeak squeak* (˶ᵔ ᵕ ᵔ˶)', '*happy plush noises*~', 'eep! hehe~ ♡'],
  pet_yawn: ['*yaaawn*… huh? I’m awake I’m awake (˶ᵕ ᵕ˶)', '*yawn*… was I napping? never~', '*big yawn* …okay, study time ♡'],
  pet_proud: ['*proud nod* look at you studying~ ( ˙꒳˙ )b', '*nods wisely* very scholarly, {name}~', '*proud fin wave* ✧'],
  pet_boop: ['boop! that’s my soft spot~ rawr ♡', 'boop boop~ (｡•̀ᴗ-)✧', 'hey that tickles my nose~', 'boop received~ ♡'],
  pet_tickle: ['hehe that tickles~ (≧▽≦)', 'stoppp hehe~ ♡', '*wiggles* rawr hehe~', 'tickle attack!! (≧▽≦)'],
};

const fill = (line, vars) =>
  line.replace(/\{(\w+)\}/g, (_, k) => (k === 'name' ? nickname || 'friend' : vars[k] !== undefined ? String(vars[k]) : ''));

/** A fresh, filled line for `key`. Falls back to the key itself if unknown. */
export function voice(key, vars = {}) {
  let pool = LINES[key] ?? [key];
  if (!nickname) {
    const noName = pool.filter((l) => !l.includes('{name}'));
    if (noName.length) pool = noName;
  }
  const fresh = pool.filter((l) => !recent.includes(l));
  const choices = fresh.length ? fresh : pool;
  const line = choices[Math.floor(Math.random() * choices.length)];
  recent.push(line);
  if (recent.length > HISTORY) recent.shift();
  return fill(line, vars);
}

export function greetingKey(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'greetNight';
  if (h < 12) return 'greetMorning';
  if (h < 18) return 'greetAfternoon';
  if (h < 23) return 'greetEvening';
  return 'greetNight';
}

export const plural = (n, word, pluralWord = `${word}s`) => (n === 1 ? word : pluralWord);
