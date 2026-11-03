import express from 'express';
import { parseListQuery, parseNoteWrite } from './validate.js';

function noteId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) return null;
  return id;
}

export function createApp(store) {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'harbor' });
  });

  app.get('/api/tags', (_req, res) => {
    res.json({ tags: store.tags() });
  });

  app.get('/api/notes', (req, res) => {
    const parsed = parseListQuery(req.query);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    res.json({ notes: store.list(parsed) });
  });

  app.post('/api/notes', (req, res) => {
    const parsed = parseNoteWrite(req.body);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    res.status(201).json({ note: store.create(parsed.value) });
  });

  app.get('/api/notes/:id', (req, res) => {
    const id = noteId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Note not found.' });
    const note = store.get(id);
    if (!note) return res.status(404).json({ error: 'Note not found.' });
    res.json({ note });
  });

  app.patch('/api/notes/:id', (req, res) => {
    const id = noteId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Note not found.' });
    const parsed = parseNoteWrite(req.body, { partial: true });
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const note = store.update(id, parsed.value);
    if (!note) return res.status(404).json({ error: 'Note not found.' });
    res.json({ note });
  });

  app.delete('/api/notes/:id', (req, res) => {
    const id = noteId(req.params.id);
    if (!id || !store.remove(id)) return res.status(404).json({ error: 'Note not found.' });
    res.status(204).end();
  });

  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof SyntaxError && error.status === 400) {
      return res.status(400).json({ error: 'Malformed JSON.' });
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request is too large.' });
    }
    console.error(error);
    res.status(500).json({ error: 'Unexpected server error.' });
  });

  app.use((_req, res) => {
    if (res.headersSent) return;
    res.status(404).json({ error: 'Not found.' });
  });

  return app;
}
