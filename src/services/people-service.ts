import { GenreNotFoundError, ValidationError } from '../domain/errors.js';
import type {
  AddArtistResult,
  Dataset,
  MatchProperty,
  Person,
  SearchResult,
} from '../domain/types.js';

/** Weights per matched property. Each property counts at most once per person. */
export const WEIGHTS: Readonly<Record<MatchProperty, number>> = {
  name: 4,
  genres: 1,
  movies: 1,
  location: 1,
  artists: 2,
};

/** Fixed output order for `matches`. */
const PROPERTY_ORDER: readonly MatchProperty[] = ['name', 'genres', 'movies', 'location', 'artists'];

const norm = (s: string): string => s.trim().toLowerCase();
const contains = (haystack: string, needle: string): boolean => haystack.toLowerCase().includes(needle);
const anyContains = (values: Iterable<string>, needle: string): boolean => {
  for (const v of values) if (contains(v, needle)) return true;
  return false;
};

interface GenreEntry {
  name: string;
  artists: string[];
}

/**
 * In-memory people/genre/artist store with the two core operations.
 * Plain substring matching (no regex), so punctuation in data like
 * "M*A*S*H" or "AC/DC" is safe.
 */
export class PeopleService {
  private readonly people: Person[];
  private readonly genres = new Map<string, GenreEntry>(); // key: normalized genre name

  constructor(dataset: Dataset) {
    // Deep-copy so the service owns its state and callers can't mutate it.
    this.people = dataset.people.map((p) => ({
      ...p,
      genres: [...p.genres],
      movies: [...p.movies],
    }));
    for (const [name, artists] of Object.entries(dataset.artistsByGenre)) {
      this.genres.set(norm(name), { name, artists: [...artists] });
    }
  }

  /**
   * Scores every person against `query` (case-insensitive substring).
   * Returns people with score > 0, sorted by score desc then name asc.
   * A blank query matches nothing.
   */
  search(query: string): SearchResult[] {
    const q = norm(query);
    if (q === '') return [];

    const results: SearchResult[] = [];
    for (const person of this.people) {
      const hit: Record<MatchProperty, boolean> = {
        name: contains(person.name, q),
        genres: anyContains(person.genres, q),
        movies: anyContains(person.movies, q),
        location: contains(person.location, q),
        artists: this.personArtists(person).some((a) => contains(a, q)),
      };
      const matches = PROPERTY_ORDER.filter((p) => hit[p]);
      if (matches.length === 0) continue;
      const score = matches.reduce((sum, p) => sum + WEIGHTS[p], 0);
      results.push({ name: person.name, score, matches });
    }

    return results.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  /**
   * Adds `artist` to `genre`. Genre lookup and duplicate detection are
   * case-insensitive and whitespace-trimmed. Throws if the genre is unknown.
   */
  addMusicArtist(genre: string, artist: string): AddArtistResult {
    const cleanArtist = artist.trim();
    if (cleanArtist === '') throw new ValidationError('artist must not be blank');

    const entry = this.genres.get(norm(genre));
    if (!entry) throw new GenreNotFoundError(genre);

    const exists = entry.artists.some((a) => norm(a) === norm(cleanArtist));
    if (!exists) entry.artists.push(cleanArtist);
    return { genre: entry.name, artist: cleanArtist, added: !exists };
  }

  /** Artists attached to a person via their genres. */
  private personArtists(person: Person): string[] {
    return person.genres.flatMap((g) => this.genres.get(norm(g))?.artists ?? []);
  }
}
