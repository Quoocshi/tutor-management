import type { DB } from '../domain/types'

/**
 * Nơi duy nhất chạm vào chỗ lưu dữ liệu. Muốn dùng API thật thì viết một lớp khác cùng giao diện này
 * và đổi dòng `repository` ở cuối file (xem README, mục "Thay bằng API thật").
 */
export interface Repository {
  load(): DB | null
  save(db: DB): void
  /** Gọi lại khi nơi khác (tab khác) thay đổi dữ liệu. */
  subscribe(onChange: () => void): () => void
}

const KEY = 'gia-su-demo'

class LocalStorageRepository implements Repository {
  /** Dùng tạm khi trình duyệt chặn localStorage. */
  private memory: string | null = null

  load(): DB | null {
    let raw = this.memory
    try {
      raw = localStorage.getItem(KEY) ?? this.memory
    } catch {
      /* bị chặn: dùng bộ nhớ tạm */
    }
    if (!raw) return null
    try {
      return JSON.parse(raw) as DB
    } catch {
      return null
    }
  }

  save(db: DB) {
    const raw = JSON.stringify(db)
    try {
      localStorage.setItem(KEY, raw)
      this.memory = null
    } catch {
      this.memory = raw
    }
  }

  subscribe(onChange: () => void) {
    const h = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) onChange()
    }
    window.addEventListener('storage', h)
    return () => window.removeEventListener('storage', h)
  }
}

export const repository: Repository = new LocalStorageRepository()
