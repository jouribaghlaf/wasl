import { DatabaseSync } from 'node:sqlite';
import type { AppState } from '../../src/types/domain';

/**
 * Persists the demo state in SQLite (node:sqlite, no native build step).
 * The prototype stores the whole AppState as one JSON document plus an
 * append-only API audit table; a production system would normalise the
 * entities into their own tables (see docs/architecture.md).
 */
export class StateStore {
  private db: DatabaseSync;

  constructor(path = ':memory:') {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS app_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        version INTEGER NOT NULL,
        json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS api_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at TEXT NOT NULL,
        method TEXT NOT NULL,
        path TEXT NOT NULL,
        status INTEGER NOT NULL
      );
    `);
  }

  load(): AppState | null {
    const row = this.db.prepare('SELECT json FROM app_state WHERE id = 1').get() as { json: string } | undefined;
    return row ? (JSON.parse(row.json) as AppState) : null;
  }

  save(state: AppState) {
    this.db
      .prepare('INSERT INTO app_state (id, version, json, updated_at) VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET version = excluded.version, json = excluded.json, updated_at = excluded.updated_at')
      .run(state.version, JSON.stringify(state), new Date().toISOString());
  }

  log(method: string, path: string, status: number) {
    this.db.prepare('INSERT INTO api_log (at, method, path, status) VALUES (?, ?, ?, ?)').run(new Date().toISOString(), method, path, status);
  }

  close() {
    this.db.close();
  }
}
