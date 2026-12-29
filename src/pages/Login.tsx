import { ChevronLeft, ChevronRight, GraduationCap, RotateCcw, UsersRound } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useLoginInfo } from '../data/hooks'
import { login, resetDemo } from '../data/store'
import { useFeedback } from '../ui/feedback'
import { Button, Empty, ErrorText, TextField } from '../ui/kit'

type Step = { at: 'role' } | { at: 'pick' } | { at: 'code'; id: string } | { at: 'pin' }

const Back = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="-ml-2 inline-flex min-h-11 items-center gap-1 pr-3 font-semibold text-brand">
    <ChevronLeft /> Quay lại
  </button>
)

const DemoCode = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl border border-dashed border-amber-500 bg-amber-50 px-4 py-3 text-amber-950">{children}</p>
)

function CodeForm({ label, length, error, onSubmit }: { label: string; length: number; error: string; onSubmit: (v: string) => boolean }) {
  const [value, setValue] = useState('')
  const [err, setErr] = useState('')
  return (
    <form
      noValidate className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.length !== length) setErr(`Vui lòng nhập đủ ${length} chữ số.`)
        else if (!onSubmit(value)) {
          setErr(error)
          setValue('')
        }
      }}
    >
      <TextField
        label={label} value={value} inputMode="numeric" maxLength={length} autoComplete="off"
        onChange={(v) => {
          setValue(v.replace(/\D/g, ''))
          setErr('')
        }}
      />
      <ErrorText>{err}</ErrorText>
      <Button type="submit" full>Vào ứng dụng</Button>
    </form>
  )
}

export default function Login() {
  const { pin, students } = useLoginInfo()
  const { confirm, toast } = useFeedback()
  const [step, setStep] = useState<Step>({ at: 'role' })
  const picked = step.at === 'code' ? students.find((s) => s.id === step.id) : undefined

  const roleButton = 'flex min-h-24 w-full items-center gap-4 rounded-2xl px-5 py-4 text-left text-lg font-bold'
  return (
    <div className="frame flex min-h-dvh flex-col bg-paper sm:shadow-xl">
      <div className="bg-brand px-5 pt-10 pb-8 text-white">
        <h1 className="text-3xl leading-tight font-bold">Quản lý gia sư</h1>
        <p className="mt-2 text-white/90">Lịch học, bài tập và học phí của con ở cùng một nơi.</p>
      </div>
      <main className="flex-1 space-y-5 px-5 py-6">
        {step.at === 'role' && (
          <>
            <h2 className="text-xl font-bold">Bạn là ai?</h2>
            <button type="button" className={`${roleButton} bg-brand text-white active:bg-brand-dark`} onClick={() => setStep({ at: 'pick' })}>
              <UsersRound size={34} className="shrink-0" /> <span className="flex-1">Tôi là phụ huynh</span> <ChevronRight />
            </button>
            <button type="button" className={`${roleButton} border-2 border-brand bg-white text-brand active:bg-brand-tint`} onClick={() => setStep({ at: 'pin' })}>
              <GraduationCap size={34} className="shrink-0" /> <span className="flex-1">Tôi là giáo viên</span> <ChevronRight />
            </button>
            <DemoCode>
              Mã demo: giáo viên <b>{pin}</b>
              {students.filter((s) => s.demoCode).map((s) => <span key={s.id} className="block">{s.name}: <b>{s.demoCode}</b></span>)}
            </DemoCode>
          </>
        )}
        {step.at === 'pick' && (
          <>
            <Back onClick={() => setStep({ at: 'role' })} />
            <h2 className="text-xl font-bold">Bạn là phụ huynh của học sinh nào?</h2>
            {students.length === 0 && <Empty>Giáo viên chưa thêm học sinh nào.</Empty>}
            <ul className="space-y-3">
              {students.map((s) => (
                <li key={s.id}>
                  <button
                    type="button" onClick={() => setStep({ at: 'code', id: s.id })}
                    className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-left active:bg-brand-tint"
                  >
                    <span className="flex-1"><b className="block">{s.name}</b><span className="text-soft">{s.grade}</span></span>
                    <ChevronRight className="text-soft" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {step.at === 'code' && picked && (
          <>
            <Back onClick={() => setStep({ at: 'pick' })} />
            <h2 className="text-xl font-bold">{picked.name}, {picked.grade}</h2>
            <CodeForm
              key={picked.id} label="Mã xác minh 6 số" length={6} error="Mã xác minh không đúng. Vui lòng nhập lại hoặc hỏi giáo viên."
              onSubmit={(code) => login({ role: 'parent', studentId: picked.id, code })}
            />
            <DemoCode>
              {picked.demoCode ? <>Mã demo: <b>{picked.demoCode}</b></> : 'Mã do giáo viên cấp, xem trong mục Hồ sơ của học sinh.'}
            </DemoCode>
          </>
        )}
        {step.at === 'pin' && (
          <>
            <Back onClick={() => setStep({ at: 'role' })} />
            <h2 className="text-xl font-bold">Đăng nhập giáo viên</h2>
            <CodeForm label="Mã PIN 4 số" length={4} error="Mã PIN không đúng. Vui lòng nhập lại." onSubmit={(p) => login({ role: 'teacher', pin: p })} />
            <DemoCode>Mã PIN demo: <b>{pin}</b></DemoCode>
          </>
        )}
      </main>
      <footer className="px-5 pb-6 text-center text-soft">
        <Button
          variant="outline" full
          onClick={async () => {
            const ok = await confirm({
              title: 'Khôi phục dữ liệu demo?', body: 'Mọi thay đổi bạn đã thử sẽ bị xóa và trở về dữ liệu mẫu ban đầu.', yes: 'Khôi phục', danger: true,
            })
            if (!ok) return
            resetDemo()
            setStep({ at: 'role' })
            toast('Đã khôi phục dữ liệu demo.')
          }}
        >
          <RotateCcw size={20} /> Khôi phục dữ liệu demo
        </Button>
      </footer>
    </div>
  )
}
