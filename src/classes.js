// What the letter reader can answer. Letters that look alike in big and small print share one answer
// (c/C, o/O/0, l/I/1 ...). "<x" means a mirror-image x. "?" means not a letter at all.
export const CLASSES = [
  ...'abcdefghijklmnopqrstuvwxyz', ...'ABDEFGHLMNQRT', ...'23456789',
  ...'acefghjkrsyz'.split('').map(c => '<' + c), ...'BEFGLNR'.split('').map(c => '<' + c), '?',
];
export const INDEX = Object.fromEntries(CLASSES.map((c, i) => [c, i]));
const SAME = { C: 'c', J: 'j', K: 'k', O: 'o', P: 'p', S: 's', U: 'u', V: 'v', W: 'w', X: 'x', Y: 'y', Z: 'z', I: 'l', 0: 'o', 1: 'l' };
export const classOf = ch => SAME[ch] ?? ch;
// What a mirror image turns into: b becomes d, a becomes "<a", m stays m.
const TWIN = { b: 'd', d: 'b', p: 'q', q: 'p' };
export const mirrored = c => TWIN[c] ?? (INDEX['<' + c] !== undefined ? '<' + c : c[0] === '<' ? c[1] : c);
