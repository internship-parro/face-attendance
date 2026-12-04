import { Navigate, Route, Routes } from 'react-router-dom'
import AddStaffPage from './pages/AddStaffPage'
import AdminLoginPage from './pages/AdminLoginPage'
import HomePage from './pages/HomePage'
import StaffDetailPage from './pages/StaffDetailPage'
import StaffListPage from './pages/StaffListPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin/staff" element={<StaffListPage />} />
      <Route path="/admin/staff/new" element={<AddStaffPage />} />
      <Route path="/admin/staff/:staffId" element={<StaffDetailPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}