import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Session } from '@supabase/supabase-js';
import '@fontsource-variable/outfit';
import './gaya.css';
import { klien, sumberSupabase } from './supabase';
import type { Sumber } from './tipe';
import { Penyedia, useToko } from './konteks';
import { Ikon } from './ui';
import { Logo, Masuk, Privasi } from './halaman/Publik';
import { Beranda } from './halaman/Beranda';
import { HalamanPenghuni } from './halaman/Penghuni';
import { Keuangan } from './halaman/Keuangan';
import { Akun } from './halaman/Akun';
const HalamanKost = lazy(() => import('./halaman/Kost').then((m) => ({ default: m.HalamanKost })));

const MENU = [['', 'Beranda', 'rumah'], ['kost', 'Kost', 'pin'], ['penghuni', 'Penghuni', 'orang'], ['keuangan', 'Keuangan', 'uang']] as const;
const jalur = () => location.hash.replace(/^#\/?/, '').split('/');

function Aplikasi({ rute: [h = '', a, b] }: { rute: string[] }) {
  const { sumber } = useToko();
  useEffect(() => { scrollTo(0, 0); document.title = (MENU.find((m) => m[0] === h)?.[1] ?? 'Akun') + ' · Dashboard Kost'; }, [h]);
  return <div className="app"><a className="lewati" href="#isi" onClick={(e) => { e.preventDefault(); document.getElementById('isi')!.focus(); }}>Lewati menu</a>
    <div className="atas-bar"><Logo /><nav aria-label="Menu utama">{MENU.map(([k, n, i]) => <a key={k} href={'#/' + k} aria-current={h === k ? 'page' : undefined}><Ikon n={i} />{n}</a>)}</nav><a className="akun" href="#/akun" aria-current={h === 'akun' ? 'page' : undefined}>Akun<span aria-hidden="true">{(sumber.email[0] ?? 'A').toUpperCase()}</span></a></div>
    {sumber.demo && <p className="demo">Mode demo. Datanya contoh dan perubahanmu tidak disimpan. <button className="tautan" onClick={() => sumber.keluar(false)}>Keluar dari demo</button></p>}
    <main id="isi" tabIndex={-1}><Suspense fallback={<p role="status">Memuat…</p>}>{h === 'kost' ? <HalamanKost id={a} /> : h === 'penghuni' ? <HalamanPenghuni id={a} kamarId={b} /> : h === 'keuangan' ? <Keuangan /> : h === 'akun' ? <Akun /> : <Beranda />}</Suspense></main></div>;
}

function Akar() {
  const [rute, setRute] = useState(jalur()), [sumber, setSumber] = useState<Sumber | null>(null), [siap, setSiap] = useState(!klien);
  const [galat] = useState(() => (/[?&#]error/.test(location.search + location.hash) ? 'Login dibatalkan atau gagal. Coba lagi.' : ''));
  useEffect(() => { const f = () => setRute(jalur()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    if (!klien) return;
    let uid = '';
    const pakai = (s: Session | null) => {
      setSiap(true);
      if ((s?.user.id ?? '') === uid) return; // token diperbarui, pengguna sama
      uid = s?.user.id ?? '';
      setSumber(s ? sumberSupabase(klien!, s.user.email ?? '') : null);
    };
    const { data } = klien.auth.onAuthStateChange((_e, s) => { setTimeout(() => pakai(s)); });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (siap && location.search) history.replaceState(null, '', location.pathname + (galat ? '' : location.hash)); }, [siap, galat]);
  const demo = async () => { const { sumberDemo } = await import('./demo'); location.hash = '#/'; setSumber(sumberDemo(() => { setSumber(null); location.hash = '#/'; })); };
  if (rute[0] === 'privasi') return <Privasi />;
  if (!siap) return <div className="tengah" role="status"><p>Membuka…</p></div>;
  if (!sumber) return <Masuk demo={demo} galatAwal={galat} />;
  return <Penyedia key={sumber.email + sumber.demo} sumber={sumber}><Aplikasi rute={rute} /></Penyedia>;
}

class Pengaman extends Component<{ children: ReactNode }, { rusak: boolean }> {
  state = { rusak: false };
  static getDerivedStateFromError() { return { rusak: true }; }
  render() { return this.state.rusak ? <div className="tengah"><h1>Ada yang tidak beres</h1><p>Muat ulang halaman untuk mencoba lagi. Datamu aman.</p><button className="tbl utama" onClick={() => location.reload()}>Muat ulang</button></div> : this.props.children; }
}
createRoot(document.getElementById('root')!).render(<Pengaman><Akar /></Pengaman>);
