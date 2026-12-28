import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { gabung, hariIni, type Gabungan } from './hitung';
import { pesanGalat } from './supabase';
import type { Baris, Data, Sumber, Tabel } from './tipe';

interface Toko {
  d: Data; g: Gabungan; hari: string; sumber: Sumber;
  /** Menjalankan perubahan. Mengembalikan true, atau pesan galat kalau gagal. */
  jalan(f: () => Promise<unknown>, sukses?: string): Promise<true | string>;
  tambah<T extends Tabel>(t: T, isi: Partial<Baris<T>>[]): Promise<void>;
  ubah<T extends Tabel>(t: T, id: string, isi: Partial<Baris<T>>): Promise<void>;
  hapus(t: Tabel, id: string): Promise<void>;
  segarkan(): Promise<void>;
}
const K = createContext<Toko>(null!);
export const useToko = () => useContext(K);

export function Penyedia({ sumber, children }: { sumber: Sumber; children: ReactNode }) {
  const [d, setD] = useState<Data | null>(null);
  const [galat, setGalat] = useState('');
  const [hari, setHari] = useState(hariIni());
  const [pesan, setPesan] = useState<{ teks: string; buruk?: boolean } | null>(null);
  const waktu = useRef(0);
  const segarkan = useCallback(async () => { setD(await sumber.muat()); setHari(hariIni()); setGalat(''); }, [sumber]);
  const mulai = useCallback(() => { segarkan().catch((e) => setGalat(pesanGalat(e))); }, [segarkan]);
  useEffect(mulai, [mulai]);
  // Ganti hari saat aplikasi dibiarkan terbuka: tagihan baru perlu dimuat.
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible' && hariIni() !== hari) mulai(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [hari, mulai]);
  const beri = useCallback((teks: string, buruk = false) => { clearTimeout(waktu.current); setPesan({ teks, buruk }); waktu.current = window.setTimeout(() => setPesan(null), buruk ? 7000 : 3500); }, []);
  // Popover membuat pesan tampil di atas dialog yang sedang terbuka.
  const wadah = useRef<HTMLDivElement>(null);
  useEffect(() => { const w = wadah.current; if (!w?.showPopover) return; if (w.matches(':popover-open')) w.hidePopover(); if (pesan) w.showPopover(); }, [pesan]);
  const g = useMemo(() => d && gabung(d, hari), [d, hari]);

  if (galat && !d) return <div className="tengah"><h1>Data belum bisa dimuat</h1><p>{galat}</p><button className="tbl utama" onClick={mulai}>Coba lagi</button><button className="tbl" onClick={() => sumber.keluar(false)}>Keluar</button></div>;
  if (!d || !g) return <div className="tengah" role="status"><p>Memuat data kost…</p></div>;

  const toko: Toko = {
    d, g, hari, sumber, segarkan,
    async jalan(f, sukses) { try { await f(); if (sukses) beri(sukses); return true; } catch (e) { const p = pesanGalat(e); beri(p, true); return p; } },
    async tambah(t, isi) { const b = await sumber.tambah(t, isi); setD((x) => x && { ...x, [t]: [...x[t], ...b] }); },
    async ubah(t, id, isi) { const b = await sumber.ubah(t, id, isi); setD((x) => x && { ...x, [t]: (x[t] as { id: string }[]).map((r) => (r.id === id ? b : r)) } as Data); },
    async hapus(t, id) { await sumber.hapus(t, id); setD((x) => x && { ...x, [t]: (x[t] as { id: string }[]).filter((r) => r.id !== id) } as Data); },
  };
  return <K.Provider value={toko}>{children}<div ref={wadah} popover="manual" className="pesan-wadah" role="status" aria-live="polite">{pesan && <div className={'pesan' + (pesan.buruk ? ' buruk' : '')}>{pesan.teks}</div>}</div></K.Provider>;
}
