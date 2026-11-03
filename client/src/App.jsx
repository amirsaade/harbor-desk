import { useCallback, useEffect, useState } from 'react';
import { createNote, deleteNote, listNotes, listTags, updateNote } from './api.js';
import { excerpt, formatWhen } from './format.js';

const EMPTY_DRAFT = { title: '', body: '', tags: '', pinned: false };

function tagsToText(tags) {
  return (tags || []).join(', ');
}

function textToTags(text) {
  return text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export default function App() {
  const [notes, setNotes] = useState([]);
  const [tagOptions, setTagOptions] = useState([]);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeTag, setActiveTag] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const refresh = useCallback(async () => {
    try {
      const [notePage, tagPage] = await Promise.all([
        listNotes({ q: debouncedQuery, tag: activeTag }),
        listTags(),
      ]);
      setNotes(notePage.notes);
      setTagOptions(tagPage.tags);
      setOffline(false);
    } catch (loadError) {
      setOffline(true);
      setError(loadError.message);
    }
  }, [activeTag, debouncedQuery]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function startNew() {
    setSelectedId(null);
    setDraft({ ...EMPTY_DRAFT });
    setStatus('');
    setError('');
    setConfirmDelete(false);
  }

  function openNote(note) {
    setSelectedId(note.id);
    setDraft({
      title: note.title,
      body: note.body,
      tags: tagsToText(note.tags),
      pinned: note.pinned,
    });
    setStatus('');
    setError('');
    setConfirmDelete(false);
  }

  function updateDraft(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
    setStatus('');
  }

  async function save(event) {
    event.preventDefault();
    if (!draft || busy) return;
    setBusy(true);
    setError('');
    const payload = {
      title: draft.title,
      body: draft.body,
      tags: textToTags(draft.tags),
      pinned: draft.pinned,
    };
    try {
      const saved = selectedId ? await updateNote(selectedId, payload) : await createNote(payload);
      setSelectedId(saved.id);
      setDraft({
        title: saved.title,
        body: saved.body,
        tags: tagsToText(saved.tags),
        pinned: saved.pinned,
      });
      setStatus('Saved.');
      await refresh();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  async function togglePin(note, event) {
    event.stopPropagation();
    setError('');
    try {
      const saved = await updateNote(note.id, { pinned: !note.pinned });
      if (selectedId === note.id) {
        setDraft((current) => (current ? { ...current, pinned: saved.pinned } : current));
      }
      await refresh();
    } catch (pinError) {
      setError(pinError.message);
    }
  }

  async function remove() {
    if (!selectedId || busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteNote(selectedId);
      setSelectedId(null);
      setDraft(null);
      setConfirmDelete(false);
      setStatus('');
      await refresh();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  function chooseTag(tag) {
    setActiveTag((current) => (current === tag ? '' : tag));
  }

  return (
    <div className="desk">
      <aside className="rail">
        <header className="brand">
          <p className="eyebrow">Local desk</p>
          <h1>Harbor</h1>
          <p className="lede">Field notes stored on this machine.</p>
        </header>

        <label className="search">
          <span className="sr-only">Search notes</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search the desk"
            type="search"
          />
        </label>

        <div className="tag-row" aria-label="Filter by tag">
          {tagOptions.length === 0 && <span className="hint">Tags show up here.</span>}
          {tagOptions.map((tag) => (
            <button
              key={tag.name}
              type="button"
              className={activeTag === tag.name ? 'chip chip-active' : 'chip'}
              onClick={() => chooseTag(tag.name)}
            >
              {tag.name}
              <span>{tag.count}</span>
            </button>
          ))}
        </div>

        <button type="button" className="primary" onClick={startNew}>
          New note
        </button>

        <ul className="note-list">
          {notes.length === 0 && <li className="empty">Nothing on the desk matches.</li>}
          {notes.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                className={note.id === selectedId ? 'note note-active' : 'note'}
                onClick={() => openNote(note)}
              >
                <span className="note-title">
                  {note.pinned && <span className="pin-mark">Pinned</span>}
                  {note.title}
                </span>
                <span className="note-excerpt">{excerpt(note.body)}</span>
                <span className="note-meta">
                  <span>{formatWhen(note.updatedAt)}</span>
                  {note.tags.length > 0 && <span>{note.tags.join(' · ')}</span>}
                </span>
              </button>
              <button
                type="button"
                className="pin-button"
                aria-pressed={note.pinned}
                onClick={(event) => togglePin(note, event)}
              >
                {note.pinned ? 'Unpin' : 'Pin'}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <main className="sheet">
        {offline && (
          <p className="banner" role="status">
            API is offline. Start it with npm run dev, then reload.
          </p>
        )}
        {!draft && (
          <section className="placeholder">
            <p className="eyebrow">Open a page</p>
            <h2>The desk is clear.</h2>
            <p>Select a note, or start a new one. Everything stays in a SQLite file on this computer.</p>
          </section>
        )}
        {draft && (
          <form className="editor" onSubmit={save}>
            <div className="editor-bar">
              <label className="pin-toggle">
                <input
                  type="checkbox"
                  checked={draft.pinned}
                  onChange={(event) => updateDraft('pinned', event.target.checked)}
                />
                Pin to the top
              </label>
              <div className="editor-actions">
                {selectedId && !confirmDelete && (
                  <button type="button" className="quiet danger-text" onClick={() => setConfirmDelete(true)}>
                    Delete
                  </button>
                )}
                {selectedId && confirmDelete && (
                  <>
                    <button type="button" className="quiet" onClick={() => setConfirmDelete(false)}>
                      Keep
                    </button>
                    <button type="button" className="danger" onClick={remove} disabled={busy}>
                      Delete note
                    </button>
                  </>
                )}
                <button type="submit" className="primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>

            <label className="field">
              <span>Title</span>
              <input
                value={draft.title}
                onChange={(event) => updateDraft('title', event.target.value)}
                placeholder="Name this note"
                maxLength={120}
                autoFocus
              />
            </label>
            <label className="field">
              <span>Tags</span>
              <input
                value={draft.tags}
                onChange={(event) => updateDraft('tags', event.target.value)}
                placeholder="harbor, evening walk"
              />
            </label>
            <label className="field field-grow">
              <span>Note</span>
              <textarea
                value={draft.body}
                onChange={(event) => updateDraft('body', event.target.value)}
                placeholder="Write what you want to keep."
              />
            </label>
            <p className={error ? 'feedback feedback-error' : 'feedback'} role="status">
              {error || status}
            </p>
          </form>
        )}
      </main>
    </div>
  );
}
