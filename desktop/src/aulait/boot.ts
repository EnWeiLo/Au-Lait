import { app } from 'electron';
import { join } from 'node:path';

/** Before anything else reads a path: a home of its own, so it lives beside BitChord and never in it. */
app.setName('Au Lait');
app.setPath('userData', join(app.getPath('appData'), process.argv.includes('--dev') ? 'Au Lait Dev' : 'Au Lait'));
if (process.platform === 'win32') app.setAppUserModelId('com.enweilo.aulait');
