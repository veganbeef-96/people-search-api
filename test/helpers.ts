import { loadDataset } from '../src/data/loader.js';
import { PeopleService } from '../src/services/people-service.js';

/** Fresh service per call so tests never share mutable state. */
export function freshService(): PeopleService {
  return new PeopleService(loadDataset());
}
