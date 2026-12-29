import { ChevronLeft, X } from 'lucide-react'
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { fmtDate, fromMin, maskDate, parseDmy, toMin } from '../domain/time'
import { WORK_END, WORK_START } from '../domain/schedule'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

const variants = {
  primary: 'bg-brand text-white active:bg-brand-dark',
  pay: 'bg-pay text-white active:bg-pay-dark',
  outline: 'border border-brand/40 bg-white text-brand active:bg-brand-tint',
  soft: 'bg-brand-tint text-brand-dark active:bg-brand/20',
  danger: 'border border-red-300 bg-white text-red-700 active:bg-red-50',
  dangerSolid: 'bg-red-700 text-white active:bg-red-800',
}

export function Button({
  variant = 'primary', full, className, ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; full?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 py-2 text-base leading-snug font-semibold disabled:opacity-45',
        variants[variant], full && 'w-full', className,
      )}
    />
  )
}

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <section className={cx('rounded-2xl border border-line bg-white p-4', className)}>{children}</section>
)

/** Tiêu đề một khu vực trên trang, có thể kèm nút bên phải. */
export const Section = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section className="space-y-3">
    <div className="flex min-h-11 items-center justify-between gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      {action}
    </div>
    {children}
  </section>
)

export type Tone = 'green' | 'blue' | 'amber' | 'red' | 'gray' | 'violet'
const tones: Record<Tone, string> = {
  green: 'bg-emerald-100 text-emerald-900',
  blue: 'bg-sky-100 text-sky-900',
  amber: 'bg-amber-100 text-amber-900',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-stone-200 text-stone-800',
  violet: 'bg-violet-100 text-violet-900',
}
export const Badge = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span className={cx('inline-flex shrink-0 items-center rounded-lg px-2.5 py-1 text-sm font-semibold whitespace-nowrap', tones[tone])}>
    {children}
  </span>
)

export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="space-y-3 rounded-2xl border border-dashed border-stone-300 px-4 py-6 text-center text-soft">
    <p>{children}</p>
    {action}
  </div>
)

export const ErrorText = ({ children, id }: { children?: ReactNode; id?: string }) =>
  children ? (
    <p id={id} role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-base font-medium text-red-800">
      {children}
    </p>
  ) : null

const inputCls =
  'w-full min-h-12 rounded-xl border border-stone-400 bg-white px-3 py-2 text-base placeholder:text-stone-500 focus:border-brand'

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block font-medium">{label}</label>
      {children(id)}
      {hint && <p className="text-sm text-soft">{hint}</p>}
    </div>
  )
}

interface TextProps {
  label: string
  value: string
  onChange: (v: string) => void
  hint?: string
  placeholder?: string
}

export const TextField = ({
  label, value, onChange, hint, inputMode, ...p
}: TextProps & { inputMode?: 'numeric' | 'tel'; maxLength?: number; autoComplete?: string }) => (
  <Field label={label} hint={hint}>
    {(id) => <input id={id} className={inputCls} value={value} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} {...p} />}
  </Field>
)

export const TextArea = ({ label, value, onChange, hint, placeholder, rows = 3 }: TextProps & { rows?: number }) => (
  <Field label={label} hint={hint}>
    {(id) => (
      <textarea id={id} rows={rows} className={inputCls} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    )}
  </Field>
)

export const SelectField = ({
  label, value, onChange, options, hint,
}: Omit<TextProps, 'placeholder'> & { options: { value: string; label: string }[] }) => (
  <Field label={label} hint={hint}>
    {(id) => (
      <select id={id} className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    )}
  </Field>
)

/** Giá trị là chuỗi gõ dở 'dd/mm/yyyy'. Không dùng input date vì mỗi máy hiện một kiểu ngày. */
export const DateField = ({ value, onChange, ...p }: TextProps) => (
  <TextField
    {...p} value={value} inputMode="numeric" placeholder="dd/mm/yyyy" maxLength={10}
    onChange={(v) => onChange(v.length < value.length ? v : maskDate(v))}
  />
)
/** 'dd/mm/yyyy' → ISO; chuỗi rỗng nếu để trống; null nếu sai. */
export const readDate = (v: string) => (v.trim() ? parseDmy(v) : '')
export const showDate = (iso?: string) => (iso ? fmtDate(iso) : '')

const TIMES: string[] = []
for (let m = toMin(WORK_START); m <= toMin(WORK_END); m += 15) TIMES.push(fromMin(m))
export const TimeField = ({ label, value, onChange, allDay }: Omit<TextProps, 'hint' | 'placeholder'> & { allDay?: boolean }) => {
  const list = allDay ? Array.from({ length: 96 }, (_, i) => fromMin(i * 15)) : TIMES
  const all = list.includes(value) ? list : [...list, value].sort()
  return <SelectField label={label} value={value} onChange={onChange} options={all.map((t) => ({ value: t, label: t }))} />
}

export const MoneyField = ({ value, onChange, ...p }: TextProps) => (
  <TextField
    {...p} value={value} inputMode="numeric"
    onChange={(v) => onChange(v.replace(/\D/g, '').slice(0, 9).replace(/^0+/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.'))}
  />
)
export const readMoney = (v: string) => Number(v.replace(/\D/g, ''))
export const showMoney = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** Dãy nút chọn một, luôn hiện đủ lựa chọn. */
export function Segmented<T extends string>({
  value, options, onChange, label,
}: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-xl bg-stone-200 p-1">
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={cx('min-h-11 flex-1 rounded-lg px-1 text-[15px] font-semibold', o.value === value ? 'bg-white text-brand shadow-sm' : 'text-stone-700')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Tấm trượt từ dưới lên, dùng cho mọi biểu mẫu ngắn. */
export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const all = document.querySelectorAll('[role=dialog]')
      if (all[all.length - 1] === ref.current) close.current()
    }
    document.addEventListener('keydown', h)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', h)
      prev?.focus?.()
    }
  }, [])
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end bg-black/45" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        className="frame animate-sheet flex max-h-[92dvh] flex-col rounded-t-3xl bg-paper outline-none"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line py-2 pr-2 pl-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" aria-label="Đóng" onClick={onClose} className="grid size-11 place-items-center rounded-full active:bg-stone-200">
            <X size={22} />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">{children}</div>
        {footer && <div className="space-y-2 border-t border-line bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/** Tiêu đề cho các trang con, có nút quay lại. */
export function BackBar({ title, to }: { title: string; to: string }) {
  const nav = useNavigate()
  return (
    <div className="-mx-1 flex items-center gap-1">
      <button type="button" aria-label="Quay lại" onClick={() => nav(to)} className="grid size-11 shrink-0 place-items-center rounded-full active:bg-stone-200">
        <ChevronLeft size={26} />
      </button>
      <h1 className="text-xl leading-tight font-bold">{title}</h1>
    </div>
  )
}

export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4 py-1.5">
    <span className="text-soft">{label}</span>
    <span className="text-right font-semibold">{children}</span>
  </div>
)

/** Nội dung nhiều dòng do giáo viên nhập. */
export const Lines = ({ text }: { text: string }) => {
  const lines = text.split('\n').map((s) => s.trim()).filter(Boolean)
  if (lines.length < 2) return <p>{lines[0]}</p>
  return <ul className="list-disc space-y-1 pl-5">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
}
