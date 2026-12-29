import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { WORK_END, WORK_START, type Avail, type Candidate } from '../../domain/schedule'
import {
  addDays, fmtDayFull, fmtDayMonth, fmtRange, fmtWeekly, fromMin, mondayOf, nextWeekdayOnOrAfter, timesOverlap, toMin, WEEKDAYS,
  WEEKDAYS_SHORT, weekdayOf,
} from '../../domain/time'
import type { WeeklyTime } from '../../domain/types'
import { cx, DateField, Empty, readDate, Segmented } from '../../ui/kit'

export type AvailFn = (c: Candidate) => Avail

const LABEL: Record<Avail, string> = { free: 'Trống', busy: 'Có lịch', held: 'Đang chờ', past: 'Đã qua' }
const STYLE: Record<Avail, string> = {
  free: 'border-emerald-600 bg-white text-emerald-900 active:bg-emerald-50',
  busy: 'border-transparent bg-stone-200 text-stone-600',
  held: 'border-dashed border-amber-600 bg-amber-50 text-amber-900',
  past: 'border-transparent bg-stone-100 text-stone-600',
}

/** Lưới giờ bắt đầu trong một ngày, mỗi 30 phút một ô. */
function TimeGrid({ duration, stateOf, selected, onPick }: {
  duration: number
  stateOf: (start: string, end: string) => Avail
  selected?: string
  onPick: (start: string, end: string) => void
}) {
  const cells: { start: string; end: string; state: Avail }[] = []
  for (let m = toMin(WORK_START); m + duration <= toMin(WORK_END); m += 30) {
    const start = fromMin(m)
    const end = fromMin(m + duration)
    const state = stateOf(start, end)
    if (state !== 'past') cells.push({ start, end, state })
  }
  if (!cells.length) return <Empty>Ngày này không còn khung giờ nào. Vui lòng chọn ngày khác.</Empty>
  const parts = [
    { name: 'Buổi sáng', list: cells.filter((c) => c.start < '12:00') },
    { name: 'Buổi chiều', list: cells.filter((c) => c.start >= '12:00' && c.start < '17:00') },
    { name: 'Buổi tối', list: cells.filter((c) => c.start >= '17:00') },
  ]
  return (
    <div className="space-y-3">
      {parts.filter((p) => p.list.length).map((p) => (
        <div key={p.name}>
          <p className="mb-1.5 font-medium text-soft">{p.name}</p>
          <div className="grid grid-cols-4 gap-2">
            {p.list.map((c) => {
              const on = selected === c.start && c.state === 'free'
              return (
                <button
                  key={c.start} type="button" disabled={c.state !== 'free'} aria-pressed={on} onClick={() => onPick(c.start, c.end)}
                  className={cx('min-h-13 rounded-xl border text-base leading-tight font-semibold', on ? 'border-brand bg-brand text-white' : STYLE[c.state])}
                >
                  {c.start}
                  <span className="block text-xs font-medium">{on ? 'Đang chọn' : LABEL[c.state]}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

const dayBtn = (on: boolean) =>
  cx('flex min-h-14 flex-col items-center justify-center rounded-xl border text-sm font-semibold disabled:opacity-40', on ? 'border-brand bg-brand text-white' : 'border-line bg-white')

export interface OnceValue {
  date: string
  start: string
  end: string
}

/** Chọn một ngày và giờ cụ thể (học bù). */
export function OncePicker({ avail, today, value, onChange, initialDate, initialDuration = 90 }: {
  avail: AvailFn
  today: string
  value: OnceValue | null
  onChange: (v: OnceValue | null) => void
  initialDate?: string
  initialDuration?: number
}) {
  const [date, setDate] = useState(value?.date ?? initialDate ?? addDays(today, 1))
  const [duration, setDuration] = useState(value ? toMin(value.end) - toMin(value.start) : initialDuration)
  const monday = mondayOf(date)
  const last = addDays(today, 56)
  const go = (d: string) => {
    setDate(d < today ? today : d > last ? last : d)
    onChange(null)
  }
  const durations = [...new Set([60, 90, 120, duration])].sort((a, b) => a - b)
  const nav = 'grid size-11 place-items-center rounded-full border border-line bg-white disabled:opacity-40'
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 font-medium">Thời lượng</p>
        <Segmented
          label="Thời lượng" value={String(duration)} options={durations.map((d) => ({ value: String(d), label: `${d} phút` }))}
          onChange={(v) => {
            setDuration(Number(v))
            onChange(null)
          }}
        />
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <button type="button" aria-label="Tuần trước" className={nav} disabled={monday <= today} onClick={() => go(addDays(monday, -7))}><ChevronLeft /></button>
          <p className="font-semibold">{fmtDayMonth(monday)} đến {fmtDayMonth(addDays(monday, 6))}</p>
          <button type="button" aria-label="Tuần sau" className={nav} disabled={addDays(monday, 7) > last} onClick={() => go(addDays(monday, 7))}><ChevronRight /></button>
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => (
            <button
              key={d} type="button" aria-label={fmtDayFull(d)} aria-pressed={d === date} disabled={d < today || d > last}
              className={dayBtn(d === date)} onClick={() => go(d)}
            >
              <span>{WEEKDAYS_SHORT[weekdayOf(d)]}</span>
              <span className="text-base">{d.slice(8)}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="font-semibold">Giờ bắt đầu, {fmtDayFull(date)}</p>
      <TimeGrid
        duration={duration} selected={value?.date === date ? value.start : undefined}
        stateOf={(start, end) => avail({ type: 'once', date, start, end })}
        onPick={(start, end) => onChange({ date, start, end })}
      />
      <p className="rounded-xl bg-brand-tint px-4 py-3 font-medium" aria-live="polite">
        {value ? <>Đã chọn: {fmtDayFull(value.date)}, {fmtRange(value)}</> : 'Chưa chọn giờ.'}
      </p>
    </div>
  )
}

export interface WeeklyValue {
  /** Chuỗi gõ dở dd/mm/yyyy */
  from: string
  slots: (WeeklyTime | null)[]
}

/** Chọn giờ mới cho từng buổi cố định muốn đổi (đủ số ca). */
export function WeeklyPicker({ avail, today, olds, value, onChange }: {
  avail: AvailFn
  today: string
  olds: WeeklyTime[]
  value: WeeklyValue
  onChange: (v: WeeklyValue) => void
}) {
  const [active, setActive] = useState(0)
  const old = olds[active]
  const chosen = value.slots[active]
  const [weekday, setWeekday] = useState(chosen?.weekday ?? old.weekday)
  const duration = toMin(old.end) - toMin(old.start)
  const from = readDate(value.from) || addDays(today, 1)

  const stateOf = (start: string, end: string): Avail => {
    const t = { weekday, start, end }
    if (olds[active].weekday === weekday && old.start === start) return 'busy'
    if (value.slots.some((s, i) => i !== active && s && s.weekday === weekday && timesOverlap(s, t))) return 'busy'
    return avail({ type: 'weekly', from, ...t })
  }
  return (
    <div className="space-y-4">
      <DateField label="Áp dụng từ ngày" value={value.from} onChange={(v) => onChange({ slots: olds.map(() => null), from: v })} />
      <div className="space-y-2">
        <p className="font-medium">Đã chọn {value.slots.filter(Boolean).length}/{olds.length} ca mới</p>
        {olds.map((o, i) => (
          <button
            key={i} type="button" aria-pressed={i === active}
            onClick={() => {
              setActive(i)
              setWeekday(value.slots[i]?.weekday ?? o.weekday)
            }}
            className={cx('min-h-14 w-full rounded-xl border-2 bg-white px-4 py-2 text-left', i === active ? 'border-brand' : 'border-line')}
          >
            <span className="block text-soft">Cũ: {fmtWeekly(o)}</span>
            <b className={value.slots[i] ? 'text-emerald-800' : ''}>{value.slots[i] ? `Mới: ${fmtWeekly(value.slots[i]!)}` : 'Mới: chọn giờ bên dưới'}</b>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {[1, 2, 3, 4, 5, 6, 7].map((w) => (
          <button key={w} type="button" aria-label={WEEKDAYS[w]} aria-pressed={w === weekday} className={dayBtn(w === weekday)} onClick={() => setWeekday(w)}>
            {WEEKDAYS_SHORT[w]}
          </button>
        ))}
      </div>
      <p className="font-semibold">{WEEKDAYS[weekday]} hằng tuần, giờ bắt đầu ({duration} phút)</p>
      <TimeGrid
        duration={duration} stateOf={stateOf} selected={chosen?.weekday === weekday ? chosen.start : undefined}
        onPick={(start, end) => {
          const slots = value.slots.map((s, i) => (i === active ? { weekday, start, end } : s))
          onChange({ ...value, slots })
          const next = slots.findIndex((s) => !s)
          if (next >= 0) {
            setActive(next)
            setWeekday(olds[next].weekday)
          }
        }}
      />
    </div>
  )
}

/** Mặc định đổi từ Thứ 2 tuần sau để tuần này giữ nguyên lịch cũ. */
export const defaultFrom = (today: string) => nextWeekdayOnOrAfter(addDays(today, 1), 1)
