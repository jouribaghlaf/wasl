/**
 * Browser state store (zustand). Wraps the pure domain service and persists
 * the demo state to localStorage. If storage is unavailable (private mode,
 * sandboxed iframe) the app keeps working in memory.
 */
import { create } from 'zustand';
import type { AppState } from '@/types/domain';
import { appConfig } from '@/config/app.config';
import { buildInitialState, STATE_VERSION } from '@/services/seed';
import { DomainError } from '@/services/domain';

function safeStorage(): Storage | null {
  try {
    const k = '__wasl_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return null;
  }
}

function load(): AppState {
  const st = typeof window !== 'undefined' ? safeStorage() : null;
  if (st) {
    try {
      const raw = st.getItem(appConfig.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        if (parsed.version === STATE_VERSION) return parsed;
      }
    } catch {
      /* corrupted state → rebuild */
    }
  }
  return buildInitialState();
}

function persist(s: AppState) {
  const st = typeof window !== 'undefined' ? safeStorage() : null;
  if (!st) return;
  try {
    st.setItem(appConfig.storageKey, JSON.stringify(s));
  } catch {
    /* quota exceeded — keep in memory */
  }
}

export interface Toast {
  id: number;
  tone: 'success' | 'error' | 'info';
  text: string;
}

interface Store {
  state: AppState;
  toasts: Toast[];
  /** Apply a domain operation; returns false and shows an error toast on failure. */
  apply: (fn: (s: AppState) => AppState, success?: string) => boolean;
  /** Same as apply but returns a value produced by the operation. */
  run: <T>(fn: (s: AppState) => { state: AppState } & T, success?: string) => T | null;
  reset: () => void;
  toast: (tone: Toast['tone'], text: string) => void;
  dismiss: (id: number) => void;
}

let toastId = 0;

export const useWasl = create<Store>((set, get) => ({
  state: load(),
  toasts: [],
  apply(fn, success) {
    try {
      const next = fn(get().state);
      persist(next);
      set({ state: next });
      if (success) get().toast('success', success);
      return true;
    } catch (e) {
      get().toast('error', e instanceof DomainError ? e.message : 'تعذر تنفيذ العملية');
      if (!(e instanceof DomainError)) console.error(e);
      return false;
    }
  },
  run(fn, success) {
    try {
      const out = fn(get().state);
      persist(out.state);
      set({ state: out.state });
      if (success) get().toast('success', success);
      return out;
    } catch (e) {
      get().toast('error', e instanceof DomainError ? e.message : 'تعذر تنفيذ العملية');
      if (!(e instanceof DomainError)) console.error(e);
      return null;
    }
  },
  reset() {
    const fresh = buildInitialState();
    persist(fresh);
    set({ state: fresh });
  },
  toast(tone, text) {
    const id = ++toastId;
    set({ toasts: [...get().toasts, { id, tone, text }] });
    setTimeout(() => get().dismiss(id), 4200);
  },
  dismiss(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
}));

export const useAppState = () => useWasl((s) => s.state);
