import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Dataset } from '../domain/types.js';
import { parseDataset } from './parser.js';

/** Resolves to <repo>/data/dataset.txt from both src/data and dist/data. */
export const DEFAULT_DATASET_PATH = fileURLToPath(
  new URL('../../data/dataset.txt', import.meta.url),
);

export function loadDataset(path: string = DEFAULT_DATASET_PATH): Dataset {
  return parseDataset(readFileSync(path, 'utf8'));
}
