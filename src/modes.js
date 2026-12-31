// The special journeys on the opening screen, beside the ordinary roads. Each lives in its own file and is only listed here.
// A journey: { id, name, colour (tile), open(progress) => true, line(progress) => the tile's few words, make({ game, ui, progress }) => { road: index of the land to stand on, ...what game.mode may do (see game.js) } }
import { DAILY } from './daily.js';
import { ENDLESS } from './endless.js';

export const MODES = [ENDLESS, DAILY];
