import { DEFAULT_DATASET_PATH } from './data/loader.js';

export interface Config {
  port: number;
  host: string;
  datasetPath: string;
  logLevel: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid PORT: ${env.PORT}`);
  }
  return {
    port,
    host: env.HOST ?? '0.0.0.0',
    datasetPath: env.DATASET_PATH ?? DEFAULT_DATASET_PATH,
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
