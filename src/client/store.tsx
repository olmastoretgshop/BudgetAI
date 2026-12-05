'use client';

import { createContext, useContext } from 'react';
import type { T } from './i18n';
import type { Account, Category, Lang, Me, Template } from './types';
import type { Currency } from '@/lib/money';

/** App-wide state shared by every screen. */
export interface Screen {
  name: string;
  params?: Record<string, unknown>;
  key: number;
}

export interface ToastOptions {
  action?: { label: string; onClick: () => void };
  error?: boolean;
}

export interface ConfirmOptions {
  text: string;
  confirm?: string;
  danger?: boolean;
}

export interface AppData {
  accounts: Account[];
  categories: Category[];
  templates: Template[];
  /** Central Bank rates (UZS per unit) for "Show amounts in". */
  rates: { day: string | null; table: Partial<Record<Currency, number>>; source: 'cbu' | 'global' | 'mine'; fallback: Currency[] };
}

export interface AppCtx {
  me: Me | null;
  setMe: (m: Me) => void;
  refreshMe: () => Promise<void>;
  lang: Lang;
  t: T;
  data: AppData | null;
  reloadData: () => Promise<void>;
  /** Increases after any change, so open screens re-load what they show. */
  version: number;
  bump: () => void;
  tab: string;
  setTab: (t: string) => void;
  stack: Screen[];
  push: (name: string, params?: Record<string, unknown>) => void;
  pop: () => void;
  resetTo: (tab: string) => void;
  toast: (text: string, opts?: ToastOptions) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
  fail: (err: unknown) => void;
}

export const AppContext = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const c = useContext(AppContext);
  if (!c) throw new Error('useApp outside AppContext');
  return c;
}

/** Lookups used by many screens. */
export function useLookups() {
  const { data } = useApp();
  const accounts = data?.accounts ?? [];
  const categories = data?.categories ?? [];
  return {
    accounts,
    categories,
    account: (id: number | null | undefined) => accounts.find((a) => a.id === id),
    category: (id: number | null | undefined) => categories.find((c) => c.id === id),
  };
}
