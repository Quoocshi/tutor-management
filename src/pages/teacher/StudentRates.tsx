import { useState } from 'react'
import { useTeacher } from '../../data/hooks'
import { mutate } from '../../data/store'
import { removeFutureRate, setRate } from '../../domain/actions'
import { listPeriods, priceAt } from '../../domain/fees'
import { fmtDate, fmtMoney, fmtMonth } from '../../domain/time'
import type { Student } from '../../domain/types'
import { useFeedback } from '../../ui/feedback'
import { Badge, Button, Card, DateField, ErrorText, MoneyField, readDate, readMoney, Section, Sheet } from '../../ui/kit'
import { PeriodCard } from './ReceiptSheet'

function RateSheet({ studentId, today, onClose }: { studentId: string; today: string; onClose: () => void }) {
  const { report } = useFeedback()
  const [amount, setAmount] = useState('')
  const [from, setFrom] = useState(fmtDate(today))
  const [error, setError] = useState('')
  const save = () => {
    if (!amount) return setError('Vui lòng nhập đơn giá mới.')
    const f = readDate(from)
    if (!f) return setError('Ngày áp dụng chưa đúng, cần dạng dd/mm/yyyy.')
    const r = mutate((db, c) => setRate(db, c, studentId, readMoney(amount), f))
    if (!r.ok) return setError(r.error)
    report(r, 'Đã lưu đơn giá mới.')
    onClose()
  }
  return (
    <Sheet title="Đổi đơn giá" onClose={onClose} footer={<><ErrorText>{error}</ErrorText><Button full onClick={save}>Lưu đơn giá</Button></>}>
      <MoneyField label="Đơn giá mới mỗi ca (₫)" value={amount} onChange={(v) => { setAmount(v); setError('') }} />
      <DateField label="Áp dụng từ ngày" value={from} onChange={(v) => { setFrom(v); setError('') }} hint="Các buổi trước ngày này vẫn tính theo giá cũ." />
    </Sheet>
  )
}

export function RatesTab({ s }: { s: Student }) {
  const { db, now } = useTeacher()
  const { report, confirm } = useFeedback()
  const [open, setOpen] = useState(false)
  const price = priceAt(db.rates, s.id, now.date)
  const rates = db.rates.filter((r) => r.studentId === s.id).sort((a, b) => (a.from > b.from ? -1 : 1))
  const current = rates.find((r) => r.from <= now.date) ?? rates[rates.length - 1]
  return (
    <>
      <Section title="Đơn giá">
        <Card className="space-y-3">
          <p className="text-3xl font-bold">{fmtMoney(price)}<span className="text-base font-medium text-soft">/ca</span></p>
          <ul className="divide-y divide-line">
            {rates.map((r) => (
              <li key={r.id} className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-1">
                <span>{fmtMoney(r.amount)} từ {fmtDate(r.from)}</span>
                {r === current ? <Badge tone="green">Đang áp dụng</Badge> : r.from > now.date ? (
                  <Button
                    variant="danger" className="min-h-11"
                    onClick={async () => {
                      if (await confirm({ title: 'Xóa đơn giá này?', body: `${fmtMoney(r.amount)}/ca dự kiến từ ${fmtDate(r.from)}.`, yes: 'Xóa', danger: true }))
                        report(mutate((d, c) => removeFutureRate(d, c, r.id)), 'Đã xóa đơn giá.')
                    }}
                  >
                    Xóa
                  </Button>
                ) : <Badge tone="gray">Giá cũ</Badge>}
              </li>
            ))}
          </ul>
          <Button full variant="outline" onClick={() => setOpen(true)}>Đổi đơn giá</Button>
        </Card>
      </Section>
      <Section title="Các kỳ học phí">
        {listPeriods(db, s.id, now.date).map((p) => <PeriodCard key={p.month} p={p} title={`Kỳ ${fmtMonth(p.month)}`} price={price} />)}
      </Section>
      {open && <RateSheet studentId={s.id} today={now.date} onClose={() => setOpen(false)} />}
    </>
  )
}
