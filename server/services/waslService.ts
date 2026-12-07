import { buildInitialState, STATE_VERSION } from '../../src/services/seed';
import type { AppState, RoleId } from '../../src/types/domain';
import { StateStore } from '../database/stateStore';

/**
 * Thin wrapper around the shared domain service: every mutation is a pure
 * function (state -> state) that is persisted after it succeeds. Requests are
 * handled synchronously, so mutations are serialised by the event loop.
 */
export class WaslService {
  private state: AppState;

  constructor(private store: StateStore) {
    const loaded = store.load();
    this.state = loaded && loaded.version === STATE_VERSION ? loaded : this.seed();
  }

  private seed() {
    const s = buildInitialState();
    this.store.save(s);
    return s;
  }

  get(): AppState {
    return this.state;
  }

  /** Runs a domain mutation as the given (simulated) role and persists the result. */
  mutate<T>(role: RoleId | undefined, fn: (s: AppState) => { state: AppState; result: T }): T {
    const base = role ? { ...this.state, role } : this.state;
    const { state, result } = fn(base);
    this.state = { ...state, role: this.state.role };
    this.store.save(this.state);
    return result;
  }

  reset() {
    this.state = this.seed();
    return this.state;
  }
}
