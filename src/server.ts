import { loadConfig } from './config.js';
import { loadDataset } from './data/loader.js';
import { buildApp } from './http/app.js';
import { PeopleService } from './services/people-service.js';

const config = loadConfig();
const service = new PeopleService(loadDataset(config.datasetPath));
const app = buildApp({ service, logLevel: config.logLevel });

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'shutting down');
  await app.close();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

app.listen({ port: config.port, host: config.host }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
