const SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'v']);

/** "Amon-Ra St. Brown" -> "amon ra st brown"; accents, punctuation and Jr./III dropped. */
const NICKNAMES = {
  mitch: 'mitchell', matt: 'matthew', mike: 'michael', josh: 'joshua', ken: 'kenneth', chris: 'christopher',
  dave: 'david', jake: 'jacob', cam: 'cameron', zach: 'zachary', andy: 'andrew', ben: 'benjamin',
  tom: 'thomas', tim: 'timothy', joe: 'joseph', jon: 'jonathan', nate: 'nathan', alex: 'alexander',
};

export function normalizeName(raw) {
  let s = String(raw ?? '')
    .replace(/\([^)]*\)/g, ' ') // "Shohei Ohtani (Batter)"
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&amp;/g, '&')
    .replace(/[.'’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const parts = s.split(' ').filter(Boolean);
  while (parts.length > 2 && SUFFIXES.has(parts[parts.length - 1])) parts.pop();
  if (parts.length > 1 && NICKNAMES[parts[0]]) parts[0] = NICKNAMES[parts[0]];
  return parts.join(' ');
}

/** "Gibbs, Jahmyr" -> "Jahmyr Gibbs". Leaves names without a comma alone. */
export function flipLastFirst(raw) {
  const s = String(raw ?? '');
  const i = s.indexOf(',');
  if (i < 0) return s.trim();
  return `${s.slice(i + 1).trim()} ${s.slice(0, i).trim()}`.trim();
}

/** Looser key for catching "Kenneth Walker III" vs "Ken Walker": last name plus first initial. */
export function looseKey(raw) {
  const parts = normalizeName(raw).split(' ').filter(Boolean);
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts[parts.length - 1]}|${parts[0][0]}`;
}
