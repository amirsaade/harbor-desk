import { escapeLike } from './validate.js';

export function createNoteStore(db) {
  const insertNote = db.prepare(`
    INSERT INTO notes (title, body, pinned, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  const updateNote = db.prepare(`
    UPDATE notes
    SET title = ?, body = ?, pinned = ?, updated_at = ?
    WHERE id = ?
  `);
  const deleteNote = db.prepare('DELETE FROM notes WHERE id = ?');
  const selectOne = db.prepare(`
    SELECT
      n.id,
      n.title,
      n.body,
      n.pinned,
      n.created_at,
      n.updated_at,
      IFNULL((
        SELECT GROUP_CONCAT(t.name, ',')
        FROM note_tags nt
        JOIN tags t ON t.id = nt.tag_id
        WHERE nt.note_id = n.id
      ), '') AS tags
    FROM notes n
    WHERE n.id = ?
  `);
  const selectMany = db.prepare(`
    SELECT
      n.id,
      n.title,
      n.body,
      n.pinned,
      n.created_at,
      n.updated_at,
      IFNULL((
        SELECT GROUP_CONCAT(t.name, ',')
        FROM note_tags nt
        JOIN tags t ON t.id = nt.tag_id
        WHERE nt.note_id = n.id
      ), '') AS tags
    FROM notes n
    WHERE (? = '' OR n.title LIKE '%' || ? || '%' ESCAPE '\\' OR n.body LIKE '%' || ? || '%' ESCAPE '\\')
      AND (
        ? = ''
        OR EXISTS (
          SELECT 1
          FROM note_tags nt
          JOIN tags t ON t.id = nt.tag_id
          WHERE nt.note_id = n.id AND t.name = ?
        )
      )
    ORDER BY n.pinned DESC, n.updated_at DESC, n.id DESC
  `);
  const selectTags = db.prepare(`
    SELECT t.name, COUNT(nt.note_id) AS count
    FROM tags t
    JOIN note_tags nt ON nt.tag_id = t.id
    GROUP BY t.id
    ORDER BY t.name COLLATE NOCASE, t.name
  `);
  const insertTag = db.prepare('INSERT INTO tags (name) VALUES (?) ON CONFLICT(name) DO NOTHING');
  const selectTagId = db.prepare('SELECT id FROM tags WHERE name = ?');
  const linkTag = db.prepare('INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)');
  const clearTags = db.prepare('DELETE FROM note_tags WHERE note_id = ?');
  const deleteOrphans = db.prepare(`
    DELETE FROM tags
    WHERE NOT EXISTS (SELECT 1 FROM note_tags WHERE note_tags.tag_id = tags.id)
  `);

  function timestamp() {
    return new Date().toISOString();
  }

  function toNote(row) {
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      body: row.body,
      pinned: Boolean(row.pinned),
      tags: row.tags ? String(row.tags).split(',').filter(Boolean) : [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function replaceTags(noteId, tags) {
    clearTags.run(noteId);
    for (const tag of tags) {
      insertTag.run(tag);
      const saved = selectTagId.get(tag);
      linkTag.run(noteId, saved.id);
    }
    deleteOrphans.run();
  }

  function transaction(work) {
    db.exec('BEGIN');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return {
    list({ q = '', tag = '' } = {}) {
      const like = escapeLike(q);
      return selectMany.all(q, like, like, tag, tag).map(toNote);
    },

    tags() {
      return selectTags.all().map((row) => ({
        name: row.name,
        count: Number(row.count),
      }));
    },

    get(id) {
      return toNote(selectOne.get(id));
    },

    create({ title, body = '', tags = [], pinned = false }) {
      return transaction(() => {
        const now = timestamp();
        const result = insertNote.run(title, body, pinned ? 1 : 0, now, now);
        const id = Number(result.lastInsertRowid);
        replaceTags(id, tags);
        return toNote(selectOne.get(id));
      });
    },

    update(id, changes) {
      return transaction(() => {
        const current = toNote(selectOne.get(id));
        if (!current) return null;
        const next = {
          title: changes.title ?? current.title,
          body: changes.body ?? current.body,
          pinned: changes.pinned ?? current.pinned,
          tags: changes.tags ?? current.tags,
        };
        updateNote.run(next.title, next.body, next.pinned ? 1 : 0, timestamp(), id);
        if (changes.tags) replaceTags(id, next.tags);
        return toNote(selectOne.get(id));
      });
    },

    remove(id) {
      return transaction(() => {
        const result = deleteNote.run(id);
        deleteOrphans.run();
        return result.changes > 0;
      });
    },
  };
}
