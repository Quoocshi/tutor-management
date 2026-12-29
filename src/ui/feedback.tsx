import { CircleAlert, CircleCheck } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Result } from '../data/store'
import { Button, Sheet } from './kit'

interface ConfirmOptions {
  title: string
  body: string
  yes: string
  danger?: boolean
}

interface Feedback {
  toast: (text: string, kind?: 'ok' | 'error') => void
  /** Báo kết quả một thao tác; trả về true nếu thành công. */
  report: <T>(r: Result<T>, success?: string) => r is { ok: true; value: T }
  confirm: (o: ConfirmOptions) => Promise<boolean>
}

const Ctx = createContext<Feedback>(null!)
export const useFeedback = () => useContext(Ctx)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null)
  const [ask, setAsk] = useState<(ConfirmOptions & { done: (v: boolean) => void }) | null>(null)
  const timer = useRef(0)

  const toast = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    window.clearTimeout(timer.current)
    setMsg({ text, kind })
    timer.current = window.setTimeout(() => setMsg(null), kind === 'ok' ? 3000 : 5500)
  }, [])

  const api = useMemo<Feedback>(() => ({
    toast,
    report: (r, success): r is never => {
      if (!r.ok) toast(r.error, 'error')
      else if (success) toast(success)
      return r.ok
    },
    confirm: (o) => new Promise((done) => setAsk({ ...o, done })),
  }), [toast])

  const answer = (v: boolean) => {
    ask?.done(v)
    setAsk(null)
  }

  return (
    <Ctx.Provider value={api}>
      {children}
      {ask && (
        <Sheet
          title={ask.title} onClose={() => answer(false)}
          footer={
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => answer(false)}>Không</Button>
              <Button variant={ask.danger ? 'dangerSolid' : 'primary'} className="flex-1" onClick={() => answer(true)}>{ask.yes}</Button>
            </div>
          }
        >
          <p>{ask.body}</p>
        </Sheet>
      )}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-3 z-50 px-3" aria-live="polite">
          {msg && (
            <div className="frame">
              <button
                type="button" onClick={() => setMsg(null)}
                className={`pointer-events-auto flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left font-medium text-white shadow-lg ${msg.kind === 'ok' ? 'bg-emerald-800' : 'bg-red-800'}`}
              >
                {msg.kind === 'ok' ? <CircleCheck className="shrink-0" /> : <CircleAlert className="shrink-0" />}
                <span>{msg.text}</span>
              </button>
            </div>
          )}
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  )
}
