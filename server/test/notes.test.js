import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';
import { createNoteStore } from '../src/notes.js';

async function start() {
  const app = createApp(createNoteStore(createDatabase(':memory:')));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  return {
    server,
    base: `http://127.0.0.1:${port}`,
  };
}

async function api(base, pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
  };
}

test('health reports the Harbor service', async (t) => {
  const { server, base } = await start();
  t.after(() => server.close());
  const health = await api(base, '/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(health.body, { ok: true, service: 'harbor' });
});

test('creates, lists, updates, and deletes a note', async (t) => {
  const { server, base } = await start();
  t.after(() => server.close());

  const created = await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({
      title: '  Pier notes  ',
      body: 'Tide was high at dusk.',
      tags: ['Field', 'harbor walk'],
      pinned: true,
    }),
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.note.title, 'Pier notes');
  assert.deepEqual(created.body.note.tags, ['field', 'harbor-walk']);
  assert.equal(created.body.note.pinned, true);

  const listed = await api(base, '/api/notes');
  assert.equal(listed.status, 200);
  assert.equal(listed.body.notes.length, 1);

  const updated = await api(base, `/api/notes/${created.body.note.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ body: 'Tide turned after dark.', pinned: false }),
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.note.body, 'Tide turned after dark.');
  assert.equal(updated.body.note.pinned, false);
  assert.equal(updated.body.note.title, 'Pier notes');

  const removed = await fetch(`${base}/api/notes/${created.body.note.id}`, { method: 'DELETE' });
  assert.equal(removed.status, 204);
  const missing = await api(base, `/api/notes/${created.body.note.id}`);
  assert.equal(missing.status, 404);
});

test('filters notes by search and tag', async (t) => {
  const { server, base } = await start();
  t.after(() => server.close());

  await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({ title: '100% wool', body: 'Market stall', tags: ['cloth'] }),
  });
  await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({ title: '1000 wool', body: 'A different bolt', tags: ['cloth'] }),
  });
  await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({ title: 'Cedar box', body: 'Spare buttons', tags: ['wood'] }),
  });
  await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({ title: 'a_b spool', body: 'Literal underscore' }),
  });
  await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({ title: 'axb spool', body: 'Letter between' }),
  });

  const search = await api(base, '/api/notes?q=' + encodeURIComponent('100%'));
  assert.equal(search.status, 200);
  assert.deepEqual(search.body.notes.map((note) => note.title), ['100% wool']);

  const underscore = await api(base, '/api/notes?q=' + encodeURIComponent('a_b'));
  assert.deepEqual(underscore.body.notes.map((note) => note.title), ['a_b spool']);

  const tagged = await api(base, '/api/notes?tag=wood');
  assert.deepEqual(tagged.body.notes.map((note) => note.title), ['Cedar box']);

  const tags = await api(base, '/api/tags');
  assert.deepEqual(tags.body.tags.map((tag) => tag.name), ['cloth', 'wood']);
});

test('pins sort above newer unpinned notes', async (t) => {
  const { server, base } = await start();
  t.after(() => server.close());

  const older = await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({ title: 'Older', body: '' }),
  });
  await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({ title: 'Newer', body: '' }),
  });
  await api(base, `/api/notes/${older.body.note.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ pinned: true }),
  });

  const listed = await api(base, '/api/notes');
  assert.deepEqual(listed.body.notes.map((note) => note.title), ['Older', 'Newer']);
});

test('rejects invalid notes and malformed JSON', async (t) => {
  const { server, base } = await start();
  t.after(() => server.close());

  const missingTitle = await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({ body: 'No title' }),
  });
  assert.equal(missingTitle.status, 400);
  assert.equal(missingTitle.body.error, 'Title is required.');

  const emptyPatch = await api(base, '/api/notes/1', {
    method: 'PATCH',
    body: JSON.stringify({}),
  });
  assert.equal(emptyPatch.status, 400);

  const malformed = await api(base, '/api/notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error, 'Malformed JSON.');

  const missing = await api(base, '/api/notes/nope');
  assert.equal(missing.status, 404);
});

test('drops unused tags after the last note is deleted', async (t) => {
  const { server, base } = await start();
  t.after(() => server.close());

  const created = await api(base, '/api/notes', {
    method: 'POST',
    body: JSON.stringify({ title: 'Temporary', tags: ['scratch'] }),
  });
  await fetch(`${base}/api/notes/${created.body.note.id}`, { method: 'DELETE' });
  const tags = await api(base, '/api/tags');
  assert.deepEqual(tags.body.tags, []);
});
