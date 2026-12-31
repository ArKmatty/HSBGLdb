"use client";
import type { ComponentProps, MouseEvent } from 'react';
import { pageview } from '@vercel/analytics';

// Custom events need a paid plan, so a click is counted as a visit to the virtual page /kofi.
const count = () => pageview({ route: '/kofi', path: '/kofi' });
// Middle click opens the link too.
const countMiddle = (e: MouseEvent) => { if (e.button === 1) count(); };

export default function KofiLink(props: Readonly<ComponentProps<'a'>>) {
  return (
    <a {...props} href="https://ko-fi.com/arkmattydev" target="_blank" rel="noopener noreferrer" onClick={count} onAuxClick={countMiddle} />
  );
}
