export interface Person {
  name: string;
  genres: string[];
  movies: string[];
  location: string;
}

export interface Dataset {
  people: Person[];
  /** Genre name -> artists, in source order. */
  artistsByGenre: Record<string, string[]>;
}

export type MatchProperty = 'name' | 'genres' | 'movies' | 'location' | 'artists';

export interface SearchResult {
  name: string;
  score: number;
  matches: MatchProperty[];
}

export interface AddArtistResult {
  genre: string;
  artist: string;
  added: boolean;
}
