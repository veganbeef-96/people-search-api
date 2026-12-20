import { describe, expect, it } from 'vitest';
import { freshService } from './helpers.js';

describe('search: examples from the assignment', () => {
  it("search('ed')", () => {
    // Doug Akridge sorts before Jason Leo (same score, name ascending). The
    // assignment's printed example lists them the other way round, which
    // contradicts its own "then by name" rule and its 'the' example.
    expect(freshService().search('ed')).toEqual([
      { name: 'Eddy Verde', score: 6, matches: ['name', 'artists'] },
      { name: 'Greta Heissenberger', score: 3, matches: ['movies', 'artists'] },
      { name: 'Doug Akridge', score: 2, matches: ['artists'] },
      { name: 'Jason Leo', score: 2, matches: ['artists'] },
    ]);
  });

  it("search('the')", () => {
    expect(freshService().search('the')).toEqual([
      { name: 'Jason Leo', score: 3, matches: ['movies', 'artists'] },
      { name: 'Eddy Verde', score: 1, matches: ['movies'] },
      { name: 'Greta Heissenberger', score: 1, matches: ['movies'] },
      { name: 'Justin Coker', score: 1, matches: ['movies'] },
    ]);
  });
});

describe('search: scoring rules', () => {
  it('matches any substring ("nni" in "Bonnie Wang")', () => {
    expect(freshService().search('nni')).toEqual([
      { name: 'Bonnie Wang', score: 4, matches: ['name'] },
    ]);
  });

  it('counts each property once even when several values match', () => {
    // "The Departed" and "The Godfather" both match, but movies count once.
    const greta = freshService().search('the').find((r) => r.name === 'Greta Heissenberger');
    expect(greta?.score).toBe(1);
  });

  it('is case-insensitive', () => {
    const svc = freshService();
    expect(svc.search('ED')).toEqual(svc.search('ed'));
    expect(svc.search('eDdY')).toEqual(svc.search('eddy'));
  });

  it('scores genre and location matches at 1 each', () => {
    expect(freshService().search('florida')).toEqual([
      { name: 'Eddy Verde', score: 1, matches: ['location'] },
    ]);
    const country = freshService().search('country');
    expect(country).toEqual([
      { name: 'Eddy Verde', score: 1, matches: ['genres'] },
      { name: 'Justin Coker', score: 1, matches: ['genres'] },
    ]);
  });

  it('combines properties across the full weight table', () => {
    // "rock": genre (1) for the three Rock fans; no artist/movie/name/location contains "rock".
    // Everyone's artists for Rock contain no "rock" either.
    const r = freshService().search('rock');
    expect(r.map((x) => x.name)).toEqual(['Doug Akridge', 'Eddy Verde', 'Greta Heissenberger', 'Jason Leo']);
    expect(r.every((x) => x.score === 1 && x.matches.join() === 'genres')).toBe(true);
  });

  it('sorts ties by name ascending', () => {
    const names = freshService().search('the').slice(1).map((r) => r.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('returns nothing for a blank query', () => {
    expect(freshService().search('')).toEqual([]);
    expect(freshService().search('   ')).toEqual([]);
  });

  it('treats regex metacharacters literally', () => {
    const svc = freshService();
    expect(svc.search('*')).toEqual([
      { name: 'Greta Heissenberger', score: 1, matches: ['movies'] },
    ]);
    expect(svc.search('.')[0]).toEqual({
      name: 'Doug Akridge',
      score: 3,
      matches: ['location', 'artists'],
    });
    expect(() => svc.search('(')).not.toThrow();
  });
});
