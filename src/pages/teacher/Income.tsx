import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTeacher } from '../../data/hooks'
import { getPeriod } from '../../domain/fees'
import { fmtMoney, monthOf } from '../../domain/time'
import { Card, Empty, Row, Section } from '../../ui/kit'
import { FeeBadge } from '../../ui/status'
import { MonthNav } from '../shared/MonthNav'

export default function Income() {
  const { db, now } = useTeacher()
  const thisMonth = monthOf(now.date)
  const [month, setMonth] = useState(thisMonth)
  const list = db.students
    .map((s) => ({ s, p: getPeriod(db, s.id, month, now.date) }))
    .filter(({ s, p }) => p.count > 0 || p.payment || (s.active && month >= monthOf(s.createdDate)))
  const paid = list.filter((x) => x.p.status === 'paid')
  const collected = paid.reduce((n, x) => n + (x.p.payment!.receivedAmount ?? 0), 0)
  const unpaid = list.filter((x) => x.p.status !== 'paid').reduce((n, x) => n + x.p.total, 0)
  const total = list.reduce((n, x) => n + x.p.total, 0)
  const first = db.lessons.reduce((m, l) => (l.date < m ? l.date : m), now.date)

  return (
    <>
      <h1 className="text-2xl font-bold">Thu nhập</h1>
      <MonthNav month={month} onChange={setMonth} min={monthOf(first)} max={thisMonth} />
      <Card className="space-y-3">
        <div><p className="text-soft">Tổng học phí</p><p className="text-3xl font-bold">{fmtMoney(total)}</p></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-emerald-50 p-3"><p className="text-emerald-900">Đã thu</p><p className="text-lg font-bold text-emerald-900">{fmtMoney(collected)}</p></div>
          <div className="rounded-xl bg-amber-50 p-3"><p className="text-amber-900">Chưa thu</p><p className="text-lg font-bold text-amber-900">{fmtMoney(unpaid)}</p></div>
        </div>
        {collected + unpaid !== total && <Row label="Chênh lệch khi nhận tiền">{collected + unpaid > total ? '+' : ''}{fmtMoney(collected + unpaid - total)}</Row>}
        <Row label="Số ca đã dạy">{list.reduce((n, x) => n + x.p.count, 0)} ca</Row>
        {month === thisMonth && <p className="text-soft">Tháng này chưa kết thúc, số liệu là tạm tính.</p>}
      </Card>
      <Section title="Theo học sinh">
        {!list.length && <Empty>Không có dữ liệu trong tháng này.</Empty>}
        {list.map(({ s, p }) => (
          <Link key={s.id} to={`/gv/thu-nhap/${s.id}`} className="flex items-center gap-2 rounded-2xl border border-line bg-white p-4 active:bg-brand-tint">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2"><b>{s.name}</b><FeeBadge status={p.status} /></div>
              <p>{p.lines.map((l) => `${l.count} ca × ${fmtMoney(l.price)}`).join(' + ') || '0 ca'}</p>
              <p className="text-lg font-bold">{fmtMoney(p.total)}</p>
            </div>
            <ChevronRight className="shrink-0 text-soft" />
          </Link>
        ))}
      </Section>
    </>
  )
}
