import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createDatabase } from './db.js';
import { createNoteStore } from './notes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dbPath = process.env.HARBOR_DB || path.join(root, 'server', 'data', 'harbor.db');
const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST || '127.0.0.1';

const db = createDatabase(dbPath);
const app = createApp(createNoteStore(db));

app.listen(port, host, () => {
  console.log(`Harbor API listening on http://${host}:${port}`);
});
