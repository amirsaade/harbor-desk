# Harbor

Harbor is a notes desk that runs on your machine. Notes stay in a local SQLite file. The web client talks to a small API on localhost.

## Requirements

- Node.js 22 or newer

## Run it locally

```bash
npm install
npm run dev
```

- Web client: http://127.0.0.1:5173
- API: http://127.0.0.1:8787

The API creates `server/data/harbor.db` the first time it starts. Delete that file to wipe the desk. `PORT` changes the API port. `HARBOR_DB` points the API at a different SQLite file. The web dev server proxies `/api` to `http://127.0.0.1:8787`, so leave the API on that address while using `npm run dev`.

## Tests

```bash
npm test
```

## Using the desk

- Create, edit, and delete notes.
- Search by words in the title or body. A search for `100%` matches that character instead of treating `%` as a wildcard.
- Add tags as comma-separated words. Harbor stores them in lowercase and turns spaces into hyphens.
- Filter the list by clicking a tag.
- Pin a note to keep it above the others.

## API

Successful delete responds with `204` and an empty body. Everything else is JSON. Failures look like `{ "error": "Title is required." }`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Liveness check |
| GET | `/api/notes?q=&tag=` | List notes, pinned first |
| POST | `/api/notes` | Create a note |
| GET | `/api/notes/:id` | Read one note |
| PATCH | `/api/notes/:id` | Update any of `title`, `body`, `tags`, or `pinned` |
| DELETE | `/api/notes/:id` | Delete a note |
| GET | `/api/tags` | List tags that are still attached to a note |

Create body:

```json
{
  "title": "Pier notes",
  "body": "Tide was high.",
  "tags": ["field", "harbor walk"],
  "pinned": false
}
```

`title` is required and must be 120 characters or fewer. `body` can be empty and must be 20000 characters or fewer. A note can have up to 8 tags. A stored note looks like this:

```json
{
  "id": 1,
  "title": "Pier notes",
  "body": "Tide was high.",
  "pinned": false,
  "tags": ["field", "harbor-walk"],
  "createdAt": "2026-11-03T11:00:00.000Z",
  "updatedAt": "2026-11-03T11:00:00.000Z"
}
```
