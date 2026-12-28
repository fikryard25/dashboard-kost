export interface Kost { id: string; nama: string; alamat: string; lat: number | null; lng: number | null; diarsipkan_pada: string | null }
export interface Kamar { id: string; kost_id: string; nomor: string; harga: number; diarsipkan_pada: string | null }
export interface Penghuni { id: string; nama: string; no_wa: string }
export interface Sewa {
  id: string; kamar_id: string; penghuni_id: string; tanggal_masuk: string; tagih_mulai: string; tanggal_keluar: string | null;
  harga_sewa: number; periode_bulan: number; deposit_diterima: number; deposit_dikembalikan: number;
}
export interface Tagihan { id: string; sewa_id: string; periode_mulai: string; jatuh_tempo: string; jumlah: number }
export interface Pembayaran { id: string; tagihan_id: string; tanggal: string; jumlah: number; metode: string }
/** Dipakai untuk pengeluaran dan pemasukan di luar sewa. kost_id kosong = umum. */
export interface Transaksi { id: string; kost_id: string | null; tanggal: string; kategori: string; jumlah: number; catatan: string }
export interface Bagian { id: string; jenis: string; angka: Record<string, string>; dibuat_pada: string }

export interface Data {
  kost: Kost[]; kamar: Kamar[]; penghuni: Penghuni[]; sewa: Sewa[]; tagihan: Tagihan[];
  pembayaran: Pembayaran[]; pengeluaran: Transaksi[]; pemasukan: Transaksi[]; bagian_keuangan: Bagian[];
}
export type Tabel = keyof Data;
export type Baris<T extends Tabel> = Data[T][number];

export interface PenghuniBaru {
  nama: string; no_wa: string; kamar_id: string; tanggal_masuk: string; tagih_mulai: string;
  harga_sewa: number; periode_bulan: number; deposit: number;
}

/** Sumber data. Ada dua: Supabase (sungguhan) dan demo (di memori). */
export interface Sumber {
  demo: boolean;
  email: string;
  muat(): Promise<Data>;
  tambah<T extends Tabel>(t: T, isi: Partial<Baris<T>>[]): Promise<Baris<T>[]>;
  ubah<T extends Tabel>(t: T, id: string, isi: Partial<Baris<T>>): Promise<Baris<T>>;
  hapus(t: Tabel, id: string): Promise<void>;
  tambahPenghuni(p: PenghuniBaru): Promise<void>;
  akhiriSewa(sewaId: string, tanggal: string, depositKembali: number): Promise<void>;
  hapusPenghuni(id: string): Promise<void>;
  hapusAkun(): Promise<void>;
  keluar(semua: boolean): Promise<void>;
}

export const TABEL: Tabel[] = ['kost', 'kamar', 'penghuni', 'sewa', 'tagihan', 'pembayaran', 'pengeluaran', 'pemasukan', 'bagian_keuangan'];
export type Arah = 'pemasukan' | 'pengeluaran';
export const KATEGORI: Record<Arah, string[]> = {
  pengeluaran: ['Listrik', 'Air', 'Internet', 'Gaji penjaga', 'Kebersihan', 'Perbaikan', 'Lainnya'],
  pemasukan: ['Laundry', 'Parkir', 'Token listrik', 'Denda', 'Jual barang', 'Lainnya'],
};
