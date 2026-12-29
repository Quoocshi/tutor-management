import { BookOpen, CalendarDays, House, LayoutDashboard, Users, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useActor, useParent, useTeacher } from './data/hooks'
import type { Role } from './domain/types'
import Login from './pages/Login'
import ParentFees from './pages/parent/Fees'
import ParentHome from './pages/parent/Home'
import ParentPay from './pages/parent/Pay'
import ParentRequest from './pages/parent/Request'
import ParentSchedule from './pages/parent/Schedule'
import ParentStudy from './pages/parent/Study'
import Notifications from './pages/shared/Notifications'
import TeacherCalendar from './pages/teacher/Calendar'
import TeacherIncome from './pages/teacher/Income'
import TeacherIncomeStudent from './pages/teacher/IncomeStudent'
import TeacherOverview from './pages/teacher/Overview'
import TeacherRequest from './pages/teacher/Request'
import TeacherStudent from './pages/teacher/Student'
import TeacherStudentNew from './pages/teacher/StudentNew'
import TeacherStudents from './pages/teacher/Students'
import { Shell } from './ui/Shell'

const HOME: Record<Role, string> = { parent: '/ph', teacher: '/gv' }

/** Gõ thẳng URL của vai trò khác, hoặc chưa đăng nhập, đều bị đưa về đúng chỗ. */
function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const actor = useActor()
  if (!actor) return <Navigate to="/" replace />
  if (actor.role !== role) return <Navigate to={HOME[actor.role]} replace />
  return children
}

function ParentShell() {
  const { student } = useParent()
  return (
    <Shell
      base="/ph" name={`Phụ huynh · ${student.name}`}
      tabs={[
        { to: '/ph', label: 'Trang chủ', icon: House, end: true },
        { to: '/ph/hoc-tap', label: 'Học tập', icon: BookOpen },
        { to: '/ph/lich', label: 'Lịch học', icon: CalendarDays },
        { to: '/ph/hoc-phi', label: 'Học phí', icon: Wallet },
      ]}
    />
  )
}

function TeacherShell() {
  const { db } = useTeacher()
  return (
    <Shell
      base="/gv" name={`Giáo viên · ${db.teacher.name}`}
      tabs={[
        { to: '/gv', label: 'Tổng quan', icon: LayoutDashboard, end: true },
        { to: '/gv/hoc-sinh', label: 'Học sinh', icon: Users },
        { to: '/gv/lich', label: 'Lịch dạy', icon: CalendarDays },
        { to: '/gv/thu-nhap', label: 'Thu nhập', icon: Wallet },
      ]}
    />
  )
}

export default function App() {
  const actor = useActor()
  return (
    <Routes>
      <Route path="/" element={actor ? <Navigate to={HOME[actor.role]} replace /> : <Login />} />
      <Route path="/ph" element={<Guard role="parent"><ParentShell /></Guard>}>
        <Route index element={<ParentHome />} />
        <Route path="hoc-tap" element={<ParentStudy />} />
        <Route path="lich" element={<ParentSchedule />} />
        <Route path="hoc-phi" element={<ParentFees />} />
        <Route path="thanh-toan/:month" element={<ParentPay />} />
        <Route path="yeu-cau/:id" element={<ParentRequest />} />
        <Route path="thong-bao" element={<Notifications />} />
      </Route>
      <Route path="/gv" element={<Guard role="teacher"><TeacherShell /></Guard>}>
        <Route index element={<TeacherOverview />} />
        <Route path="hoc-sinh" element={<TeacherStudents />} />
        <Route path="hoc-sinh/them" element={<TeacherStudentNew />} />
        <Route path="hoc-sinh/:id" element={<TeacherStudent />} />
        <Route path="lich" element={<TeacherCalendar />} />
        <Route path="yeu-cau/:id" element={<TeacherRequest />} />
        <Route path="thu-nhap" element={<TeacherIncome />} />
        <Route path="thu-nhap/:id" element={<TeacherIncomeStudent />} />
        <Route path="thong-bao" element={<Notifications />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
