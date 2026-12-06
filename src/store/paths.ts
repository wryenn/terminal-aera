import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export const AERA_HOME = resolve(process.env.AERA_HOME?.trim() || join(homedir(), '.aera'));

export const storePaths = {
  config: join(AERA_HOME, 'config.json'),
  keys: join(AERA_HOME, 'keys.json'),
  memory: join(AERA_HOME, 'memory.json'),
  bots: join(AERA_HOME, 'bots.json'),
  history: join(AERA_HOME, 'history.json'),
  runs: join(AERA_HOME, 'runs'),
  core: join(AERA_HOME, 'core.json'),
  corePid: join(AERA_HOME, 'core.pid'),
  coreLog: join(AERA_HOME, 'core.log'),
  devices: join(AERA_HOME, 'devices.json'),
  sync: join(AERA_HOME, 'sync.json'),
};
