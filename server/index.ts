import { createApp } from './app';

const port = Number(process.env.PORT ?? 8787);
const { app } = createApp({ dbPath: process.env.WASL_DB_PATH ?? 'server/database/wasl.db', apiKey: process.env.WASL_API_KEY || undefined });

app.listen(port, () => {
  console.log(`[wasl] mock CRM API on http://localhost:${port}/api (fictional data)`);
});
