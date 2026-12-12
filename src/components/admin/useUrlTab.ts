// src/components/admin/useUrlTab.ts — a section switcher whose state lives in the address (/admin/ai?tab=providers), so Back works,
// a link can be shared, and the sidebar can jump straight to a tab. Pages that use it must render inside <Suspense> (see TabbedPage).
'use client';
import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/** Returns [current tab, setTab]. An unknown or missing ?tab= falls back to `def`, so a stale link never shows a blank page. */
export function useUrlTab<T extends string>(valid: readonly T[], def: T): [T, (t: T) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname() || '/admin';
  const raw = params?.get('tab') || '';
  const tab = (valid as readonly string[]).includes(raw) ? (raw as T) : def;
  const setTab = useCallback((t: T) => { router.replace(`${path}?tab=${t}`, { scroll: false }); }, [router, path]);
  return [tab, setTab];
}
