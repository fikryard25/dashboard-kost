// Dijalankan setelah build: membuat header keamanan dan menolak kunci rahasia.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { loadEnv } from 'vite';

const env = loadEnv('production', process.cwd(), 'VITE_');
const stop = (m) => { console.error('\nBUILD DIHENTIKAN: ' + m + '\n'); process.exit(1); };

const kunci = env.VITE_SUPABASE_KEY ?? '';
let asal = '';
if (env.VITE_SUPABASE_URL) {
  const u = new URL(env.VITE_SUPABASE_URL);
  if (u.protocol !== 'https:') stop('VITE_SUPABASE_URL harus https.');
  asal = u.origin;
  if (!kunci.startsWith('sb_publishable_')) stop('VITE_SUPABASE_KEY harus publishable key (sb_publishable_...).');
} else console.warn('\nCatatan: Supabase belum diisi, jadi hanya mode demo yang berfungsi.\n');

for (const f of readdirSync('dist', { recursive: true })) {
  if (!/\.(js|html|css|json|webmanifest)$/.test(String(f))) continue;
  if (/sb_secret_[A-Za-z0-9]{8,}/.test(readFileSync('dist/' + f, 'utf8'))) stop('ada secret key di dalam ' + f);
}

// Google Maps butuh izin tambahan. Hanya dibuka kalau kuncinya diisi. 'unsafe-inline' untuk skrip tetap tidak dipakai.
const g = !!env.VITE_GOOGLE_MAPS_KEY, dg = (t) => (g ? ' ' + t : '');
const csp = [
  "default-src 'none'", "script-src 'self'" + dg('https://maps.googleapis.com'), "style-src 'self'" + dg("'unsafe-inline' https://fonts.googleapis.com"), "font-src 'self'" + dg('https://fonts.gstatic.com'),
  "img-src 'self' data: https://tile.openstreetmap.org" + dg('https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com'),
  `connect-src 'self' ${asal} https://nominatim.openstreetmap.org`.replace('  ', ' ') + dg('https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob:'),
  ...(g ? ['worker-src blob:'] : []),
  "manifest-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
  "object-src 'none'", 'upgrade-insecure-requests',
].join('; ');

writeFileSync('dist/_headers', `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`);
console.log('Header keamanan dibuat di dist/_headers');
