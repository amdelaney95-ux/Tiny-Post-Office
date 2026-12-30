// Everything that can be asked for: letters, words and short sentences.
export const LETTERS = ['m', 'a', 'o', 'p', 't', 'n', 's', 'i', 'f', 'd', 'c', 'b', 'h', 'g', 'e', 'r', 'l', 'u', 'k', 'w', 'j', 'v', 'z', 'x', 'q', 'y'];
export const FIRST = LETTERS.slice(0, 6);
// Most letters use s_<letter>. Only shared or combined sounds need overrides.
export const CLIP = { c: ['s_k'], x: ['s_k', 's_s'], q: ['s_k', 's_w'] };
export const clipsFor = (ch, last = false) => ch === 'p' && last ? ['s_p_end'] : CLIP[ch] ?? ['s_' + ch];

// Three stamps are three separate letters, so together they must never look like a word. (By chance they once spelled "tom".)
const VOWELS = 'aeiou', SAME = { c: 'k', q: 'k', k: 'k', x: 'k' };                      // c, k, q and x start with the same sound
const SPELLS = new Set('two who pro spa ska the she sky fly dry cry fry try ply why shy spy sly pry sty wry thy flu flo ski gnu bro bra tri tru tho thu tre rye bye dye lye stu std sti lsd wtf fck'.split(' '));
/** Takes letters in the order they are needed and returns three: one vowel at most, always last, and no two that sound alike. */
export function threeLetters(order) {
  const got = []; for (const c of order) { if (got.length === 3) break; if (VOWELS.includes(c) && got.some(g => VOWELS.includes(g)) || got.some(g => SAME[c] && SAME[g])) continue; got.push(c); }
  for (const c of order) if (got.length < 3 && !got.includes(c)) got.push(c);       // too few to be choosy
  got.sort((a, b) => VOWELS.includes(a) - VOWELS.includes(b)); if (SPELLS.has(got.join(''))) [got[0], got[1]] = [got[1], got[0]];
  return got;
}

export const FOLK = {
  tom: { name: 'Captain Tom' }, pop: { name: 'Pop' }, pam: { name: 'Pam' }, nan: { name: 'Nan' }, nat: { name: 'Nat' },
};
// level: the storybook's word levels (2 = stop sound at the end, 3 = stop sound at the start)
export const WORDS = {
  map: { who: 'tom', level: 2, ask: 'Ahoy! Captain Tom needs a map!' },
  mop: { who: 'pop', level: 2, ask: 'Splash! Pop needs a mop!' },
  mat: { who: 'pam', level: 2, ask: 'Pam wants to tumble. She needs a mat!' },
  pan: { who: 'nan', level: 3, ask: 'Nan has an egg. She needs a pan!' },
  pot: { who: 'nan', level: 3, ask: 'Nan is making soup. She needs a pot!' },
  top: { who: 'nat', level: 3, ask: 'Nat wants to play. He needs a top!' },
};
// Short sentences. First he writes only the missing word, on the word card. Then he writes the whole note.
// act: what happens in town when the note arrives. Whatever he writes comes true.
export const NOTES = [
  { id: 'n1', text: 'Tom can nap on a mat.', blank: 'mat', who: 'tom', act: 'nap' },
  { id: 'n2', text: 'Nan got a hot pan.', blank: 'pan', who: 'nan', act: 'cook' },
  { id: 'n3', text: 'Pop can mop.', blank: 'mop', who: 'pop', act: 'mop' },
  { id: 'n4', text: 'Nat got a red top.', blank: 'top', who: 'nat', act: 'spin' },
  { id: 'n5', text: 'I nap.', who: 'tom', act: 'nap' },
  { id: 'n6', text: 'I mop.', who: 'pop', act: 'mop' },
  { id: 'n7', text: 'I am Tom.', who: 'tom', act: 'wave' },
  { id: 'n8', text: 'Tap a pot.', who: 'nat', act: 'tap' },
  { id: 'n9', text: 'I am on top.', who: 'nat', act: 'roof' },
  { id: 'n10', text: 'Nap on a mat.', who: 'pam', act: 'nap' },
];
const WHOLE = { I: 'I', a: 'a' };                      // words he knows by sight; tapping says the word, not a sound

/** Turns a request into the boxes he fills in: [{box, want, clips, say, word}] on a given card. */
export function boxesFor(req) {
  if (req.kind === 'letters') return { card: 'word', need: req.letters.map((want, i) => ({ box: i, want, clips: clipsFor(want), word: i })), words: null };
  const word = req.kind === 'word' ? req.word : req.note.blank;
  if (word) return { card: 'word', need: [...word].map((want, i) => ({ box: i, want, clips: clipsFor(want, i === word.length - 1), word: 0 })), words: [word] };
  const words = req.note.text.replace(/[.!]/g, '').split(' '), need = [];
  words.forEach((w, k) => [...w].forEach((want, i) => need.push({ box: k * 3 + i, want, word: k, clips: WHOLE[w] ? null : clipsFor(want.toLowerCase(), i === w.length - 1), say: WHOLE[w] })));
  return { card: 'note', need, words };
}
export const LINES = {
  welcome: 'Good morning, postmaster! Who needs mail?', stamps: 'I need three stamps! Tap a box to hear its sound.',
  tapbox: 'Tap a box to hear its sound.', write: 'Write one letter in each box.', writenote: 'Listen, then write my note!', finish: 'Help me finish this note!',
  mailbox: 'All done? Tap the mailbox, and show me your card.', corners: 'Show me all four corners.', still: 'Hold it still!', gotit: 'Got it!', wrongcard: "That's the other card. I need this one.",
  empty: 'This box is empty.', again: "Let's try this box again.", flip: 'Flip it around!', big: "That's the big letter. Try the little one.", ask: "I can't quite tell. Does your letter say this?",
  watch: 'Watch me write it. Then you copy it.', grownup: 'Show your card to a grown-up.', deliver: 'Special delivery!', newstamp: 'New stamps for your book!', book: 'This is your stamp book.',
};
