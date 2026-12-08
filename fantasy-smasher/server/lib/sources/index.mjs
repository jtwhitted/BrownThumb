import { provider as espn } from './espn.mjs';
import { ecr, adp } from './fantasypros.mjs';
import { provider as cbs } from './cbs.mjs';
import { provider as ffc } from './ffc.mjs';
import { provider as mfl } from './mfl.mjs';

export const PROVIDERS = [espn, ecr, adp, cbs, ffc, mfl];

export const providersFor = (sport) => PROVIDERS.filter((p) => p.sports.includes(sport));
