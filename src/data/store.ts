import { useSyncExternalStore } from 'react'
import { dailyTick } from '../domain/actions'
import { createSeed, DB_VERSION } from '../domain/seed'
import { vnNow } from '../domain/time'
import { RuleError, type Actor, type Ctx, type DB } from '../domain/types'
import { repository } from './repository'

export type Session = { role: 'teacher'; pin: string } | { role: 'parent'; studentId: string; code: string }

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

interface State {
  db: DB
  session: Session | null
  /** Đổi mỗi phút để giao diện theo kịp giờ và ngày mới. */
  minute: string
}

const SESSION_KEY = 'gia-su-phien'

// Phiên đăng nhập nằm ở sessionStorage: mỗi tab một vai trò, tải lại trang vẫn còn.
function loadSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')
  } catch {
    return null
  }
}

function saveSession(s: Session | null) {
  try {
    if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* bị chặn: phiên chỉ sống đến khi tải lại trang */
  }
}

/** Đọc dữ liệu mới nhất; tạo dữ liệu mẫu nếu chưa có, hoặc nếu dữ liệu mẫu cũ chưa ai đụng tới. */
function readDb(): DB {
  const now = vnNow()
  const saved = repository.load()
  if (!saved || saved.version !== DB_VERSION || (!saved.touched && saved.seedDate !== now.date)) {
    const db = createSeed(now)
    repository.save(db)
    return db
  }
  const before = saved.lessons.length + saved.notices.length
  dailyTick(saved, now)
  if (saved.lessons.length + saved.notices.length !== before) repository.save(saved)
  return saved
}

let state: State = { db: readDb(), session: loadSession(), minute: vnNow().iso.slice(0, 16) }
const listeners = new Set<() => void>()
function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

repository.subscribe(() => set({ db: readDb() }))
const refreshTime = () => {
  const minute = vnNow().iso.slice(0, 16)
  if (minute !== state.minute) set({ minute, db: readDb() })
}
setInterval(refreshTime, 10_000)
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && refreshTime())

export const useStore = () =>
  useSyncExternalStore((l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, () => state)

/** Mã được đối chiếu lại mỗi lần, nên giáo viên đổi mã thì phiên cũ hết hiệu lực ngay. */
export function actorOf(db: DB, s: Session | null): Actor | null {
  if (s?.role === 'teacher') return s.pin === db.teacher.pin ? { role: 'teacher' } : null
  if (s?.role === 'parent')
    return db.students.some((x) => x.id === s.studentId && x.code === s.code) ? { role: 'parent', studentId: s.studentId } : null
  return null
}

/**
 * Chạy một thao tác nghiệp vụ trên dữ liệu mới nhất. Vi phạm quy tắc thì không lưu gì cả.
 * Người thực hiện lấy từ phiên đăng nhập, màn hình không tự khai được.
 */
export function mutate<T>(fn: (db: DB, ctx: Ctx) => T): Result<T> {
  const db = readDb()
  const actor = actorOf(db, state.session)
  if (!actor) return { ok: false, error: 'Phiên đăng nhập đã hết hiệu lực.' }
  try {
    const value = fn(db, { now: vnNow(), actor })
    db.touched = true
    repository.save(db)
    set({ db })
    return { ok: true, value }
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, error: e.message }
    console.error(e)
    return { ok: false, error: 'Có lỗi xảy ra. Vui lòng thử lại.' }
  }
}

export function login(s: Session): boolean {
  if (!actorOf(state.db, s)) return false
  saveSession(s)
  set({ session: s })
  return true
}

export function logout() {
  saveSession(null)
  set({ session: null })
}

export function resetDemo() {
  const db = createSeed(vnNow())
  repository.save(db)
  set({ db })
}
