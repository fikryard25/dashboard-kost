import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { TABEL, type Data, type Sumber } from './tipe';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const kunci = import.meta.env.VITE_SUPABASE_KEY as string | undefined;

export const klien: SupabaseClient | null = url && kunci
  ? createClient(url, kunci, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

export const masukGoogle = async () => {
  const { error } = await klien!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } });
  if (error) throw error;
};

const HALAMAN = 1000;
async function ambilSemua(k: SupabaseClient, t: string) {
  const semua: unknown[] = [];
  for (let n = 0; ; n += HALAMAN) {
    const { data, error } = await k.from(t).select('*').order('dibuat_pada').order('id').range(n, n + HALAMAN - 1);
    if (error) throw error;
    semua.push(...data);
    if (data.length < HALAMAN) return semua;
  }
}

export function sumberSupabase(k: SupabaseClient, email: string): Sumber {
  const rpc = async (f: string, a?: object) => { const { error } = await k.rpc(f, a); if (error) throw error; };
  return {
    demo: false, email,
    async muat() {
      await rpc('buat_tagihan');
      const isi = await Promise.all(TABEL.map((t) => ambilSemua(k, t)));
      return Object.fromEntries(TABEL.map((t, i) => [t, isi[i]])) as unknown as Data;
    },
    async tambah(t, isi) { const { data, error } = await k.from(t).insert(isi as any).select(); if (error) throw error; return data as any; },
    async ubah(t, id, isi) { const { data, error } = await k.from(t).update(isi as any).eq('id', id).select().single(); if (error) throw error; return data as any; },
    async hapus(t, id) { const { error } = await k.from(t).delete().eq('id', id); if (error) throw error; },
    tambahPenghuni: (p) => rpc('tambah_penghuni', { p_nama: p.nama, p_no_wa: p.no_wa, p_kamar_id: p.kamar_id, p_tanggal_masuk: p.tanggal_masuk, p_tagih_mulai: p.tagih_mulai, p_harga_sewa: p.harga_sewa, p_periode_bulan: p.periode_bulan, p_deposit: p.deposit }),
    akhiriSewa: (id, tgl, dep) => rpc('akhiri_sewa', { p_sewa_id: id, p_tanggal: tgl, p_deposit_kembali: dep }),
    hapusPenghuni: (id) => rpc('hapus_penghuni', { p_id: id }),
    async hapusAkun() { await rpc('hapus_akun'); await k.auth.signOut({ scope: 'local' }); },
    async keluar(semua) { const { error } = await k.auth.signOut({ scope: semua ? 'global' : 'local' }); if (error) throw error; },
  };
}

/** Pesan yang bisa dimengerti pengguna, tanpa membocorkan detail teknis. */
export function pesanGalat(e: unknown) {
  const x = (e ?? {}) as { code?: string; message?: string }, m = x.message ?? '';
  if (m.startsWith('LEBIH')) return 'Jumlahnya melebihi sisa tagihan.';
  if (m.startsWith('KURANG')) return 'Jumlah tagihan tidak boleh lebih kecil dari yang sudah dibayar.';
  if (m.startsWith('RIWAYAT')) return 'Penghuni ini sudah pernah membayar. Pakai "Penghuni keluar" supaya riwayatnya tetap ada.';
  if (m.startsWith('BATAS')) return 'Jumlah data di akunmu sudah mencapai batas.';
  if (m.startsWith('KAMAR') || m.startsWith('SEWA')) return 'Datanya sudah berubah. Muat ulang halaman lalu coba lagi.';
  if (x.code === '23P01') return 'Kamar ini sudah terisi di tanggal tersebut.';
  if (x.code === '23505') return 'Data yang sama sudah ada, misalnya nomor kamarnya sama.';
  if (x.code === '23503') return 'Tidak bisa dihapus karena masih dipakai data lain. Arsipkan saja.';
  if (x.code === '23514' || x.code?.startsWith('22')) return 'Ada isian yang tidak sesuai. Cek lagi angka dan tanggalnya.';
  if (/fetch|network/i.test(m)) return 'Tidak bisa terhubung. Cek internetmu lalu coba lagi.';
  return 'Terjadi kesalahan. Coba lagi sebentar.';
}
