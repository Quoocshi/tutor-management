import { useState } from 'react'
import { useTeacher } from '../../data/hooks'
import { mutate } from '../../data/store'
import { confirmPayment, rejectPayment } from '../../domain/actions'
import type { Period } from '../../domain/fees'
import { fmtDate, fmtDateTime, fmtMoney, fmtMonth } from '../../domain/time'
import { useFeedback } from '../../ui/feedback'
import { Button, Card, DateField, ErrorText, MoneyField, readDate, readMoney, Row, Sheet, showMoney, TextArea, TimeField } from '../../ui/kit'
import { FeeBadge, FeeLines } from '../../ui/status'

function ConfirmSheet({ p, name, onClose }: { p: Period; name: string; onClose: () => void }) {
  const { now } = useTeacher()
  const { report } = useFeedback()
  const [amount, setAmount] = useState(showMoney(p.total))
  const [date, setDate] = useState(fmtDate(now.date))
  const [time, setTime] = useState(now.time)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const save = () => {
    const d = readDate(date)
    if (!d) return setError('Ngày nhận tiền chưa đúng, cần dạng dd/mm/yyyy.')
    const r = mutate((db, c) => confirmPayment(db, c, p.studentId, p.month, { amount: readMoney(amount), date: d, time, note }))
    if (!r.ok) return setError(r.error)
    report(r, 'Đã xác nhận nhận tiền.')
    onClose()
  }
  return (
    <Sheet title="Xác nhận đã nhận tiền" onClose={onClose} footer={<><ErrorText>{error}</ErrorText><Button full onClick={save}>Đã nhận tiền</Button></>}>
      <div>
        <Row label="Học sinh">{name}</Row>
        <Row label="Kỳ">{fmtMonth(p.month)}, {p.count} ca</Row>
        <Row label="Học phí">{fmtMoney(p.total)}</Row>
      </div>
      {p.payment?.claimedAmount != null && p.payment.claimedAmount !== p.total && (
        <p className="rounded-xl bg-amber-50 p-3 text-amber-950">Phụ huynh báo đã chuyển {fmtMoney(p.payment.claimedAmount)}, khác với học phí hiện tại vì buổi học hoặc đơn giá đã được sửa sau đó.</p>
      )}
      <MoneyField label="Số tiền đã nhận (₫)" value={amount} onChange={(v) => { setAmount(v); setError('') }} />
      <div className="grid grid-cols-2 gap-3">
        <DateField label="Ngày nhận" value={date} onChange={(v) => { setDate(v); setError('') }} />
        <TimeField label="Giờ nhận" value={time} onChange={setTime} allDay />
      </div>
      <TextArea label="Ghi chú" value={note} onChange={(v) => { setNote(v); setError('') }} rows={2} hint="Bắt buộc nếu số tiền khác học phí." />
      <p className="text-soft">Sau khi xác nhận, trạng thái các buổi học trong kỳ này sẽ bị khóa.</p>
    </Sheet>
  )
}

/** Thẻ học phí một kỳ của một học sinh, kèm nút xác nhận khi cần. */
export function PeriodCard({ p, title, price }: { p: Period; title: string; price: number }) {
  const { db } = useTeacher()
  const { report } = useFeedback()
  const [sheet, setSheet] = useState<'confirm' | 'reject' | null>(null)
  const [note, setNote] = useState('Chưa thấy tiền về tài khoản, phụ huynh kiểm tra lại giúp.')
  const [error, setError] = useState('')
  const name = db.students.find((s) => s.id === p.studentId)?.name ?? ''
  const open = p.status === 'due' || p.status === 'overdue' || p.status === 'waiting'
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-lg">{title}</b><FeeBadge status={p.status} /></div>
      <FeeLines p={p} fallbackPrice={price} />
      <div className="flex items-baseline justify-between border-t border-line pt-2"><span>Tổng tiền</span><b className="text-xl">{fmtMoney(p.total)}</b></div>
      {p.status === 'waiting' && <p>Phụ huynh báo đã chuyển {fmtMoney(p.payment!.claimedAmount!)} lúc {fmtDateTime(p.payment!.claimedAt!)}.</p>}
      {p.status === 'paid' && (
        <p className="text-soft">
          Đã nhận {fmtMoney(p.payment!.receivedAmount!)} lúc {p.payment!.receivedTime} {fmtDate(p.payment!.receivedDate!)}.{p.payment!.note && ` Ghi chú: ${p.payment!.note}`}
        </p>
      )}
      {open && (
        <div className="flex gap-2">
          <Button className="flex-1" variant={p.status === 'waiting' ? 'primary' : 'outline'} onClick={() => setSheet('confirm')}>Đã nhận tiền</Button>
          {p.status === 'waiting' && <Button variant="danger" onClick={() => setSheet('reject')}>Chưa nhận được</Button>}
        </div>
      )}
      {sheet === 'confirm' && <ConfirmSheet p={p} name={name} onClose={() => setSheet(null)} />}
      {sheet === 'reject' && (
        <Sheet
          title="Chưa nhận được tiền" onClose={() => setSheet(null)}
          footer={
            <>
              <ErrorText>{error}</ErrorText>
              <Button
                full variant="dangerSolid"
                onClick={() => {
                  const r = mutate((d, c) => rejectPayment(d, c, p.studentId, p.month, note))
                  if (!r.ok) return setError(r.error)
                  report(r, 'Đã báo lại cho phụ huynh.')
                  setSheet(null)
                }}
              >
                Báo phụ huynh
              </Button>
            </>
          }
        >
          <TextArea label="Lời nhắn cho phụ huynh" value={note} onChange={setNote} />
        </Sheet>
      )}
    </Card>
  )
}
