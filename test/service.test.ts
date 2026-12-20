import { describe, expect, it } from 'vitest';
import { GenreNotFoundError, ValidationError } from '../src/domain/errors.js';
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

  it('beethoven only appears after addMusicArtist', () => {
    const svc = freshService();
    expect(svc.search('beethoven')).toEqual([]);
    svc.addMusicArtist('Classical', 'Beethoven');
    expect(svc.search('beethoven')).toEqual([
      { name: 'Bonnie Wang', score: 2, matches: ['artists'] },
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

describe('addMusicArtist', () => {
  it('adds a new artist and reports it', () => {
    expect(freshService().addMusicArtist('Classical', 'Beethoven')).toEqual({
      genre: 'Classical',
      artist: 'Beethoven',
      added: true,
    });
  });

  it('avoids duplicates, case-insensitively', () => {
    const svc = freshService();
    expect(svc.addMusicArtist('Classical', 'mozart').added).toBe(false);
    expect(svc.addMusicArtist('Classical', '  MOZART ').added).toBe(false);
    svc.addMusicArtist('Classical', 'Beethoven');
    expect(svc.addMusicArtist('Classical', 'beethoven').added).toBe(false);
  });

  it('finds the genre case-insensitively and returns the canonical name', () => {
    expect(freshService().addMusicArtist(' classical ', 'Liszt').genre).toBe('Classical');
  });

  it('throws for an unknown genre', () => {
    expect(() => freshService().addMusicArtist('Polka', 'X')).toThrow(GenreNotFoundError);
  });

  it('throws for a blank artist', () => {
    expect(() => freshService().addMusicArtist('Rock', '   ')).toThrow(ValidationError);
  });

  it('affects every person who has that genre', () => {
    const svc = freshService();
    svc.addMusicArtist('Rock', 'Zzyzx Band');
    expect(svc.search('zzyzx').map((r) => r.name)).toEqual([
      'Doug Akridge',
      'Eddy Verde',
      'Greta Heissenberger',
      'Jason Leo',
    ]);
  });

  it('does not leak state between service instances', () => {
    const a = freshService();
    const b = freshService();
    a.addMusicArtist('Classical', 'Beethoven');
    expect(b.search('beethoven')).toEqual([]);
  });
});
