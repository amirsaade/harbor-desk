import { createApp } from './app.js';

const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST || '127.0.0.1';
const app = createApp();

app.listen(port, host, () => {
  console.log(`Harbor API listening on http://${host}:${port}`);
});
