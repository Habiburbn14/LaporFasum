import React, { useState, useEffect } from 'react';
import {
  Search, ChevronDown, CheckCircle2, Clock, AlertCircle, FileText, Download, Eye, X, MapPin,
  RefreshCw, Filter, Check, ShieldCheck, Inbox, Loader2, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthStore } from '../stores/useAuthStore';
import { useLaporanList } from '../hooks/useLaporanList';
import { laporanAPI, adminAPI } from '../services/api';
import { getErrorMessage } from '../utils/error';
import ErrorState from '../components/ui/ErrorState';
import EmptyState from '../components/ui/EmptyState';
import NotificationPopup from '../components/ui/NotificationPopup';
import AdminSidebar from '../components/AdminSidebar';
import AdminUserBadge from '../components/admin/AdminUserBadge';

function ImageWithFallback({ src, alt, className = '' }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  return (
    <div className={`relative ${className}`}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 z-10">
          <div className="w-8 h-8 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
        </div>
      )}
      {!hasError && (
        <img
          src={src}
          alt={alt}
          className={`w-full h-full object-cover transition-opacity duration-300 ${isLoading ? 'opacity-0' : 'opacity-100'}`}
          onLoad={() => setIsLoading(false)}
          onError={() => {
            setHasError(true);
            setIsLoading(false);
          }}
        />
      )}
      {hasError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 text-slate-400 p-4">
          <div className="w-12 h-12 rounded-full bg-slate-200 flex items-center justify-center mb-2">
            <span className="text-2xl">🖼️</span>
          </div>
          <p className="text-sm font-medium">Gambar tidak tersedia</p>
          <p className="text-xs text-slate-500 mt-1">Gagal memuat bukti foto</p>
        </div>
      )}
    </div>
  );
}

import { ROLE, roleOf } from '../stores/useAuthStore';

const KECAMATAN_BY_ID = {
  1: 'Babat', 2: 'Bluluk', 3: 'Brondong', 4: 'Deket', 5: 'Glagah',
  6: 'Kalitengah', 7: 'Karangbinangun', 8: 'Karanggeneng', 9: 'Kedungpring',
  10: 'Kembangbahu', 11: 'Lamongan', 12: 'Laren', 13: 'Maduran',
  14: 'Mantup', 15: 'Modo', 16: 'Ngimbang', 17: 'Paciran',
  18: 'Pucuk', 19: 'Sambeng', 20: 'Sarirejo', 21: 'Sekaran',
  22: 'Solokuro', 23: 'Sugio', 24: 'Sukodadi', 25: 'Sukorame',
  26: 'Tikung', 27: 'Turi',
};

const kecamatanNameOf = (r) =>
  r?.nama_kecamatan ||
  r?.kecamatan ||
  (r?.id_kecamatan_kejadian ? KECAMATAN_BY_ID[Number(r.id_kecamatan_kejadian)] : null) ||
  (r?.id_kecamatan ? KECAMATAN_BY_ID[Number(r.id_kecamatan)] : null) ||
  '-';

function TriageReportsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, logout } = useAuthStore();
  const { reports, setReports, loading, error, reload, page, totalPages, setPage, hasMore } = useLaporanList();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedReport, setSelectedReport] = useState(null);
  const [actionReport, setActionReport] = useState(null);
  const [actionType, setActionType] = useState(null);
