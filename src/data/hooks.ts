import { useMemo } from 'react'
import { vnNow } from '../domain/time'
import { inboxOf } from '../domain/actions'
import { buildParentView, type ParentView } from './parentView'
import { actorOf, useStore } from './store'

export function useActor() {
  const { db, session } = useStore()
  return actorOf(db, session)
}

/** Chỉ dùng trong các màn dưới /gv (đã được chặn ở Router). */
export function useTeacher() {
  const { db } = useStore()
  return { db, now: vnNow() }
}

/** Chỉ dùng trong các màn dưới /ph. Trả về đúng dữ liệu của con. */
export function useParent(): ParentView {
  const { db, session, minute } = useStore()
  const id = session?.role === 'parent' ? session.studentId : ''
  const view = useMemo(() => buildParentView(db, id, vnNow()), [db, id, minute])
  if (!view) throw new Error('Chưa đăng nhập')
  return view
}

export function useInbox() {
  const { db } = useStore()
  const actor = useActor()
  const to = actor ? inboxOf({ actor }) : ''
  const list = db.notices.filter((n) => n.to === to)
  return { list, unread: list.filter((n) => !n.read).length }
}

/** Màn đăng nhập chỉ nhận tên, lớp và mã của học sinh mẫu. */
export function useLoginInfo() {
  const { db } = useStore()
  return {
    pin: db.teacher.pin,
    students: db.students.map((s) => ({ id: s.id, name: s.name, grade: s.grade, demoCode: s.demo ? s.code : undefined })),
  }
}
