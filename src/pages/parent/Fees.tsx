import { ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useParent } from '../../data/hooks'
import { focusPeriod } from '../../domain/fees'
import { fmtMoney, fmtMonth } from '../../domain/time'
import { Button, Card, Empty, Row, Section } from '../../ui/kit'
import { FeeBadge, FeeLines } from '../../ui/status'

export default function Fees() {
  const { periods, price } = useParent()
  const nav = useNavigate()
  const p = focusPeriod(periods)
  const rest = periods.filter((x) => x !== p)
  return (
    <>
      <h1 className="text-2xl font-bold">Học phí</h1>
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Kỳ {fmtMonth(p.month)}</h2><FeeBadge status={p.status} /></div>
        <div>
          <Row label="Số ca đã dạy">{p.count} ca</Row>
          {p.makeupCount > 0 && <Row label="Trong đó học bù">{p.makeupCount} ca</Row>}
          <Row label="Số buổi nghỉ (không tính tiền)">{p.offCount} buổi</Row>
        </div>
        <FeeLines p={p} fallbackPrice={price} />
        <div className="flex items-baseline justify-between border-t border-line pt-3"><b>Tổng tiền</b><span className="text-2xl font-bold">{fmtMoney(p.total)}</span></div>
        <Button variant="pay" full className="min-h-14 text-lg" onClick={() => nav(`/ph/thanh-toan/${p.month}`)}>THANH TOÁN HỌC PHÍ</Button>
      </Card>
      <Section title="Các kỳ khác">
        {!rest.length && <Empty>Chưa có kỳ học phí nào khác.</Empty>}
        {rest.map((x) => (
          <Link key={x.month} to={`/ph/thanh-toan/${x.month}`} className="flex items-center gap-2 rounded-2xl border border-line bg-white p-4 active:bg-brand-tint">
            <div className="flex-1 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2"><b>Kỳ {fmtMonth(x.month)}</b><FeeBadge status={x.status} /></div>
              <p>{x.count} ca, {fmtMoney(x.total)}</p>
            </div>
            <ChevronRight className="shrink-0 text-soft" />
          </Link>
        ))}
      </Section>
    </>
  )
}
