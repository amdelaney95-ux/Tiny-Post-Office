// The two printed cards, measured in inches on landscape letter paper (11 x 8.5).
// The PDF maker and the camera both read this file, so they can never disagree.
export const PAGE = { w: 11, h: 8.5 };
export const MARK = { size: 1, inset: 0.4 };
// 4x4 marker patterns, 1 = white, read left to right, top to bottom (the common ArUco 4x4 set, first eight).
export const PATTERNS = [46386, 3994, 13101, 39238, 21662, 31181, 40494, 50418];

const row = (x, y, w, h, words, gap) => words.flatMap((word, k) => [0, 1, 2].map(i => ({ x: x + k * (3 * w + gap) + i * w, y, w, h, word, slot: i })));
export const CARDS = {
  // one word, three big boxes with half an inch between them
  word: { name: 'word card', ids: [0, 1, 2, 3], line: 0.66, boxes: [0, 1, 2].map(i => ({ x: 0.875 + i * 3.25, y: 2.875, w: 2.75, h: 2.75, word: 0, slot: i })) },
  // four words of up to three letters; also the letter-test sheet (12 letters a page)
  note: { name: 'note card', ids: [4, 5, 6, 7], line: 0.64, boxes: [...row(0.55, 1.8, 1.5, 2.2, [0, 1], 0.9), ...row(0.55, 4.5, 1.5, 2.2, [2, 3], 0.9)] },
};
/** Corner points of one marker, clockwise from its own top left. place: 0 TL, 1 TR, 2 BR, 3 BL. */
export function markCorners(place) {
  const { size: s, inset: m } = MARK, x = place === 0 || place === 3 ? m : PAGE.w - m - s, y = place < 2 ? m : PAGE.h - m - s;
  return [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
}
export const cardOfMark = id => { for (const [key, c] of Object.entries(CARDS)) { const k = c.ids.indexOf(id); if (k >= 0) return { key, place: k }; } return null; };
