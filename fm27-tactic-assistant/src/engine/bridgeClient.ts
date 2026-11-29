export interface BridgeStatus {
  ok: boolean;
  version: string;
  bridge: boolean;
  bridgeError: string;
  fmsave: boolean;
}

export interface BridgeSave {
  name: string;
  path: string;
  sizeMb: number;
  modified: string;
}

export interface BridgeDirectory {
  path: string;
  exists: boolean;
  saves: BridgeSave[];
  error?: string;
}

export interface BridgeScan {
  ok: boolean;
  snapshot?: unknown;
  report?: string;
  summary?: Record<string, number>;
  warnings?: string[];
  error?: string;
  needsFmsave?: boolean;
}

async function request<T>(url: string, init?: RequestInit, timeoutMs = 4000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
    if (!response.ok && response.status >= 500) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function bridgeStatus(): Promise<BridgeStatus | null> {
  return request<BridgeStatus>('/api/health', undefined, 2500);
}

export async function bridgeSaves(): Promise<BridgeDirectory[]> {
  const result = await request<{ ok: boolean; directories: BridgeDirectory[] }>('/api/saves');
  return result?.directories ?? [];
}

export async function bridgeScan(savePath: string): Promise<BridgeScan | null> {
  return request<BridgeScan>(
    '/api/scan',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ savePath }),
    },
    30000,
  );
}
