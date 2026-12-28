// Pencarian lokasi dan pemuatan Google Maps.
export const KUNCI_GOOGLE = (import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined) || '';
const CARI_OSM = import.meta.env.VITE_CARI_OSM !== '0';

export interface Tempat { nama: string; alamat: string; ambil: () => Promise<{ lat: number; lng: number; alamat: string }> }

let google: Promise<any> | null = null;
/** Memuat Google Maps sekali. Gagal (kunci salah, kuota, jaringan) = pemanggil pindah ke peta gratis. */
export function muatGoogle(): Promise<any> {
  return (google ??= new Promise((ok, gagal) => {
    const w = window as any, s = document.createElement('script');
    const waktu = setTimeout(() => batal('Google Maps terlalu lama'), 12000);
    const batal = (p: string) => { clearTimeout(waktu); gagal(new Error(p)); dispatchEvent(new Event('google-gagal')); };
    w.__petaSiap = () => { clearTimeout(waktu); ok(w.google.maps); };
    w.gm_authFailure = () => { google = Promise.reject(new Error('Kunci Google ditolak')); google.catch(() => {}); batal('Kunci Google ditolak'); };
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KUNCI_GOOGLE)}&v=quarterly&loading=async&libraries=places&language=id&region=ID&callback=__petaSiap`;
    s.async = true; s.onerror = () => batal('Google Maps tidak bisa dimuat');
    document.head.append(s);
  }));
}

/** Membaca "-6.9, 107.6" atau tautan panjang Google Maps. */
export function bacaKoordinat(t: string) {
  const m = t.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/) ?? t.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/) ?? t.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/) ?? t.match(/[?&](?:q|query|ll)=(-?\d{1,2}\.\d+)(?:,|%2C)(-?\d{1,3}\.\d+)/i);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

let sesi: any = null;
export async function cariGoogle(q: string): Promise<Tempat[]> {
  const { AutocompleteSessionToken, AutocompleteSuggestion } = await (await muatGoogle()).importLibrary('places');
  sesi ??= new AutocompleteSessionToken();
  const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, includedRegionCodes: ['id'], language: 'id', region: 'id', sessionToken: sesi });
  return suggestions.filter((s: any) => s.placePrediction).slice(0, 5).map(({ placePrediction: p }: any) => ({
    nama: p.mainText?.text ?? p.text.text, alamat: p.secondaryText?.text ?? '',
    async ambil() { const t = p.toPlace(); await t.fetchFields({ fields: ['location', 'formattedAddress'] }); sesi = null; return { lat: t.location.lat(), lng: t.location.lng(), alamat: t.formattedAddress ?? '' }; },
  }));
}

// Nominatim (OpenStreetMap): hanya saat pengguna menekan Cari, paling cepat sekali per detik, hasil diingat.
// Aturan pakai: https://operations.osmfoundation.org/policies/nominatim/
const ingat = new Map<string, Tempat[]>();
let terakhir = 0;
export async function cariGratis(q: string): Promise<Tempat[]> {
  if (!CARI_OSM) throw new Error('Pencarian dimatikan');
  const k = q.trim().toLowerCase(), ada = ingat.get(k); if (ada) return ada;
  const tunggu = terakhir + 1100 - Date.now(); terakhir = Math.max(Date.now(), terakhir + 1100);
  if (tunggu > 0) await new Promise((r) => setTimeout(r, tunggu));
  const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q, format: 'jsonv2', limit: '5', countrycodes: 'id', 'accept-language': 'id' }), { credentials: 'omit' });
  if (!r.ok) throw new Error('Pencarian gagal');
  const hasil = ((await r.json()) as { lat: string; lon: string; display_name: string }[]).map((x) => {
    const [nama, ...sisa] = x.display_name.split(', ');
    return { nama, alamat: sisa.join(', '), ambil: async () => ({ lat: Number(x.lat), lng: Number(x.lon), alamat: x.display_name }) };
  });
  ingat.set(k, hasil); return hasil;
}
