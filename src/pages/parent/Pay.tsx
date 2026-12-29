import { useParams } from 'react-router-dom'
import { useParent } from '../../data/hooks'
import { mutate } from '../../data/store'
import { claimPayment } from '../../domain/actions'
import { addMonths, fmtDate, fmtDateTime, fmtMoney, fmtMonth } from '../../domain/time'
import { useFeedback } from '../../ui/feedback'
import { BackBar, Button, Card, Empty, Row } from '../../ui/kit'
import { FeeBadge, FeeLines } from '../../ui/status'

/** Hình minh họa, không phải mã QR thật: các ô được rải ngẫu nhiên cố định. */
function DemoQr() {
  const n = 25
  const cells: string[] = []
  let seed = 7
  const finder = (x: number, y: number) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      seed = (seed * 1103515245 + 12345) % 2147483648
      if (!finder(x, y) && seed / 2147483648 > 0.52) cells.push(`M${x} ${y}h1v1h-1z`)
    }
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} className="mx-auto w-56 rounded-xl border border-line bg-white" role="img" aria-label="Mã QR minh họa, không dùng để chuyển tiền">
      <path d={cells.join('')} fill="#1c2b29" />
      {[[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => (
        <g key={`${x}-${y}`} fill="none" stroke="#1c2b29"><rect x={x + 0.5} y={y + 0.5} width="6" height="6" /><rect x={x + 2} y={y + 2} width="3" height="3" fill="#1c2b29" stroke="none" /></g>
      ))}
      <rect x="1.5" y="9.5" width="22" height="6" rx="1" fill="#b8430f" />
      <text x="12.5" y="13.9" textAnchor="middle" fontSize="3.9" fontWeight="700" fill="#fff">QR DEMO</text>
    </svg>
  )
}

export default function Pay() {
  const { month } = useParams()
  const v = useParent()
  const { report, confirm } = useFeedback()
  const p = v.periods.find((x) => x.month === month)
  if (!p) return <><BackBar title="Thanh toán" to="/ph/hoc-phi" /><Empty>Không tìm thấy kỳ học phí này.</Empty></>
  const payable = p.status === 'due' || p.status === 'overdue'
  const pay = p.payment

  return (
    <>
      <BackBar title={`Học phí kỳ ${fmtMonth(p.month)}`} to="/ph/hoc-phi" />
      <Card className="space-y-3">
        <FeeBadge status={p.status} />
        <Row label="Số ca đã học">{p.count} ca</Row>
        <FeeLines p={p} fallbackPrice={v.price} />
        <div className="flex items-baseline justify-between border-t border-line pt-3"><b>Tổng cần thanh toán</b><span className="text-2xl font-bold">{fmtMoney(p.total)}</span></div>
        {payable && <p className="text-soft">Hạn thanh toán: hết ngày 05/{fmtMonth(addMonths(p.month, 1))}</p>}
      </Card>

      {p.status === 'not_due' && <Card><p>Tháng này chưa kết thúc nên chưa cần thanh toán. Số tiền trên là tạm tính, bạn có thể thanh toán từ ngày 01/{fmtMonth(addMonths(p.month, 1))}.</p></Card>}
      {p.status === 'none' && <Card><p>Kỳ này không có ca học nào nên không cần thanh toán.</p></Card>}
      {p.status === 'waiting' && pay && (
        <Card className="space-y-1">
          <p className="text-lg font-bold">Chờ giáo viên xác nhận</p>
          <p>Bạn đã báo thanh toán {fmtMoney(pay.claimedAmount!)} lúc {fmtDateTime(pay.claimedAt!)}.</p>
        </Card>
      )}
      {p.status === 'paid' && pay && (
        <Card>
          <p className="mb-1 text-lg font-bold">Giáo viên đã nhận tiền</p>
          <Row label="Số tiền nhận">{fmtMoney(pay.receivedAmount!)}</Row>
          <Row label="Thời gian">{pay.receivedTime} {fmtDate(pay.receivedDate!)}</Row>
          {pay.note && <Row label="Ghi chú">{pay.note}</Row>}
        </Card>
      )}
      {payable && (
        <>
          {pay?.status === 'rejected' && (
            <p className="rounded-2xl bg-red-50 p-4 text-red-900"><b>Giáo viên chưa nhận được tiền.</b> {pay.note}</p>
          )}
          <Card className="space-y-3">
            <DemoQr />
            <p className="text-center font-semibold text-pay">Bản demo, vui lòng không chuyển tiền thật.</p>
            <div>
              <Row label="Ngân hàng">{v.teacher.bank}</Row>
              <Row label="Số tài khoản">{v.teacher.accountNo}</Row>
              <Row label="Chủ tài khoản">{v.teacher.accountName}</Row>
              <Row label="Nội dung">Hoc phi {fmtMonth(p.month)} {v.student.name}</Row>
            </div>
            <Button
              variant="pay" full className="min-h-14 text-lg"
              onClick={async () => {
                const ok = await confirm({
                  title: 'Xác nhận đã thanh toán?', body: `Bạn báo đã chuyển ${fmtMoney(p.total)} cho kỳ ${fmtMonth(p.month)}. Giáo viên sẽ kiểm tra và xác nhận.`, yes: 'Tôi đã chuyển',
                })
                if (ok) report(mutate((db, c) => claimPayment(db, c, v.student.id, p.month)), 'Đã báo giáo viên. Vui lòng chờ xác nhận.')
              }}
            >
              Tôi đã thanh toán
            </Button>
          </Card>
        </>
      )}
    </>
  )
}
