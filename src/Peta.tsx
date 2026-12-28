import { useEffect, useId, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { bacaKoordinat, cariGoogle, cariGratis, KUNCI_GOOGLE, type Tempat } from './lokasi';
import { PetaGoogle } from './PetaGoogle';
import { Ikon } from './ui';

interface Titik { id: string; nama: string; lat: number; lng: number }
const ikon = (aktif: boolean) => L.divIcon({ className: 'pin' + (aktif ? ' aktif' : ''), html: '<svg viewBox="0 0 34 44" width="34" height="44" aria-hidden="true"><path d="M17 43C12 33 1 27 1 16a16 16 0 0 1 32 0c0 11-11 17-16 27z"/><circle cx="17" cy="16" r="6"/></svg>', iconSize: [34, 44], iconAnchor: [17, 43] });

export interface PropPeta { titik: Titik[]; aktif?: string; pilih?: (id: string) => void; tandai?: (lat: number, lng: number) => void; label: string }

function useGoogle() {
  const [g, setG] = useState(!!KUNCI_GOOGLE && !(window as any).__googleGagal);
  useEffect(() => { const f = () => { (window as any).__googleGagal = true; setG(false); }; addEventListener('google-gagal', f); return () => removeEventListener('google-gagal', f); }, []);
  return g;
}
/** Google Maps kalau kuncinya diisi; kalau tidak ada atau gagal, OpenStreetMap. Dengan `tandai`, ketukan memindahkan pin. */
export function Peta(p: PropPeta) { return useGoogle() ? <PetaGoogle {...p} /> : <PetaOsm {...p} />; }

export function CariLokasi({ pilih }: { pilih: (lat: number, lng: number, alamat: string) => void }) {
  const google = useGoogle(), id = useId();
  const [q, setQ] = useState(''), [hasil, setHasil] = useState<Tempat[]>([]), [info, setInfo] = useState(''), urut = useRef(0), tunda = useRef(0);
  useEffect(() => () => clearTimeout(tunda.current), []);
  const cari = async (t: string) => {
    const k = bacaKoordinat(t), n = ++urut.current; clearTimeout(tunda.current);
    if (k) { setHasil([]); setInfo('Pin dipindahkan ke koordinat itu.'); return pilih(k.lat, k.lng, ''); }
    if (t.trim().length < 3) { setHasil([]); return setInfo(t.trim() ? 'Ketik minimal 3 huruf.' : ''); }
    if (/^https?:/i.test(t.trim())) return setInfo('Tautan pendek tidak bisa dibaca. Ketik nama tempat atau tempel koordinatnya.');
    setInfo('Mencari…');
    try { const h = await (google ? cariGoogle(t) : cariGratis(t)); if (n === urut.current) { setHasil(h); setInfo(h.length ? '' : 'Tidak ketemu. Coba nama jalan, kelurahan, atau tempat terkenal di dekatnya.'); } }
    catch { if (n === urut.current) { setHasil([]); setInfo('Pencarian sedang tidak bisa dipakai. Ketuk langsung di peta.'); } }
  };
  // Saran sambil mengetik hanya untuk Google; layanan gratis melarangnya.
  const ketik = (t: string) => { setQ(t); clearTimeout(tunda.current); if (google) tunda.current = window.setTimeout(() => cari(t), 400); };
  const ambil = async (t: Tempat) => { try { const x = await t.ambil(); setHasil([]); setInfo(''); setQ(t.nama); pilih(x.lat, x.lng, x.alamat); } catch { setInfo('Lokasi itu tidak bisa dibuka. Pilih yang lain.'); } };
  return <div className="cari-lokasi"><label htmlFor={id}>Cari lokasi</label>
    <div className="cari-baris"><input id={id} type="search" autoComplete="off" maxLength={300} value={q} placeholder="Nama jalan atau tempat" onChange={(e) => ketik(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void cari(q); } }} /><button type="button" className="tbl" onClick={() => cari(q)}><Ikon n="cari" s={20} />Cari</button></div>
    {hasil.length > 0 && <ul>{hasil.map((t, i) => <li key={i}><button type="button" onClick={() => ambil(t)}><b>{t.nama}</b><small>{t.alamat}</small></button></li>)}</ul>}
    <small role="status">{info}</small></div>;
}

function PetaOsm({ titik, aktif, pilih, tandai, label }: PropPeta) {
  const el = useRef<HTMLDivElement>(null), peta = useRef<L.Map>(null), lapis = useRef<L.LayerGroup>(null), kunci = useRef('');
  const panggil = useRef({ pilih, tandai }); panggil.current = { pilih, tandai };
  useEffect(() => {
    const m = L.map(el.current!, { scrollWheelZoom: false }).setView([-2.5, 118], 4);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
    m.on('click', (e) => panggil.current.tandai?.(e.latlng.lat, e.latlng.wrap().lng));
    lapis.current = L.layerGroup().addTo(m); peta.current = m;
    const o = new ResizeObserver(() => m.invalidateSize()); o.observe(el.current!);
    return () => { o.disconnect(); m.remove(); };
  }, []);
  useEffect(() => {
    lapis.current!.clearLayers();
    for (const t of titik) {
      const p = L.marker([t.lat, t.lng], { icon: ikon(t.id === aktif), title: t.nama, alt: t.nama, keyboard: true, draggable: !!panggil.current.tandai });
      // Nama kost diisi sebagai teks, bukan HTML, supaya tidak bisa disisipi kode.
      if (!panggil.current.tandai) { const n = document.createElement('span'); n.textContent = t.nama; p.bindTooltip(n, { permanent: true, direction: 'bottom', className: 'pin-nama' }); }
      p.on('click', () => panggil.current.pilih?.(t.id));
      p.on('dragend', () => { const q = p.getLatLng().wrap(); panggil.current.tandai?.(q.lat, q.lng); });
      p.addTo(lapis.current!);
    }
    const k = titik.map((t) => t.lat + ',' + t.lng).join(';');
    if (titik.length && k !== kunci.current) {
      if (panggil.current.tandai) peta.current!.setView([titik[0].lat, titik[0].lng], Math.max(16, peta.current!.getZoom()));
      else peta.current!.fitBounds(L.latLngBounds(titik.map((t) => [t.lat, t.lng])), { padding: [60, 60], maxZoom: 16 });
      kunci.current = k;
    }
  }, [titik, aktif]);
  return <div ref={el} className="peta" role="application" aria-label={label} />;
}
