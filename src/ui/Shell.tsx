import { Bell, LogOut, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useInbox } from '../data/hooks'
import { logout } from '../data/store'
import { useFeedback } from './feedback'
import { cx } from './kit'

export interface Tab {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

export function Shell({ base, name, tabs }: { base: string; name: string; tabs: Tab[] }) {
  const { unread } = useInbox()
  const { confirm } = useFeedback()
  const { pathname } = useLocation()
  // Cần dấu ngoặc nhọn: Chrome mới trả về Promise từ scrollTo, React sẽ tưởng là hàm dọn dẹp.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="frame relative min-h-dvh bg-paper sm:shadow-xl">
      <header className="sticky top-0 z-20 flex min-h-14 items-center gap-1 bg-brand pr-1 pl-4 text-white">
        <p className="min-w-0 flex-1 truncate font-semibold">{name}</p>
        <Link
          to={`${base}/thong-bao`} aria-label={`Thông báo, ${unread} chưa đọc`}
          className="relative grid size-12 place-items-center rounded-full active:bg-white/15"
        >
          <Bell size={24} />
          {unread > 0 && (
            <span className="absolute top-1 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber-300 px-1 text-xs font-bold text-ink">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Link>
        <button
          type="button" aria-label="Đăng xuất" className="grid size-12 place-items-center rounded-full active:bg-white/15"
          onClick={async () => {
            if (await confirm({ title: 'Đăng xuất?', body: 'Dữ liệu demo vẫn được giữ trên trình duyệt này.', yes: 'Đăng xuất' })) logout()
          }}
        >
          <LogOut size={22} />
        </button>
      </header>
      <main className="space-y-6 px-4 pt-4 pb-28"><Outlet /></main>
      <nav className="fixed inset-x-0 bottom-0 z-20">
        <div className="frame flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to} to={to} end={end}
              className={({ isActive }) => cx('flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm', isActive ? 'font-bold text-brand' : 'font-medium text-soft')}
            >
              {({ isActive }) => (
                <>
                  <span className={cx('rounded-full px-4 py-0.5', isActive && 'bg-brand-tint')}><Icon size={22} /></span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
