import React, { useState, useEffect, useCallback } from 'react';
import {
  Search, UserPlus, Pencil, Trash2, Eye, X, MapPin,
  Loader2, Inbox, ChevronDown, ShieldCheck, Users, Filter,
  ChevronLeft, ChevronRight, Save, Image as ImageIcon
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthStore, ROLE, roleOf } from '../stores/useAuthStore';
import { adminKabupatenAPI } from '../services/api';
import { getErrorMessage } from '../utils/error';
import ErrorState from '../components/ui/ErrorState';
import AdminSidebar from '../components/AdminSidebar';
import { getAdminIdentity } from '../utils/adminIdentity';

const KECAMATAN_BY_ID = {
  1: 'Babat', 2: 'Bluluk', 3: 'Brondong', 4: 'Deket', 5: 'Glagah',
  6: 'Kalitengah', 7: 'Karangbinangun', 8: 'Karanggeneng', 9: 'Kedungpring',
  10: 'Kembangbahu', 11: 'Lamongan', 12: 'Laren', 13: 'Maduran',
  14: 'Mantup', 15: 'Modo', 16: 'Ngimbang', 17: 'Paciran',
  18: 'Pucuk', 19: 'Sambeng', 20: 'Sarirejo', 21: 'Sekaran',
  22: 'Solokuro', 23: 'Sugio', 24: 'Sukodadi', 25: 'Sukorame',
  26: 'Tikung', 27: 'Turi',
};

const EMPTY_FORM = {
  nama_lengkap: '',
  nik: '',
  email: '',
  password: '',
  alamat_domisili: '',
  id_kecamatan: '',
  foto_profile: null,
};

function KelolaAdminKecamatanPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const identity = getAdminIdentity(user);
  const [adminList, setAdminList] = useState([]);
  const [kecamatanTersedia, setKecamatanTersedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterKec, setFilterKec] = useState('');

  // Modal states
  const [showFormModal, setShowFormModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [detailAdmin, setDetailAdmin] = useState(null);
  const [deletingAdmin, setDeletingAdmin] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [fotoPreview, setFotoPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [showKecPicker, setShowKecPicker] = useState(false);
  const PER_PAGE = 10;

  const isAdminKab = roleOf(user) === ROLE.ADMIN_KABUPATEN;

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminKabupatenAPI.listAdminKecamatan();
      const data = res.data?.data || res.data || [];
      setAdminList(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err) || 'Gagal memuat daftar admin kecamatan');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchKecamatanTersedia = useCallback(async () => {
    try {
      const res = await adminKabupatenAPI.getKecamatanTersedia();
      const data = res.data?.data || res.data || [];
      setKecamatanTersedia(Array.isArray(data) ? data : []);
    } catch {
      // fallback kosong
    }
  }, []);

  useEffect(() => {
    fetchAdmins();
    fetchKecamatanTersedia();
  }, [fetchAdmins, fetchKecamatanTersedia]);

  // Reset page when filter/search changes
  useEffect(() => {
    setPage(1);
  }, [searchTerm, filterKec]);

  const kecName = (id) => KECAMATAN_BY_ID[Number(id)] || (id ? `Kec ${id}` : '-');

  const filtered = adminList.filter((a) => {
    const term = searchTerm.toLowerCase();
    const matchSearch =
      term === '' ||
      String(a.nama_lengkap || '').toLowerCase().includes(term) ||
      String(a.email || '').toLowerCase().includes(term) ||
      String(a.nik || '').includes(term);
    const matchKec = filterKec === '' || String(a.id_kecamatan) === String(filterKec);
    return matchSearch && matchKec;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  // Handlers
  const openCreate = () => {
    setEditingAdmin(null);
    setFormData(EMPTY_FORM);
    setFotoPreview(null);
    setShowFormModal(true);
  };

  const openEdit = (admin) => {
    setEditingAdmin(admin);
    setFormData({
      nama_lengkap: admin.nama_lengkap || '',
      nik: admin.nik || '',
      email: admin.email || '',
      password: '', // tidak wajib saat edit
      alamat_domisili: admin.alamat_domisili || '',
      id_kecamatan: admin.id_kecamatan ? String(admin.id_kecamatan) : '',
      foto_profile: null,
    });
    setFotoPreview(admin.foto_profile || null);
    setShowFormModal(true);
  };

  const openDetail = (admin) => {
    setDetailAdmin(admin);
    setShowDetailModal(true);
  };

  const openDelete = (admin) => {
    setDeletingAdmin(admin);
    setShowDeleteModal(true);
  };

  const handleFotoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setFormData((prev) => ({ ...prev, foto_profile: file }));
      setFotoPreview(URL.createObjectURL(file));
    }
  };

  const handleSelectKecamatan = (id) => {
    setFormData((prev) => ({ ...prev, id_kecamatan: id }));
    setShowKecPicker(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdminKab) {
      toast.error('Hanya Admin Kabupaten yang dapat mengelola akun');
      return;
    }

    // Validasi
    if (!formData.nama_lengkap.trim()) return toast.error('Nama lengkap wajib diisi');
    if (!formData.nik || formData.nik.length !== 16) return toast.error('NIK harus 16 digit angka');
    if (!formData.email.trim() || !formData.email.includes('@')) return toast.error('Email tidak valid');
    if (!editingAdmin && (!formData.password || formData.password.length < 8)) return toast.error('Kata sandi minimal 8 karakter');
    if (!formData.alamat_domisili.trim()) return toast.error('Alamat domisili wajib diisi');
    if (!formData.id_kecamatan) return toast.error('Kecamatan wajib dipilih');

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('nama_lengkap', formData.nama_lengkap.trim());
      fd.append('nik', formData.nik.trim());
      fd.append('email', formData.email.trim());
      fd.append('alamat_domisili', formData.alamat_domisili.trim());
      fd.append('id_role', String(ROLE.ADMIN_KECAMATAN));
      fd.append('id_kecamatan', String(formData.id_kecamatan));
      if (formData.password) fd.append('password', formData.password);
      if (formData.foto_profile instanceof File) fd.append('foto_profile', formData.foto_profile);

      if (editingAdmin) {
        await adminKabupatenAPI.updateAdminKecamatan(editingAdmin.id_user, fd);
        toast.success('Admin kecamatan berhasil diperbarui');
      } else {
        await adminKabupatenAPI.createAdminKecamatan(fd);
        toast.success('Admin kecamatan berhasil dibuat');
      }
      setShowFormModal(false);
      fetchAdmins();
      fetchKecamatanTersedia();
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Gagal menyimpan data');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingAdmin) return;
    setDeleting(true);
    try {
      await adminKabupatenAPI.deleteAdminKecamatan(deletingAdmin.id_user);
      toast.success('Admin kecamatan berhasil dihapus');
      setShowDeleteModal(false);
      setDeletingAdmin(null);
      fetchAdmins();
      fetchKecamatanTersedia();
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Gagal menghapus data');
    } finally {
      setDeleting(false);
    }
  };

  const closeForm = () => {
    if (submitting) return;
    setShowFormModal(false);
    setEditingAdmin(null);
    setFormData(EMPTY_FORM);
    setFotoPreview(null);
    setShowKecPicker(false);
  };

  if (error && adminList.length === 0) {
    return <ErrorState message={error} onRetry={fetchAdmins} />;
  }

  if (!isAdminKab) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex font-sans">
        <AdminSidebar activePath="/admin/kelola-kecamatan" />
        <div className="flex-1 ml-64 flex items-center justify-center">
          <div className="text-center">
            <ShieldCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h2 className="font-bold text-slate-700">Akses Ditolak</h2>
            <p className="text-sm text-slate-500 mt-1">Halaman ini hanya untuk Admin Kabupaten</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans selection:bg-blue-100 selection:text-blue-900">
      <AdminSidebar activePath="/admin/kelola-kecamatan" />

      <div className="flex-1 ml-64 flex flex-col min-w-0">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/80 h-16 px-8 flex items-center justify-between sticky top-0 z-20">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Kelola Admin Kecamatan</h1>
            <p className="text-xs text-slate-500">Buat, edit, dan hapus akun admin kecamatan</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-bold text-xs shadow-sm">
              {identity.initials}
            </div>
            <div className="hidden md:block">
              <p className="text-xs font-semibold text-slate-900 leading-tight">{identity.title}</p>
              <p className="text-[10px] text-slate-500">{identity.subtitle}</p>
            </div>
          </div>
        </header>

        <main className="p-8 space-y-6 max-w-[1440px] w-full mx-auto">
          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Admin Kec</p>
                <p className="text-2xl font-bold tracking-tight text-slate-900 font-mono mt-1">{adminList.length}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/60 flex items-center justify-center text-blue-600">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Kecamatan Tersedia</p>
                <p className="text-2xl font-bold tracking-tight text-emerald-600 font-mono mt-1">{kecamatanTersedia.length}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/60 flex items-center justify-center text-emerald-600">
                <MapPin className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Kecamatan</p>
                <p className="text-2xl font-bold tracking-tight text-slate-900 font-mono mt-1">{Object.keys(KECAMATAN_BY_ID).length}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-center text-slate-600">
                <Filter className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1">
              <div className="relative w-full lg:w-80">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama, email, atau NIK..."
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
              <select
                value={filterKec}
                onChange={(e) => setFilterKec(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Semua Kecamatan</option>
                {Object.entries(KECAMATAN_BY_ID).map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            </div>
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm shadow-blue-500/20 transition-all active:scale-95"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Tambah Admin Kecamatan
            </button>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden">
            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                <span className="text-sm">Memuat admin kecamatan...</span>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/75 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                        <th className="py-3 px-5">ID User</th>
                        <th className="py-3 px-5">Nama Lengkap</th>
                        <th className="py-3 px-5">NIK</th>
                        <th className="py-3 px-5">Email</th>
                        <th className="py-3 px-5">Kecamatan</th>
                        <th className="py-3 px-5">Status</th>
                        <th className="py-3 px-5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {paginated.map((admin) => (
                        <tr key={admin.id_user} className="hover:bg-slate-50/75 transition-colors group">
                          <td className="py-3.5 px-5 font-mono font-bold text-blue-600 bg-blue-50/75">
                            #{admin.id_user}
                          </td>
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-[11px] text-slate-600 shrink-0 overflow-hidden">
                                {admin.foto_profile ? (
                                  <img src={admin.foto_profile} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  (admin.nama_lengkap || 'A').charAt(0).toUpperCase()
                                )}
                              </div>
                              <span className="font-semibold text-slate-900">{admin.nama_lengkap || '-'}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-5 font-mono text-slate-600">{admin.nik || '-'}</td>
                          <td className="py-3.5 px-5 text-slate-600">{admin.email || '-'}</td>
                          <td className="py-3.5 px-5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200/60">
                              {kecName(admin.id_kecamatan)}
                            </span>
                          </td>
                          <td className="py-3.5 px-5">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Aktif
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => openDetail(admin)}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-700 transition-colors"
                                title="Lihat Detail"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openEdit(admin)}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-700 transition-colors"
                                title="Edit Admin"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openDelete(admin)}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 transition-colors"
                                title="Hapus Admin"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {paginated.length === 0 && (
                  <div className="py-14 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-400 mb-3">
                      <Inbox className="w-6 h-6" />
                    </div>
                    <h4 className="font-semibold text-slate-800 text-sm">Tidak Ada Admin Kecamatan</h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      Belum ada admin kecamatan yang cocok dengan filter saat ini.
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
              </>
            )}
          </div>
        </main>
      </div>

      {/* Form Modal (Create / Edit) */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[1500] p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl max-h-[92vh] overflow-y-auto border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
                  {editingAdmin ? <Pencil className="w-4.5 h-4.5" /> : <UserPlus className="w-4.5 h-4.5" />}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {editingAdmin ? 'Edit Admin Kecamatan' : 'Tambah Admin Kecamatan'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {editingAdmin ? `Ubah data admin #${editingAdmin.id_user}` : 'Buat akun admin kecamatan baru'}
                  </p>
                </div>
              </div>
              <button
                onClick={closeForm}
                disabled={submitting}
                className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Foto Profile */}
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {fotoPreview ? (
                    <img src={fotoPreview} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Foto Profil (Opsional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFotoChange}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                  />
                </div>
              </div>

              {/* Nama Lengkap */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.nama_lengkap}
                  onChange={(e) => setFormData(prev => ({ ...prev, nama_lengkap: e.target.value }))}
                  placeholder="Nama lengkap admin kecamatan"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* NIK */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    NIK (16 Digit) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    inputMode="numeric"
                    value={formData.nik}
                    onChange={(e) => setFormData(prev => ({ ...prev, nik: e.target.value.replace(/\D/g, '').slice(0, 16) }))}
                    placeholder="3524xxxxxxxxxxxx"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-medium text-slate-800 placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition tracking-wider"
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="nama@lamongan.go.id"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Kata Sandi {!editingAdmin && <span className="text-rose-500">*</span>}
                  {editingAdmin && <span className="text-slate-400 normal-case font-normal">(kosongkan jika tidak diubah)</span>}
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                  placeholder={editingAdmin ? 'Minimal 8 karakter (opsional)' : 'Minimal 8 karakter'}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>

              {/* Kecamatan */}
              <div className="relative">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Kecamatan <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowKecPicker(!showKecPicker)}
                  className="w-full flex items-center justify-between px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 transition text-left"
                >
                  <span className={`flex items-center gap-2 truncate ${formData.id_kecamatan ? 'text-slate-800' : 'text-slate-400'}`}>
                    <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                    {formData.id_kecamatan ? `Kecamatan ${kecName(formData.id_kecamatan)}` : 'Pilih kecamatan'}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${showKecPicker ? 'rotate-180' : ''}`} />
                </button>

                {showKecPicker && (
                  <div className="absolute z-20 w-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-50">
                      {Object.entries(KECAMATAN_BY_ID).map(([id, name]) => {
                        const used = !editingAdmin && kecamatanTersedia.length > 0
                          ? !kecamatanTersedia.some(k => String(k.id_kecamatan || k) === String(id))
                          : false;
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={used}
                            onClick={() => handleSelectKecamatan(id)}
                            className={`w-full px-4 py-2.5 text-left text-xs font-medium flex items-center justify-between transition-colors ${
                              used
                                ? 'text-slate-300 cursor-not-allowed'
                                : formData.id_kecamatan === id
                                ? 'bg-blue-50 text-blue-600 font-bold'
                                : 'text-slate-700 hover:bg-blue-50/70'
                            }`}
                          >
                            <span>Kecamatan {name}</span>
                            {used ? <span className="text-[10px] text-slate-400">sudah ada admin</span>
                                  : formData.id_kecamatan === id && <span className="text-blue-600">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Alamat */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Alamat Domisili <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={formData.alamat_domisili}
                  onChange={(e) => setFormData(prev => ({ ...prev, alamat_domisili: e.target.value }))}
                  placeholder="Contoh: Jl. Merdeka No. 1, Kecamatan Lamongan"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition resize-none"
                />
              </div>

              {/* Info Role */}
              <div className="flex items-start gap-2.5 p-3 bg-blue-50 border border-blue-100 rounded-xl">
                <ShieldCheck className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                <p className="text-[11px] text-blue-800 leading-relaxed">
                  Akun ini akan memiliki role <strong>Admin Kecamatan (role 2)</strong> dan hanya dapat
                  mengelola laporan pada kecamatan yang dipilih.
                </p>
              </div>

              <div className="flex gap-2.5 pt-2 sticky bottom-0 bg-white">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={submitting}
                  className="flex-1 py-2.5 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      {editingAdmin ? 'Simpan Perubahan' : 'Buat Admin'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && detailAdmin && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[1500] p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4">
              <h3 className="font-bold text-slate-900 text-base">Detail Admin Kecamatan</h3>
              <button
                onClick={() => setShowDetailModal(false)}
                className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center overflow-hidden shrink-0">
                  {detailAdmin.foto_profile ? (
                    <img src={detailAdmin.foto_profile} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-blue-600 font-bold text-xl">
                      {(detailAdmin.nama_lengkap || 'A').charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 text-base truncate">{detailAdmin.nama_lengkap || '-'}</p>
                  <p className="text-xs text-slate-500 truncate">{detailAdmin.email || '-'}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">ID User</span>
                  <p className="text-sm font-mono font-semibold text-slate-800 mt-0.5">#{detailAdmin.id_user}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">NIK</span>
                  <p className="text-sm font-mono font-semibold text-slate-800 mt-0.5">{detailAdmin.nik || '-'}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Kecamatan</span>
                  <p className="text-sm font-semibold text-blue-600 mt-0.5">
                    {kecName(detailAdmin.id_kecamatan)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Role</span>
                  <p className="text-sm font-semibold text-slate-800 mt-0.5">Admin Kecamatan (2)</p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Alamat Domisili</span>
                <p className="text-sm text-slate-700 mt-1 bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed">
                  {detailAdmin.alamat_domisili || '-'}
                </p>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2">
              <button
                onClick={() => setShowDetailModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  const a = detailAdmin;
                  setShowDetailModal(false);
                  openEdit(a);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-colors"
              >
                Edit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && deletingAdmin && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[1500] p-4"
          onClick={() => !deleting && setShowDeleteModal(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4 border border-slate-200 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Hapus Admin Kecamatan</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Akun admin ini akan dihapus permanen dan tidak dapat dipulihkan.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
              <p className="text-xs font-semibold text-slate-800 truncate">{deletingAdmin.nama_lengkap || '-'}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                <span className="font-mono text-blue-600 font-bold">#{deletingAdmin.id_user}</span>
                {' · '}{deletingAdmin.email || '-'}
                {' · '}{kecName(deletingAdmin.id_kecamatan)}
              </p>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
                className="flex-1 py-2.5 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  'Konfirmasi Hapus'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default KelolaAdminKecamatanPage;