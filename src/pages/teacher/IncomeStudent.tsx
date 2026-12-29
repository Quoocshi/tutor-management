import { useParams } from 'react-router-dom'
import { useTeacher } from '../../data/hooks'
import { listPeriods, priceAt } from '../../domain/fees'
import { fmtMoney, fmtMonth } from '../../domain/time'
import { BackBar, Card, Empty, Row, Section } from '../../ui/kit'
import { PeriodCard } from './ReceiptSheet'

export default function IncomeStudent() {
  const { id } = useParams()
  const { db, now } = useTeacher()
  const s = db.students.find((x) => x.id === id)
  if (!s) return <><BackBar title="Thu nhập" to="/gv/thu-nhap" /><Empty>Không tìm thấy học sinh này.</Empty></>
  const periods = listPeriods(db, s.id, now.date)
  const paid = periods.filter((p) => p.status === 'paid').reduce((n, p) => n + (p.payment!.receivedAmount ?? 0), 0)
  const unpaid = periods.filter((p) => p.status !== 'paid').reduce((n, p) => n + p.total, 0)
  return (
    <>
      <BackBar title={`Học phí của ${s.name}`} to="/gv/thu-nhap" />
      <Card>
        <Row label="Đã thu">{fmtMoney(paid)}</Row>
        <Row label="Chưa thu (gồm tháng này)">{fmtMoney(unpaid)}</Row>
      </Card>
      <Section title="Theo từng tháng">
        {periods.map((p) => <PeriodCard key={p.month} p={p} title={`Kỳ ${fmtMonth(p.month)}`} price={priceAt(db.rates, s.id, now.date)} />)}
      </Section>
    </>
  )
}
