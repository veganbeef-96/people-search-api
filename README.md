# People Search API

HTTP API for searching people by name, music genre, movie, location and musical artist, and for adding artists to genres. Node 20+, TypeScript, Fastify, Vitest. Data is held in memory.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000 (watch mode)
npm test             # unit + HTTP tests
npm run build && npm start
```

Config via environment variables: `PORT` (3000), `HOST` (0.0.0.0), `DATASET_PATH` (`data/dataset.txt`), `LOG_LEVEL` (info).

Or with Docker: `docker build -t people-search . && docker run -p 3000:3000 people-search`

## API

Full contract: [`openapi.yaml`](./openapi.yaml), also served at `GET /openapi.yaml`.

### `GET /v1/search?q=<text>`

```bash
curl 'localhost:3000/v1/search?q=ed'
```
```json
[
  { "name": "Eddy Verde", "score": 6, "matches": ["name", "artists"] },
  { "name": "Greta Heissenberger", "score": 3, "matches": ["movies", "artists"] },
  { "name": "Doug Akridge", "score": 2, "matches": ["artists"] },
  { "name": "Jason Leo", "score": 2, "matches": ["artists"] }
]
```

### `POST /v1/genres/{genre}/artists`

```bash
curl -X POST localhost:3000/v1/genres/Classical/artists \
  -H 'content-type: application/json' -d '{"artist":"Beethoven"}'
# 201 {"genre":"Classical","artist":"Beethoven","added":true}
# 200 with "added": false if the artist was already present
# 404 if the genre does not exist, 400 for invalid input
```

Errors always look like `{ "error": { "code": "...", "message": "..." } }`.

## Scoring

Case-insensitive substring match; each property counts once per person.

| Property | Points | `matches` key |
|---|---|---|
| name | 4 | `name` |
| artists (via the person's genres) | 2 | `artists` |
| genre | 1 | `genres` |
| movie | 1 | `movies` |
| location | 1 | `location` |

Results with score > 0 are sorted by score descending, then name ascending. `matches` is in the fixed order name, genres, movies, location, artists.

## Design decisions and assumptions

- **Tie-break order.** The assignment's `search('ed')` example lists Jason Leo before Doug Akridge (both score 2), which contradicts "then by name" and its own `search('the')` example. This implementation sorts ties by name ascending, so Doug comes first.
- **Artists come from genres.** A person's artists are the artists of the genres they like (this is what makes the spec's examples work).
- **Blank query.** `GET /v1/search` returns 400 for a missing or blank `q`. The service function returns `[]`.
- **Unknown genre.** `addMusicArtist` fails (404) rather than silently creating a genre no one has.
- **Duplicates and genre lookup** are case-insensitive and whitespace-trimmed. Duplicate adds are idempotent (200, `added: false`).
- **Plain substring matching**, not regex, so punctuation in values like `M*A*S*H` and `AC/DC` is safe.
- **Strict validation.** Unknown body properties are rejected and types are not coerced.
- **Parser traps handled:** `;` is the list delimiter (commas appear inside values such as "The Good, the Bad and the Ugly"), and the trailing `;` in `Rock; Ska;` is tolerated.

## Limitations

State is in memory: it resets on restart and is not shared across processes. Persisting it would mean replacing `PeopleService`'s maps with a repository interface backed by a database; the HTTP layer would not change. Search is a linear scan, which is fine at this dataset size.

## Layout

```
openapi.yaml              API contract (written first)
data/dataset.txt          source dataset in its original format
src/domain/               types and errors
src/data/                 parser + loader
src/services/             PeopleService: search, addMusicArtist (no HTTP knowledge)
src/http/app.ts           Fastify routes, validation, error mapping
src/config.ts, server.ts  env config and bootstrap
test/                     parser, service and HTTP tests
```
