import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, fmtMonth } from '../../domain/time'

export function MonthNav({ month, onChange, min, max }: { month: string; onChange: (m: string) => void; min?: string; max?: string }) {
  const btn = 'grid size-11 place-items-center rounded-full border border-line bg-white disabled:opacity-40'
  return (
    <div className="flex items-center justify-between">
      <button type="button" aria-label="Tháng trước" className={btn} disabled={!!min && month <= min} onClick={() => onChange(addMonths(month, -1))}><ChevronLeft /></button>
      <p className="text-lg font-bold" aria-live="polite">Tháng {fmtMonth(month)}</p>
      <button type="button" aria-label="Tháng sau" className={btn} disabled={!!max && month >= max} onClick={() => onChange(addMonths(month, 1))}><ChevronRight /></button>
    </div>
  )
}
