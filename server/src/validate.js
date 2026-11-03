const MAX_TITLE = 120;
const MAX_BODY = 20000;
const MAX_TAGS = 8;
const MAX_TAG_LENGTH = 24;
const MAX_QUERY = 80;

export function normalizeTag(raw) {
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function parseTags(input) {
  if (input == null) return { tags: [] };
  if (!Array.isArray(input)) return { error: 'Tags must be a list.' };

  const tags = [];
  for (const entry of input) {
    if (typeof entry !== 'string') return { error: 'Each tag must be text.' };
    const tag = normalizeTag(entry);
    if (!tag) return { error: 'Tags must use letters, numbers, and hyphens.' };
    if (tag.length > MAX_TAG_LENGTH) {
      return { error: `Tags must be ${MAX_TAG_LENGTH} characters or fewer.` };
    }
    if (!tags.includes(tag)) tags.push(tag);
  }

  if (tags.length > MAX_TAGS) return { error: `A note can have at most ${MAX_TAGS} tags.` };
  return { tags };
}

export function parseNoteWrite(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Expected a JSON object.' };
  }

  const value = {};
  const hasTitle = Object.prototype.hasOwnProperty.call(input, 'title');
  const hasBody = Object.prototype.hasOwnProperty.call(input, 'body');
  const hasTags = Object.prototype.hasOwnProperty.call(input, 'tags');
  const hasPinned = Object.prototype.hasOwnProperty.call(input, 'pinned');

  if (!partial && !hasTitle) return { error: 'Title is required.' };
  if (partial && !hasTitle && !hasBody && !hasTags && !hasPinned) {
    return { error: 'Provide a title, body, tags, or pinned state to update.' };
  }

  if (hasTitle || !partial) {
    if (typeof input.title !== 'string' || input.title.trim() === '') {
      return { error: 'Title is required.' };
    }
    const title = input.title.trim().replace(/\s+/g, ' ');
    if (title.length > MAX_TITLE) {
      return { error: `Title must be ${MAX_TITLE} characters or fewer.` };
    }
    value.title = title;
  }

  if (hasBody || !partial) {
    if (input.body == null) {
      value.body = '';
    } else if (typeof input.body !== 'string') {
      return { error: 'Body must be text.' };
    } else if (input.body.length > MAX_BODY) {
      return { error: `Body must be ${MAX_BODY} characters or fewer.` };
    } else {
      value.body = input.body;
    }
  }

  if (hasTags || !partial) {
    const parsed = parseTags(hasTags ? input.tags : []);
    if (parsed.error) return parsed;
    value.tags = parsed.tags;
  }

  if (hasPinned) {
    if (typeof input.pinned !== 'boolean') return { error: 'Pinned must be true or false.' };
    value.pinned = input.pinned;
  }

  return { value };
}

export function parseListQuery(query) {
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  if (q.length > MAX_QUERY) return { error: `Search must be ${MAX_QUERY} characters or fewer.` };

  let tag = '';
  if (typeof query.tag === 'string' && query.tag.trim() !== '') {
    tag = normalizeTag(query.tag);
    if (!tag) return { error: 'Tag filter must use letters, numbers, and hyphens.' };
  }

  return { q, tag };
}

export function escapeLike(value) {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}
