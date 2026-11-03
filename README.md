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

The API creates `server/data/harbor.db` the first time it starts.

## Tests

```bash
npm test
```
