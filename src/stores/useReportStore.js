import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getMyReports, getReportsByFilter, getMapPoints } from '../services/userApi';

export const useReportStore = create(
  persist(
    (set, get) => ({
      reports: [],
      mapReports: [],
      loading: false,
      error: null,
      lastFetched: null,
      cacheExpiry: 5 * 60 * 1000,

      // Internal method to refresh reports (bypasses cache)
      _refreshReports: async () => {
        set({ loading: true, error: null });
        const now = Date.now();

        try {
          const result = await getMyReports();

          if (result.success) {
            const data = result.data?.data || result.data || [];
            const mappedReports = data.map((r, idx) => ({
              id: r.id_laporan || idx,
              ticket_code: r.id_laporan || '',
              judul: r.judul_laporan || 'Tanpa Judul',
              deskripsi: r.deskripsi_laporan || '',
              status: r.status_terkini || 'Menunggu Verifikasi',
              foto: r.foto_bukti || '',
              kategori: r.nama_kategori || 'Lainnya',
              kecamatan: r.nama_kecamatan || '-',
              tanggal: r.created_at || '',
              created_at: r.created_at || '',
              tanggapan: r.tanggapan || null,
              tanggal_tanggapan: r.tanggal_tanggapan || null,
              lat: r.lat ?? r.latitude,
              lng: r.lng ?? r.longitude,
            }));

            set({
              reports: mappedReports,
              loading: false,
              lastFetched: now,
            });
          } else {
            set({
              error: result.error || 'Gagal memuat laporan',
              loading: false,
            });
          }
        } catch (err) {
          set({
            error: err.message || 'Gagal memuat laporan',
            loading: false,
          });
        }
      },

      fetchReports: async () => {
        const { lastFetched } = get();
        const now = Date.now();

        if (lastFetched && now - lastFetched < get().cacheExpiry) {
          return;
        }

        set({ loading: true, error: null });

        try {
          const result = await getMyReports();

          if (result.success) {
            const data = result.data?.data || result.data || [];
            const mappedReports = data.map((r, idx) => ({
              id: r.id_laporan || idx,
              ticket_code: r.id_laporan || '',
              judul: r.judul_laporan || 'Tanpa Judul',
              deskripsi: r.deskripsi_laporan || '',
              status: r.status_terkini || 'Menunggu Verifikasi',
              foto: r.foto_bukti || '',
              kategori: r.nama_kategori || 'Lainnya',
              kecamatan: r.nama_kecamatan || '-',
              tanggal: r.created_at || '',
              created_at: r.created_at || '',
              tanggapan: r.tanggapan || null,
              tanggal_tanggapan: r.tanggal_tanggapan || null,
              lat: r.lat ?? r.latitude,
              lng: r.lng ?? r.longitude,
            }));

            set({
              reports: mappedReports,
              loading: false,
              lastFetched: now,
            });
          } else {
            set({
              error: result.error || 'Gagal memuat laporan',
              loading: false,
            });
          }
        } catch (err) {
          set({
            error: err.message || 'Gagal memuat laporan',
            loading: false,
          });
        }
      },

      // Public method to force refresh after new report
      refreshAfterSubmit: async () => {
        // Reset cache to force fresh fetch
        set({ lastFetched: null });
        await get()._refreshReports();
      },

      fetchAllReports: async () => {
        set({ loading: true, error: null });

        try {
          const result = await getReportsByFilter('all');

          if (result.success) {
            const data = result.data?.data || result.data || [];
            const mappedReports = data.map((r, idx) => ({
              id: r.id_laporan || idx,
              ticket_code: r.id_laporan || '',
              judul: r.judul_laporan || 'Tanpa Judul',
              deskripsi: r.deskripsi_laporan || '',
              status: r.status_terkini || 'Menunggu Verifikasi',
              foto: r.foto_bukti || '',
              kategori: r.nama_kategori || 'Lainnya',
              kecamatan: r.nama_kecamatan || '-',
              tanggal: r.created_at || '',
              created_at: r.created_at || '',
              tanggapan: r.tanggapan || null,
              tanggal_tanggapan: r.tanggal_tanggapan || null,
              lat: r.lat ?? r.latitude,
              lng: r.lng ?? r.longitude,
            }));

            set({ reports: mappedReports, loading: false });
          } else {
            set({ error: result.error || 'Gagal memuat laporan', loading: false });
          }
        } catch (err) {
          set({ error: err.message || 'Gagal memuat laporan', loading: false });
        }
      },

      fetchMapPoints: async () => {
        try {
          const result = await getMapPoints();
          if (!result.success) return;

          // Normalisasi payload: bisa FeatureCollection, {data: ...}, atau array
          let payload = result.data;
          if (payload?.data) payload = payload.data;

          let mapped = [];

          if (payload?.type === 'FeatureCollection' && Array.isArray(payload.features)) {
            mapped = payload.features.map((f) => {
              const coords = f.geometry?.coordinates || [];
              return {
                id: f.properties?.id_laporan,
                judul: f.properties?.judul_laporan,
                deskripsi: f.properties?.deskripsi_laporan || f.properties?.deskripsi || '',
                status: f.properties?.status_terkini || f.properties?.status,
                kategori: f.properties?.kategori || f.properties?.nama_kategori,
                lng: coords[0],
                lat: coords[1],
                ticket_code: f.properties?.id_laporan,
                foto: f.properties?.foto_bukti || f.properties?.foto || '',
                tanggal: f.properties?.created_at || f.properties?.tanggal || '',
                created_at: f.properties?.created_at || f.properties?.tanggal || '',
                tanggapan: f.properties?.tanggapan || null,
                tanggal_tanggapan: f.properties?.tanggal_tanggapan || null,
                kecamatan: f.properties?.nama_kecamatan || f.properties?.kecamatan || '-',
              };
            });
          } else if (Array.isArray(payload)) {
            mapped = payload.map((r) => ({
              id: r.id_laporan || r.id,
              judul: r.judul_laporan || r.judul,
              deskripsi: r.deskripsi_laporan || r.deskripsi || '',
              status: r.status_terkini || r.status,
              kategori: r.kategori || r.nama_kategori,
              lng: r.lng ?? r.longitude,
              lat: r.lat ?? r.latitude,
              ticket_code: r.id_laporan || r.ticket_code,
              foto: r.foto_bukti || r.foto || '',
              tanggal: r.created_at || r.tanggal || '',
              created_at: r.created_at || r.tanggal || '',
              tanggapan: r.tanggapan || null,
              tanggal_tanggapan: r.tanggal_tanggapan || null,
              kecamatan: r.nama_kecamatan || r.kecamatan || '-',
            }));
          }

          set({ mapReports: mapped });
        } catch (err) {
          console.error('Map points fetch error:', err);
        }
      },

      clearCache: () => set({ reports: [], mapReports: [], lastFetched: null, error: null }),
    }),
    {
      name: 'report-storage',
      partialize: (state) => ({ 
        reports: state.reports, 
        mapReports: state.mapReports,
        lastFetched: state.lastFetched 
      }),
    }
  )
);
