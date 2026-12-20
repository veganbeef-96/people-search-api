export class ValidationError extends Error {
  readonly code = 'BAD_REQUEST';
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class GenreNotFoundError extends Error {
  readonly code = 'GENRE_NOT_FOUND';
  constructor(genre: string) {
    super(`Genre not found: ${genre}`);
    this.name = 'GenreNotFoundError';
  }
}
