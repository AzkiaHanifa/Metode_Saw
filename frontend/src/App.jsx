import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import PemohonPage from './pages/PemohonPage';
import AdminLayout from './admin/AdminLayout';
import AdminLoginPage from './admin/AdminLoginPage';
import DashboardPage from './admin/DashboardPage';
import PemohonAdminPage from './admin/PemohonAdminPage';
import KriteriaAdminPage from './admin/KriteriaAdminPage';
import BobotPage from './admin/BobotPage';
import PenilaianPage from './admin/PenilaianPage';
import PerhitunganPage from './admin/PerhitunganPage';
import HasilPage from './admin/HasilPage';
import RiwayatPage from './admin/RiwayatPage';
import PengaturanPage from './admin/PengaturanPage';
import './App.css';

// Layout publik: halaman utama langsung menampilkan form input pemohon.
// Tidak ada login dan tidak ada menu admin di sini.
function PublicLayout() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main app-main--hero">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Publik: form input pemohon, tanpa autentikasi. */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<PemohonPage />} />
        </Route>

        {/* Admin: login khusus dan halaman panel terlindungi. */}
        <Route path="/admin/login" element={<AdminLoginPage />} />

        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="pemohon" element={<PemohonAdminPage />} />
          <Route path="kriteria" element={<KriteriaAdminPage />} />
          <Route path="bobot" element={<BobotPage />} />
          <Route path="penilaian" element={<PenilaianPage />} />
          <Route path="perhitungan" element={<PerhitunganPage />} />
          <Route path="hasil" element={<HasilPage />} />
          <Route path="riwayat" element={<RiwayatPage />} />
          <Route path="pengaturan" element={<PengaturanPage />} />
        </Route>

        {/* URL lama diarahkan ke lokasi baru, tanpa route duplikat. */}
        <Route path="/login" element={<Navigate to="/admin/login" replace />} />
        <Route path="/pemohon" element={<Navigate to="/" replace />} />
        <Route path="/kriteria" element={<Navigate to="/admin/kriteria" replace />} />
        <Route path="/hasil" element={<Navigate to="/admin/hasil" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
