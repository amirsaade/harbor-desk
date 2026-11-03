async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error('The API is unreachable. Start it with npm run dev.');
  }

  if (response.status === 204) return null;
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('The API returned an unexpected response.');
    }
  }
  if (!response.ok) throw new Error(data?.error || 'Request failed.');
  return data;
}

export function listNotes({ q = '', tag = '' } = {}) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (tag) params.set('tag', tag);
  const query = params.toString();
  return request(query ? `/api/notes?${query}` : '/api/notes');
}

export function listTags() {
  return request('/api/tags');
}

export function createNote(note) {
  return request('/api/notes', {
    method: 'POST',
    body: JSON.stringify(note),
  }).then((data) => data.note);
}

export function updateNote(id, changes) {
  return request(`/api/notes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  }).then((data) => data.note);
}

export function deleteNote(id) {
  return request(`/api/notes/${id}`, { method: 'DELETE' });
}
