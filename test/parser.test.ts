import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/data/loader.js';
import { parseDataset } from '../src/data/parser.js';

describe('dataset parser', () => {
  const ds = loadDataset();
  const person = (name: string) => ds.people.find((p) => p.name === name)!;

  it('parses all people and genres', () => {
    expect(ds.people).toHaveLength(6);
    expect(Object.keys(ds.artistsByGenre)).toEqual(
      expect.arrayContaining(['Rock', 'Country', 'Classical', 'Jazz', 'Ska', 'Blues']),
    );
    expect(ds.artistsByGenre.Rock).toEqual(['Led Zeppelin', 'AC/DC', 'Rolling Stones']);
  });

  it('tolerates a trailing semicolon without creating an empty genre', () => {
    expect(person('Jason Leo').genres).toEqual(['Rock', 'Ska']);
  });

  it('does not split values on commas', () => {
    expect(person('Eddy Verde').movies).toEqual(['Avatar', 'The Good, the Bad and the Ugly']);
    expect(person('Doug Akridge').location).toBe('Washington, D.C.');
  });

  it('preserves special characters', () => {
    expect(person('Greta Heissenberger').movies).toContain('M*A*S*H');
    expect(person('Bonnie Wang').movies).toContain('Lilo & Stitch');
  });

  it('handles CRLF line endings', () => {
    const crlf = 'PEOPLE\r\n---\r\nName: A\r\nMusic Genre: X\r\nMovies: M\r\nLocation: L\r\n\r\nMUSIC ARTISTS\r\n---\r\nX:\r\nArtist 1\r\n';
    const parsed = parseDataset(crlf);
    expect(parsed.people[0]).toEqual({ name: 'A', genres: ['X'], movies: ['M'], location: 'L' });
    expect(parsed.artistsByGenre).toEqual({ X: ['Artist 1'] });
  });

  it('rejects a dataset without an artists section', () => {
    expect(() => parseDataset('PEOPLE\n---\nName: A\n')).toThrow(/MUSIC ARTISTS/);
  });

  it('rejects a person block without a name', () => {
    expect(() => parseDataset('Location: X\n\nMUSIC ARTISTS\n')).toThrow(/missing Name/);
  });
});
