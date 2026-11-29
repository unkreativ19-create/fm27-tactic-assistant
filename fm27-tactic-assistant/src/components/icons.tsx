import type { ReactNode } from 'react';

const PATHS: Record<string, ReactNode> = {
  dashboard: (
    <>
      <rect x="2" y="2" width="5" height="5" rx="1" />
      <rect x="9" y="2" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="5" height="5" rx="1" />
      <rect x="9" y="9" width="5" height="5" rx="1" />
    </>
  ),
  squads: (
    <>
      <circle cx="8" cy="5" r="2.6" />
      <path d="M2.8 14c0-2.6 2.3-4.2 5.2-4.2s5.2 1.6 5.2 4.2" />
    </>
  ),
  generator: (
    <>
      <path d="M8 1.8v12.4" />
      <path d="M2 8h12" />
      <circle cx="8" cy="8" r="3" />
    </>
  ),
  live: (
    <>
      <path d="M1.8 8h2.6l1.6-4.2 2.2 8.4 1.8-5.2 1.2 1h2.9" />
    </>
  ),
  transfer: (
    <>
      <path d="M2 5h10l-2.2-2.2M14 11H4l2.2 2.2" />
    </>
  ),
  season: (
    <>
      <path d="M3.2 2h9.6v3.2a4.8 4.8 0 0 1-9.6 0z" />
      <path d="M8 10v3.2M5.4 14h5.2" />
    </>
  ),
  matchday: (
    <>
      <rect x="2" y="3" width="12" height="11" rx="1.6" />
      <path d="M2 6.5h12M5.5 1.8v2.4M10.5 1.8v2.4" />
    </>
  ),
  automation: (
    <>
      <path d="M2 5h7a3 3 0 0 1 0 6H6" />
      <path d="M4.5 8.5 2 11l2.5 2.5" />
      <circle cx="13" cy="11" r="2.2" />
    </>
  ),
  export: (
    <>
      <path d="M8 2v8" />
      <path d="M5 7l3 3 3-3" />
      <path d="M2.5 12.5v1.2h11v-1.2" />
    </>
  ),
  settings: (
    <>
      <circle cx="8" cy="8" r="2.4" />
      <path d="M8 1.6v2M8 12.4v2M1.6 8h2M12.4 8h2M3.5 3.5l1.4 1.4M11.1 11.1l1.4 1.4M12.5 3.5l-1.4 1.4M4.9 11.1l-1.4 1.4" />
    </>
  ),
};

export function Icon({ name, size = 18 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name] ?? PATHS.dashboard}
    </svg>
  );
}
