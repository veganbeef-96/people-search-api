import type { Dataset, Person } from '../domain/types.js';

const ARTISTS_HEADER = 'MUSIC ARTISTS';
const PEOPLE_HEADER = 'PEOPLE';

/** Splits a ';'-delimited list. Commas are NOT delimiters ("The Good, the Bad and the Ugly"). */
function splitList(value: string): string[] {
  return value
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0); // tolerates trailing ';' as in "Rock; Ska;"
}

function isRule(line: string): boolean {
  return /^-{3,}$/.test(line);
}

function parsePeople(lines: string[]): Person[] {
  const blocks: string[][] = [];
  let current: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (line === '' || line === PEOPLE_HEADER || isRule(line)) {
      if (current.length > 0) blocks.push(current);
      current = [];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) blocks.push(current);

  return blocks.map((block) => {
    const fields = new Map<string, string>();
    for (const line of block) {
      const idx = line.indexOf(':');
      if (idx === -1) throw new Error(`Malformed person line: "${line}"`);
      fields.set(line.slice(0, idx).trim().toLowerCase(), line.slice(idx + 1).trim());
    }
    const name = fields.get('name');
    if (!name) throw new Error(`Person block missing Name: ${block.join(' | ')}`);
    return {
      name,
      genres: splitList(fields.get('music genre') ?? ''),
      movies: splitList(fields.get('movies') ?? ''),
      location: fields.get('location') ?? '',
    };
  });
}

function parseArtists(lines: string[]): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  let genre: string | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (line === '' || isRule(line)) continue;
    if (line.endsWith(':')) {
      genre = line.slice(0, -1).trim();
      result[genre] ??= [];
    } else {
      if (genre === null) throw new Error(`Artist "${line}" appears before any genre header`);
      result[genre]!.push(line);
    }
  }
  return result;
}

export function parseDataset(text: string): Dataset {
  const lines = text.split(/\r?\n/);
  const split = lines.findIndex((l) => l.trim() === ARTISTS_HEADER);
  if (split === -1) throw new Error(`Dataset missing "${ARTISTS_HEADER}" section`);
  return {
    people: parsePeople(lines.slice(0, split)),
    artistsByGenre: parseArtists(lines.slice(split + 1)),
  };
}
