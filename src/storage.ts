import type { StorageAdapter } from './types'

export class MemoryStorage implements StorageAdapter {
  private store = new Map<string, string>()
  get(key: string): string | null { return this.store.get(key) ?? null }
  set(key: string, value: string): void { this.store.set(key, value) }
  remove(key: string): void { this.store.delete(key) }
}

export class LocalStorageAdapter implements StorageAdapter {
  get(key: string): string | null {
    try { return typeof window !== 'undefined' ? localStorage.getItem(key) : null } catch { return null }
  }
  set(key: string, value: string): void {
    try { if (typeof window !== 'undefined') localStorage.setItem(key, value) } catch {}
  }
  remove(key: string): void {
    try { if (typeof window !== 'undefined') localStorage.removeItem(key) } catch {}
  }
}

export function createStorage(type: 'localStorage' | 'memory' | StorageAdapter): StorageAdapter {
  if (type === 'localStorage') return new LocalStorageAdapter()
  if (type === 'memory') return new MemoryStorage()
  return type
}
