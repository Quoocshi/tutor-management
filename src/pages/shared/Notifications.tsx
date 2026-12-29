import { BookOpen, CalendarClock, CalendarPlus, NotebookPen, Wallet, type LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useInbox } from '../../data/hooks'
import { mutate } from '../../data/store'
import { markRead } from '../../domain/actions'
import { fmtDateTime } from '../../domain/time'
import type { NoticeType } from '../../domain/types'
import { Button, cx, Empty } from '../../ui/kit'

const ICON: Record<NoticeType, LucideIcon> = {
  schedule: CalendarClock, makeup: CalendarPlus, homework: NotebookPen, content: BookOpen, fee: Wallet,
}

export default function Notifications() {
  const { list, unread } = useInbox()
  const nav = useNavigate()
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Thông báo</h1>
        {unread > 0 && <Button variant="soft" onClick={() => mutate((db, c) => markRead(db, c))}>Đọc tất cả</Button>}
      </div>
      {!list.length && <Empty>Chưa có thông báo nào.</Empty>}
      <ul className="space-y-2">
        {list.map((n) => {
          const Icon = ICON[n.type]
          return (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => {
                  mutate((db, c) => markRead(db, c, n.id))
                  nav(n.link)
                }}
                className={cx('flex w-full gap-3 rounded-2xl border p-4 text-left active:bg-brand-tint', n.read ? 'border-line bg-white' : 'border-brand/50 bg-brand-tint')}
              >
                <Icon className="mt-0.5 shrink-0 text-brand" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <b>{n.title}</b>
                    {!n.read && <span className="shrink-0 rounded bg-brand px-1.5 text-sm font-semibold text-white">Mới</span>}
                  </span>
                  <span className="block">{n.body}</span>
                  <span className="block text-sm text-soft">{fmtDateTime(n.at)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
