/** Moss search over the prioritizations: the title and description of each one, and its items. */

export interface SearchSnippet {
  before: string;
  match: string;
  after: string;
}

export interface Match {
  snippet: SearchSnippet;
  label: string;
}

/** One prioritization as search reads it. Trashed ones and trashed items are left out by the caller. */
export interface Searchable {
  hash: string;
  title: string;
  description: string;
  /** When it last changed, in milliseconds. */
  lastModified: number;
  items: { title: string; description: string }[];
}

export interface Found {
  hash: string;
  title: string;
  lastModified: number;
  /** The places in the description and the items that matched. Empty when only the title matched. */
  matches: Match[];
  matchCount: number;
}

const CONTEXT = 40;

/** The first place `needle` (lower case) shows in `text`, with some text around it. */
export function snippet(text: string, needle: string): SearchSnippet | undefined {
  const at = text.toLowerCase().indexOf(needle);
  if (at < 0) return undefined;
  const start = Math.max(0, at - CONTEXT);
  const end = Math.min(text.length, at + needle.length + CONTEXT);
  return {
    before: (start > 0 ? '…' : '') + text.slice(start, at),
    match: text.slice(at, at + needle.length),
    after: text.slice(at + needle.length, end) + (end < text.length ? '…' : ''),
  };
}

/**
 * One result per prioritization that holds the query in its title, its description,
 * or the title or description of an item. Most recent first, `limit` at most.
 */
export function searchRounds(
  rounds: Searchable[],
  query: string,
  options: { limit: number; maxMatchesPerHit: number },
): Found[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return [];
  const found: Found[] = [];
  for (const r of rounds) {
    const matches: Match[] = [];
    const add = (text: string, label: string) => {
      const s = snippet(text, needle);
      if (s) matches.push({ snippet: s, label });
    };
    add(r.description, 'Description');
    for (const item of r.items) {
      add(item.title, 'Item');
      // The item title leads, so the result says which item the text is in.
      const s = snippet(item.description, needle);
      if (s) matches.push({ snippet: s, label: `Item: ${item.title}` });
    }
    if (matches.length === 0 && !r.title.toLowerCase().includes(needle)) continue;
    found.push({
      hash: r.hash,
      title: r.title,
      lastModified: r.lastModified,
      matches: matches.slice(0, Math.max(0, options.maxMatchesPerHit)),
      matchCount: matches.length,
    });
  }
  return found.sort((a, b) => b.lastModified - a.lastModified).slice(0, Math.max(0, options.limit));
}
