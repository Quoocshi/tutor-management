import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { mutate } from '../../data/store'
import { acceptRequest, canCounter, cancelRequest, describeProposal, rejectRequest } from '../../domain/requests'
import { fmtDate, fmtDateTime, fmtDayFull, fmtRange, fmtWeekly } from '../../domain/time'
import type { Lesson, Proposal, RequestEvent, Role, ScheduleRequest } from '../../domain/types'
import { useFeedback } from '../../ui/feedback'
import { BackBar, Button, Card, ErrorText, Section, Sheet, TextArea } from '../../ui/kit'
import { RequestBadge } from '../../ui/status'
import { CounterSheet } from './ProposeSheet'
import type { AvailFn } from './SlotPicker'

const TITLE = { makeup: 'Học bù', change: 'Đổi lịch cố định' }

/** Dòng yêu cầu trong danh sách, bấm để mở. */
export const RequestRow = ({ r, role, name }: { r: ScheduleRequest; role: Role; name?: string }) => (
  <Link to={`${role === 'teacher' ? '/gv' : '/ph'}/yeu-cau/${r.id}`} className="flex items-center gap-2 rounded-2xl border border-line bg-white p-4 active:bg-brand-tint">
    <div className="min-w-0 flex-1 space-y-1">
      <div className="flex flex-wrap items-center gap-2"><b>{name ? `${name}: ` : ''}{TITLE[r.kind]}</b><RequestBadge r={r} role={role} /></div>
      <p>{describeProposal(r.proposal)}</p>
    </div>
    <ChevronRight className="shrink-0 text-soft" />
  </Link>
)

const Times = ({ p }: { p: Proposal }) =>
  p.type === 'once' ? (
    <p className="text-lg font-bold">{fmtDayFull(p.date)}<br />{fmtRange(p)}</p>
  ) : (
    <div>
      {p.slots.map((s, i) => <p key={i} className="text-lg font-bold">{fmtWeekly(s)}</p>)}
      <p>Áp dụng từ {fmtDate(p.from)}</p>
    </div>
  )

const ACTION: Record<RequestEvent['action'], string> = {
  propose: 'gửi đề xuất', counter: 'đề xuất giờ khác', accept: 'đồng ý', reject: 'từ chối', cancel: 'hủy yêu cầu',
}

export function RequestView({ r, role, name, missed, avail, today, back, children }: {
  r: ScheduleRequest
  role: Role
  name?: string
  missed?: Lesson
  avail: AvailFn
  today: string
  back: string
  /** Giáo viên xem lịch làm việc ngay tại đây. */
  children?: ReactNode
}) {
  const { report, confirm } = useFeedback()
  const [sheet, setSheet] = useState<'counter' | 'reject' | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const who = (x: Role) => (x === role ? 'Bạn' : x === 'teacher' ? 'Giáo viên' : 'Phụ huynh')
  const myTurn = r.status === 'pending' && r.turn === role
  const lastReject = r.status === 'rejected' ? r.history[r.history.length - 1] : undefined

  return (
    <>
      <BackBar title={r.kind === 'makeup' ? 'Yêu cầu học bù' : 'Yêu cầu đổi lịch'} to={back} />
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">{name && <b className="text-lg">{name}</b>}<RequestBadge r={r} role={role} /></div>
        {r.oldSlots.length > 0 && (
          <div>
            <p className="text-soft">{r.status === 'accepted' ? 'Lịch cũ' : 'Lịch hiện tại (vẫn giữ nguyên)'}</p>
            {r.oldSlots.map((s) => <p key={s.id} className="font-semibold">{fmtWeekly(s)}</p>)}
          </div>
        )}
        {missed && <p>Bù cho buổi nghỉ {fmtDayFull(missed.date)}{missed.offReason ? ` (${missed.offReason})` : ''}.</p>}
        <div className="rounded-xl bg-brand-tint px-4 py-3">
          <p className="text-soft">{r.kind === 'makeup' ? 'Giờ học bù đề xuất' : 'Lịch mới đề xuất'}</p>
          <Times p={r.proposal} />
        </div>
        {lastReject && <p>Lý do từ chối: <b>{lastReject.note}</b></p>}
        {myTurn && (
          <div className="space-y-2">
            <Button full onClick={() => report(mutate((db, c) => acceptRequest(db, c, r.id)), 'Đã đồng ý. Lịch đã được cập nhật.')}>Đồng ý</Button>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-[3] px-2" onClick={() => setSheet('counter')}>Đề xuất giờ khác</Button>
              <Button variant="danger" className="flex-[2] px-2" onClick={() => setSheet('reject')}>Từ chối</Button>
            </div>
          </div>
        )}
        {r.status === 'rejected' && canCounter(r, role) && <Button full onClick={() => setSheet('counter')}>Đề xuất giờ khác</Button>}
        {r.status === 'pending' && !myTurn && (
          <Button
            variant="danger" full
            onClick={async () => {
              if (await confirm({ title: 'Hủy yêu cầu?', body: 'Khung giờ đang giữ chỗ sẽ được trả lại.', yes: 'Hủy yêu cầu', danger: true }))
                report(mutate((db, c) => cancelRequest(db, c, r.id)), 'Đã hủy yêu cầu.')
            }}
          >
            Hủy yêu cầu
          </Button>
        )}
      </Card>
      {children}
      <Section title="Quá trình trao đổi">
        <ol className="space-y-4 border-l-2 border-brand/30 pl-4">
          {r.history.map((h, i) => (
            <li key={i}>
              <p><b>{who(h.by)}</b> {ACTION[h.action]}</p>
              {h.proposal && <p>{describeProposal(h.proposal)}</p>}
              {h.note && <p className="italic">“{h.note}”</p>}
              <p className="text-sm text-soft">{fmtDateTime(h.at)}</p>
            </li>
          ))}
        </ol>
      </Section>
      {sheet === 'counter' && <CounterSheet request={r} avail={avail} today={today} onClose={() => setSheet(null)} />}
      {sheet === 'reject' && (
        <Sheet
          title="Từ chối yêu cầu" onClose={() => setSheet(null)}
          footer={
            <>
              <ErrorText>{error}</ErrorText>
              <Button
                full variant="dangerSolid"
                onClick={() => {
                  const res = mutate((db, c) => rejectRequest(db, c, r.id, reason))
                  if (!res.ok) return setError(res.error)
                  report(res, 'Đã từ chối yêu cầu.')
                  setSheet(null)
                }}
              >
                Từ chối
              </Button>
            </>
          }
        >
          <TextArea label="Lý do từ chối" value={reason} onChange={(v) => { setReason(v); setError('') }} hint="Bên kia sẽ thấy lý do này và có thể đề xuất giờ khác." />
        </Sheet>
      )}
    </>
  )
}
