import { getContext } from 'svelte';
import type { WhatsnextStore } from './stores/whatsnext.svelte';

export const clientContext = Symbol('whatsnext-client');
export const storeContext = Symbol('whatsnext-store');
export const weaveContext = Symbol('whatsnext-weave');

/** The store that App.svelte puts in context. Only call it in a component that renders after connection. */
export function getStore(): WhatsnextStore {
  const store = getContext<{ store?: WhatsnextStore } | undefined>(storeContext)?.store;
  if (!store) throw new Error('whatsnext: no store in context');
  return store;
}

/** What a component can ask of Moss. `addToPocket` is absent outside Moss. */
export interface WeaveContext {
  profilesClient?: unknown;
  /** Puts the prioritization in the Moss pocket. */
  addToPocket?: (roundHash: string) => void;
}

export function getWeave(): WeaveContext {
  return getContext<WeaveContext | undefined>(weaveContext) ?? {};
}