const [rejectReason, setRejectReason] = useState('');
  const [completeMessage, setCompleteMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [isProcess, setIsProcess] = useState(false);

  const userRole = roleOf(user);
  const isAdminKecamatan = userRole === ROLE.ADMIN_KECAMATAN;
  const isAdminKabupaten = userRole === ROLE.ADMIN_KABUPATEN;

  const handleLogout = () => setLogoutOpen(true);

  const confirmLogout = () => {
    logout();
    navigate('/login');
    setLogoutOpen(false);
  };

  const cancelLogout = () => setLogoutOpen(false);

  const reportId = (r) => r.id_laporan || r.ticket_code || r.id;

  useEffect(() => {
    const targetId = searchParams.get('reportId');
    if (!targetId) return;

    let cancelled = false;

    const openTargetReport = async () => {
      const localMatch = reports.find((r) => String(reportId(r)) === String(targetId));
      if (localMatch) {
        if (!cancelled) {
          setSelectedReport(localMatch);
          setSearchParams({}, { replace: true });
        }
        return;
      }

      if (loading) return;

      try {
        const res = await laporanAPI.getById(targetId);
        const fetched = res?.data?.data || res?.data || (res?.id_laporan ? res : null);
        if (!cancelled && fetched) {
          setSelectedReport(fetched);
          setSearchParams({}, { replace: true });
        }
      } catch (err) {
        console.error('Gagal memuat detail laporan dari notifikasi:', err);
      }
    };

    openTargetReport();

    return () => {
      cancelled = true;
    };
  }, [searchParams, reports, loading, setSearchParams]);

  // Filter reports based on role
  const getVisibleReports = () => {
    if (isAdminKecamatan) {
      // Admin kecamatan: laporan di wilayahnya sendiri
      // (useLaporanList already filters by id_kecamatan)
      return reports.filter(r =>
        r.status_terkini === 'Menunggu Verifikasi' ||
        r.status_terkini === 'Diterima' ||
        r.status_terkini === 'Diproses' ||
        r.status_terkini === 'Selesai' ||
        r.status_terkini === 'Ditolak'
      );
    }
    if (isAdminKabupaten) {
      // Admin kabupaten: 'Diterima', 'Diproses', dan 'Selesai'
      return reports.filter(r =>
        r.status_terkini === 'Diterima' ||
        r.status_terkini === 'Diproses' ||
        r.status_terkini === 'Selesai'
      );
    }
    return reports;
  };

  const visibleReports = getVisibleReports();

const countByStatus = {
    all: visibleReports.length,
    menunggu: visibleReports.filter(r => r.status_terkini === 'Menunggu Verifikasi').length,
    diterima: visibleReports.filter(r => r.status_terkini === 'Diterima').length,
    diproses: visibleReports.filter(r => r.status_terkini === 'Diproses').length,
    selesai: visibleReports.filter(r => r.status_terkini === 'Selesai').length,
    ditolak: visibleReports.filter(r => r.status_terkini === 'Ditolak').length,
  };

  const filteredReports = visibleReports.filter(r => {
    const term = searchTerm.toLowerCase();
    const matchSearch = searchTerm === '' ||
      String(r.id_laporan || r.ticket_code || '').toLowerCase().includes(term) ||
      String(r.judul_laporan || r.judul || '').toLowerCase().includes(term) ||
      String(r.nama_lengkap || r.pelapor || '').toLowerCase().includes(term) ||
      String(r.nama_kategori || r.kategori || '').toLowerCase().includes(term);

    const matchStatus = filterStatus === '' || r.status_terkini === filterStatus;
    return matchSearch && matchStatus;
  });

  const openAction = (report, type) => {
    setActionReport(report);
    setActionType(type);
    setRejectReason('');
  };

  const closeAction = () => {
    setActionReport(null);
    setActionType(null);
    setRejectReason('');
    setCompleteMessage('');
  };

  const confirmAction = async () => {
    if (!actionReport) return;
    const isReject = actionType === 'reject';
    const isProcess = actionType === 'process';
    const isComplete = actionType === 'complete';
    const isProcessKecamatan = actionType === 'process_kecamatan';
    const isCompleteKecamatan = actionType === 'complete_kecamatan';
    if (isReject && !rejectReason.trim()) {
      toast.error('Alasan penolakan wajib diisi');
      return;
    }
    if ((isProcess || isComplete || isProcessKecamatan || isCompleteKecamatan) && !completeMessage.trim()) {
      toast.error(isProcessKecamatan ? 'Catatan proses kecamatan wajib diisi' : (isProcess ? 'Catatan proses wajib diisi' : 'Pesan penyelesaian wajib diisi'));
      return;
    }

    const id = reportId(actionReport);
    let newStatus;
    let reason;
    let kewenangan;

    if (isComplete || isCompleteKecamatan) {
      newStatus = 'Selesai';
      reason = (isCompleteKecamatan || (isComplete && isAdminKabupaten)) ? completeMessage.trim() : undefined;
      kewenangan = isCompleteKecamatan ? 'Kecamatan' : 'Kabupaten';
    } else if (isProcess) {
      // Diterima -> Diproses (berurutan, sebelum Selesai)
      newStatus = 'Diproses';
      reason = completeMessage.trim();
      kewenangan = 'Kabupaten';
    } else if (isProcessKecamatan) {
      newStatus = 'Diproses Kecamatan';
      reason = completeMessage.trim();
      kewenangan = 'Kecamatan';
    } else if (isReject) {
      newStatus = 'Ditolak';
      reason = rejectReason.trim();
      kewenangan = 'Kabupaten';
    } else {
      newStatus = 'Diterima';
      reason = undefined;
      kewenangan = null;
    }

setSubmitting(true);
      try {
        if ((isProcess || isComplete) && isAdminKabupaten) {
          // Admin kabupaten uses the same endpoint as laporanAPI (/laporan/{id}/status)
          await laporanAPI.updateStatus(id, newStatus, reason, kewenangan, completeMessage);
        } else if (isProcessKecamatan && isAdminKecamatan) {
          await laporanAPI.updateStatus(id, newStatus, reason, kewenangan, completeMessage);
        } else if (isCompleteKecamatan && isAdminKecamatan) {
          await laporanAPI.updateStatus(id, newStatus, reason, kewenangan, completeMessage);
        } else {
          await laporanAPI.updateStatus(id, newStatus, reason, kewenangan);
        }
      setReports(prev => prev.map(r =>
        reportId(r) === id
          ? { ...r, status: newStatus, status_terkini: newStatus, ...(isReject ? { tanggapan: reason } : {}) }
          : r
      ));
      const msg = isComplete
        ? 'Laporan berhasil ditandai Selesai'
        : isCompleteKecamatan
          ? 'Laporan berhasil ditandai Selesai di tingkat kecamatan'
          : isProcess
            ? 'Laporan berhasil ditandai Diproses'
            : isProcessKecamatan
              ? 'Laporan berhasil diproses di tingkat kecamatan'
              : isReject
                ? 'Laporan berhasil ditolak'
                : 'Laporan berhasil diterima & diverifikasi';
      toast.success(msg);
      closeAction();
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Gagal memperbarui status');
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Menunggu Verifikasi':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-500"></span>
            </span>
            Menunggu Verifikasi
          </span>
        );
      case 'Diterima':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
            Diterima
          </span>
        );
      case 'Diproses':
      case 'Diproses Kecamatan':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-600" />
            {status}
          </span>
        );
      case 'Selesai':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Selesai
          </span>
        );
      case 'Ditolak':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Ditolak
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            {status || '-'}
          </span>
        );
    }
  };

  if (error && reports.length === 0) return <ErrorState message={error} onRetry={reload} />;

  // Inline loading indicator for main content only
  if (loading && reports.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex font-sans selection:bg-blue-100 selection:text-blue-900">
        <AdminSidebar activePath="/admin/triage" />
        <div className="flex-1 ml-64 flex flex-col min-w-0">
          <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/80 h-16 px-8 flex items-center justify-between sticky top-0 z-20">
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Triage Reports</h1>
              <p className="text-xs text-slate-500">Verifikasi dan proses laporan masuk dari warga</p>
            </div>
          </header>
          <main className="flex-1 p-8 flex items-center justify-center">
            <div className="flex flex-col items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <span className="text-sm">Memuat triage laporan...</span>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans selection:bg-blue-100 selection:text-blue-900">
      <AdminSidebar activePath="/admin/triage" />

      {/* Main Content Area */}
      <div className="flex-1 ml-64 flex flex-col min-w-0">
        {/* Modern Top Header */}
        <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/80 h-16 px-8 flex items-center justify-between sticky top-0 z-20">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Triage Reports</h1>
            <p className="text-xs text-slate-500">Verifikasi dan proses laporan masuk dari warga</p>
          </div>

          <div className="flex items-center gap-3">

            <NotificationPopup />
            <AdminUserBadge />
          </div>
        </header>

        {/* Content Body */}
        <main className="p-8 space-y-6 max-w-[1440px] w-full mx-auto">
          {/* Controls Bar: Segmented Tabs & Search */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Segmented Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
              <button
                onClick={() => setFilterStatus('')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-2 ${
                  filterStatus === ''
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>Semua Status</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  filterStatus === '' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {countByStatus.all}
                </span>
              </button>

              <button
                onClick={() => setFilterStatus('Menunggu Verifikasi')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-2 ${
                  filterStatus === 'Menunggu Verifikasi'
                    ? 'bg-amber-600 text-white shadow-sm shadow-amber-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>Perlu Verifikasi</span>
                {countByStatus.menunggu > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    filterStatus === 'Menunggu Verifikasi' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {countByStatus.menunggu}
                  </span>
                )}
              </button>

              <button
                onClick={() => setFilterStatus('Diterima')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-2 ${
                  filterStatus === 'Diterima'
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>Diterima</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  filterStatus === 'Diterima' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {countByStatus.diterima}
                </span>
              </button>

              <button
                onClick={() => setFilterStatus('Diproses')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-2 ${
                  filterStatus === 'Diproses'
                    ? 'bg-violet-600 text-white shadow-sm shadow-violet-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>Diproses</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  filterStatus === 'Diproses' ? 'bg-white/20 text-white' : 'bg-violet-100 text-violet-800'
                }`}>
                  {countByStatus.diproses}
                </span>
              </button>

              <button
                onClick={() => setFilterStatus('Selesai')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-2 ${
                  filterStatus === 'Selesai'
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>Selesai</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  filterStatus === 'Selesai' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {countByStatus.selesai}
                </span>
              </button>

              <button
                onClick={() => setFilterStatus('Ditolak')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-2 ${
                  filterStatus === 'Ditolak'
                    ? 'bg-rose-600 text-white shadow-sm shadow-rose-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>Ditolak</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  filterStatus === 'Ditolak' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {countByStatus.ditolak}
                </span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-full lg:w-80 shrink-0">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari ID, pelapor, atau judul..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Clean Enterprise Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                    <th className="py-3 px-5">ID Ticket</th>
                    <th className="py-3 px-5">Pelapor</th>
                    <th className="py-3 px-5">Kecamatan Kejadian</th>
                    <th className="py-3 px-5">Deskripsi & Kategori</th>
                    <th className="py-3 px-5">Tanggal</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredReports.map((report) => (
                    <tr key={report.id_laporan || report.id} className="hover:bg-slate-50/75 transition-colors group">
                      {/* Ticket Code */}
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="font-mono font-bold text-blue-600 bg-blue-50/75 px-2 py-1 rounded-md border border-blue-200/60">
                          #{report.id_laporan || report.ticket_code}
                        </span>
                      </td>

                      {/* Pelapor */}
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-[11px] text-slate-600 shrink-0">
                            {report.nama_lengkap ? report.nama_lengkap.charAt(0).toUpperCase() : 'W'}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 leading-tight">{report.nama_lengkap || 'Warga Lamongan'}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">{report.telepon || report.email || 'Terdaftar'}</p>
                          </div>
                        </div>
                      </td>

                      {/* Kecamatan Kejadian */}
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200/60">
                          {kecamatanNameOf(report)}
                        </span>
                      </td>

                      {/* Deskripsi & Kategori */}
                      <td className="py-3.5 px-5 max-w-xs">
                        <p className="font-medium text-slate-800 line-clamp-2 truncate">
                          {report.deskripsi_laporan || report.deskripsi || report.judul_laporan || report.judul || '—'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{report.nama_kategori || report.kategori || 'Fasilitas'}</p>
                      </td>

                      {/* Tanggal */}
                      <td className="py-3.5 px-5 whitespace-nowrap text-slate-500 font-medium">
                        {new Date(report.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        {getStatusBadge(report.status_terkini)}
                      </td>

                      {/* Actions - Visibility based on role */}
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {/* Admin Kecamatan: Can accept/reject 'Menunggu Verifikasi' */}
                          {(isAdminKecamatan || isAdminKabupaten) && report.status_terkini === 'Menunggu Verifikasi' ? (
                            <>
                              <button
                                onClick={() => openAction(report, 'accept')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95"
                                title="Terima dan teruskan ke dinas teknis"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Terima
                              </button>
                              <button
                                onClick={() => openAction(report, 'reject')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 font-semibold text-xs transition-all active:scale-95"
                                title="Tolak laporan tidak valid"
                              >
                                <X className="w-3.5 h-3.5" />
                                Tolak
                              </button>
                            </>
) : isAdminKabupaten && report.status_terkini === 'Diterima' ? (
                            <button
                              onClick={() => openAction(report, 'process')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95"
                              title="Proses laporan ke status Diproses"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Proses
                            </button>
                          ) : isAdminKabupaten && report.status_terkini === 'Diproses' ? (
                            <button
                              onClick={() => openAction(report, 'complete')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95"
                              title="Tandai laporan selesai ditangani"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Selesai
                            </button>
                          ) : isAdminKecamatan && report.status_terkini === 'Diterima' && (report.kewenangan_penanganan === 'Kecamatan' || report.kewenangan_penanganan === 'Desa') ? (
                            <button
                              onClick={() => openAction(report, 'process_kecamatan')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95"
                              title="Proses laporan di tingkat kecamatan"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Diproses Kecamatan
                            </button>
                          ) : isAdminKecamatan && report.status_terkini === 'Diproses' && (report.kewenangan_penanganan === 'Kecamatan' || report.kewenangan_penanganan === 'Desa') ? (
                            <button
                              onClick={() => openAction(report, 'complete_kecamatan')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95"
                              title="Tandai laporan selesai ditangani"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Selesai
                            </button>
                          ) : isAdminKecamatan && report.status_terkini === 'Selesai' && (report.kewenangan_penanganan === 'Kecamatan' || report.kewenangan_penanganan === 'Desa') ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Selesai
                            </span>
                          ) : isAdminKecamatan && report.status_terkini === 'Diterima' && (report.kewenangan_penanganan === 'Kecamatan' || report.kewenangan_penanganan === 'Desa') ? (
                            <div className="inline-flex items-center gap-1.5">
                              {report.kewenangan_penanganan === 'Kecamatan' ? (
                                <button
                                  onClick={() => openAction(report, 'complete_kecamatan')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95"
                                  title="Tandai laporan selesai ditangani"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Selesai
                                </button>
                              ) : (report.kewenangan_penanganan && report.kewenangan_penanganan !== 'Kecamatan' ? (
                                <button
                                  onClick={() => openAction(report, 'process_kecamatan')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95"
                                  title="Proses laporan di tingkat kecamatan"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Diproses Kecamatan
                                </button>
                              ) : null)}
                            </div>
                          ) : null}

                          <button 
                            onClick={() => setSelectedReport(report)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors"
                            title="Inspeksi Detail Laporan"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredReports.length === 0 && (
              <div className="py-14 text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-400 mb-3">
                  <Inbox className="w-6 h-6" />
                </div>
                <h4 className="font-semibold text-slate-800 text-sm">Tidak Ada Laporan</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Tidak ditemukan laporan yang cocok dengan filter atau kata kunci pencarian saat ini.
                </p>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 px-4 py-4 border-t border-slate-100">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-medium text-slate-700">
                  Halaman {page} dari {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  aria-label="Halaman selanjutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Modern Detail Inspection Modal */}
      {selectedReport && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[1500] p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 bg-slate-50/50">
              <div className="flex items-center gap-3">
                <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 text-xs">
                  #{selectedReport.id_laporan || selectedReport.ticket_code}
                </span>
                <div>
                  <h3 className="font-bold text-slate-900 text-base leading-tight">Inspeksi Laporan Warga</h3>
                  <p className="text-xs text-slate-500">Detail bukti foto dan metadata kependudukan</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedReport(null)}
                className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex flex-col md:flex-row overflow-y-auto max-h-[calc(90vh-120px)]">
              {/* Image Preview (Left) */}
              <div className="md:w-1/2 bg-slate-950 flex items-center justify-center relative min-h-[320px]">
                <ImageWithFallback 
                  src={selectedReport.foto_bukti} 
                  alt="Bukti kerusakan"
                  className="w-full h-full object-contain max-h-[480px]"
                />
                <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-md text-[11px] font-medium text-white flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  Bukti Lapangan
                </div>
              </div>
              
              {/* Metadata Details (Right) */}
              <div className="p-6 md:w-1/2 overflow-y-auto space-y-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status Saat Ini</span>
                  <div className="mt-1">
                    {getStatusBadge(selectedReport.status_terkini)}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Judul Pengaduan</span>
                  <p className="font-bold text-slate-900 text-base mt-0.5">{selectedReport.judul_laporan || selectedReport.judul}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Kategori</span>
                    <p className="font-semibold text-slate-800 text-xs mt-0.5">{selectedReport.nama_kategori || selectedReport.kategori}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Kecamatan</span>
                    <p className="font-semibold text-slate-800 text-xs mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {selectedReport.nama_kecamatan || selectedReport.kecamatan || 'Lamongan'}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Deskripsi Masalah</span>
                  <p className="text-xs text-slate-700 mt-1 bg-slate-50 p-3.5 rounded-xl border border-slate-200/60 leading-relaxed whitespace-pre-wrap">
                    {selectedReport.deskripsi_laporan || selectedReport.deskripsi || 'Tidak ada deskripsi rinci.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pelapor</span>
                    <p className="font-semibold text-slate-800 text-xs mt-0.5">{selectedReport.nama_lengkap || 'Warga Lamongan'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Waktu Masuk</span>
                    <p className="font-semibold text-slate-800 text-xs mt-0.5">
                      {new Date(selectedReport.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                  </div>
                </div>

                {selectedReport.tanggapan && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Catatan Tanggapan / Penolakan</span>
                    <p className="text-xs text-rose-800 mt-1 bg-rose-50 p-3 rounded-xl border border-rose-200 leading-relaxed">
                      {selectedReport.tanggapan}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions Footer */}
            {selectedReport.status_terkini === 'Menunggu Verifikasi' && (
              <div className="p-4 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
                <button
                  onClick={() => {
                    const r = selectedReport;
                    setSelectedReport(null);
                    openAction(r, 'reject');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                >
                  Tolak Laporan
                </button>
                <button
                  onClick={() => {
                    const r = selectedReport;
                    setSelectedReport(null);
                    openAction(r, 'accept');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-colors"
                >
                  Verifikasi & Terima
                </button>
              </div>
            )}
            {selectedReport.status_terkini === 'Selesai' && isAdminKecamatan && (
              <div className="p-4 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Selesai
                </span>
              </div>
            )}
            {selectedReport.status_terkini === 'Diterima' && isAdminKecamatan && (
              <div className="p-4 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
                {selectedReport.kewenangan_penanganan === 'Kecamatan' ? (
                  <button
                    onClick={() => {
                      const r = selectedReport;
                      setSelectedReport(null);
                      openAction(r, 'complete_kecamatan');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-colors"
                  >
                    Selesai
                  </button>
                ) : (selectedReport.kewenangan_penanganan && selectedReport.kewenangan_penanganan !== 'Kecamatan' ? (
                  <button
                    onClick={() => {
                      const r = selectedReport;
                      setSelectedReport(null);
                      openAction(r, 'process_kecamatan');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-colors"
                  >
                    Diproses Kecamatan
                  </button>
                ) : null)}
              </div>
            )}
            {selectedReport.status_terkini === 'Diterima' && isAdminKabupaten && (
              <div className="p-4 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
                <button
                  onClick={() => {
                    const r = selectedReport;
                    setSelectedReport(null);
                    openAction(r, 'process');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 shadow-sm transition-colors"
                >
                  Proses
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modern Action Confirmation Dialog (Accept / Reject) */}
      {actionReport && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[1500] p-4"
          onClick={() => !submitting && closeAction()}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4 border border-slate-200 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                actionType === 'reject' ? 'bg-rose-100 text-rose-600' : (actionType === 'complete' ? 'bg-blue-100 text-blue-600' : (actionType === 'process_kecamatan' ? 'bg-blue-100 text-blue-600' : 'bg-emerald-100 text-emerald-600'))
              }`}>
                {actionType === 'reject' ? <AlertCircle className="w-5 h-5" /> : (actionType === 'complete' ? <CheckCircle2 className="w-5 h-5" /> : (actionType === 'process_kecamatan' ? <CheckCircle2 className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />))}
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  {actionType === 'reject' ? 'Tolak Laporan Masuk' : (actionType === 'complete' ? 'Tandai Selesai Laporan' : (actionType === 'process_kecamatan' ? 'Proses di Tingkat Kecamatan' : 'Verifikasi & Terima Laporan'))}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {actionType === 'reject'
                    ? 'Laporan akan ditandai Ditolak dan warga akan menerima alasan penolakan.'
                    : (actionType === 'complete'
                        ? 'Laporan akan ditandai Selesai dan warga akan menerima pesan penyelesaian.'
                        : (actionType === 'process_kecamatan'
                            ? 'Laporan akan diproses di tingkat kecamatan dan warga akan menerima catatan proses.'
                            : 'Laporan telah diverifikasi keabsahannya dan akan diteruskan ke tim dinas.'))}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
              <p className="text-xs font-semibold text-slate-800 truncate">{actionReport.judul_laporan || actionReport.judul || 'Tanpa Judul'}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                <span className="font-mono text-blue-600 font-bold">#{reportId(actionReport)}</span>
                {' · '}{actionReport.nama_lengkap || 'Warga'}
              </p>
            </div>

            {actionType === 'reject' && (
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Alasan Penolakan (Wajib Diisi)
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: Lokasi berada di luar kewenangan Kabupaten Lamongan atau bukti foto buram..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 outline-none resize-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition-all"
                  autoFocus
                />
              </div>
            )}

            {actionType === 'process_kecamatan' && (
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Catatan Proses Kecamatan (Wajib Diisi)
                </label>
                <textarea
                  rows={3}
                  value={completeMessage}
                  onChange={(e) => setCompleteMessage(e.target.value)}
                  placeholder="Tulis catatan terkait proses pengerjaan di tingkat kecamatan..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 outline-none resize-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                  autoFocus
                />
              </div>
            )}

            {actionType === 'complete' && isAdminKabupaten && (
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Pesan Penyelesaian (Wajib Diisi)
                </label>
                <textarea
                  rows={3}
                  value={completeMessage}
                  onChange={(e) => setCompleteMessage(e.target.value)}
                  placeholder="Tulis pesan untuk warga terkait penyelesaian laporan ini..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 outline-none resize-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
                  autoFocus
                />
              </div>
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={closeAction}
                disabled={submitting}
                className="flex-1 py-2.5 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                onClick={confirmAction}
                disabled={submitting || (actionType === 'reject' && !rejectReason.trim()) || ((actionType === 'complete' || actionType === 'process_kecamatan') && !completeMessage.trim())}
                className={`flex-1 py-2.5 text-white rounded-xl text-xs font-semibold shadow-sm transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${
                  actionType === 'reject' ? 'bg-rose-600 hover:bg-rose-700' : (actionType === 'complete' ? 'bg-blue-600 hover:bg-blue-700' : (actionType === 'process_kecamatan' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-emerald-600 hover:bg-emerald-700'))
                }`}
              >
                {submitting ? 'Menyimpan...' : (actionType === 'reject' ? 'Konfirmasi Tolak' : (actionType === 'complete' ? 'Konfirmasi Selesai' : (actionType === 'process_kecamatan' ? 'Konfirmasi Proses Kecamatan' : 'Konfirmasi Terima')))}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TriageReportsPage;
