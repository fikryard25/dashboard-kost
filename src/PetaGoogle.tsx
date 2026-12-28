import { useEffect, useRef, useState } from 'react';
import { muatGoogle } from './lokasi';
import type { PropPeta } from './Peta';

const ikon = (m: any, aktif: boolean) => ({ path: 'M17 43C12 33 1 27 1 16a16 16 0 0 1 32 0c0 11-11 17-16 27z', fillColor: aktif ? '#2F33F5' : '#07080F', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2, anchor: new m.Point(17, 43), labelOrigin: new m.Point(17, 56) });

export function PetaGoogle({ titik, aktif, pilih, tandai, label }: PropPeta) {
  const el = useRef<HTMLDivElement>(null), peta = useRef<any>(null), pin = useRef<any[]>([]), kunci = useRef(''), [m, setM] = useState<any>(null);
  const panggil = useRef({ pilih, tandai }); panggil.current = { pilih, tandai };
  useEffect(() => { let hidup = true; muatGoogle().then((x) => hidup && setM(x), () => {}); return () => { hidup = false; }; }, []);
  useEffect(() => {
    if (!m) return;
    peta.current = new m.Map(el.current, { center: { lat: -2.5, lng: 118 }, zoom: 4, mapTypeControl: false, streetViewControl: false, fullscreenControl: false, gestureHandling: 'cooperative', clickableIcons: false });
    peta.current.addListener('click', (e: any) => panggil.current.tandai?.(e.latLng.lat(), e.latLng.lng()));
  }, [m]);
  useEffect(() => {
    if (!m || !peta.current) return;
    pin.current.forEach((p) => p.setMap(null));
    pin.current = titik.map((t) => {
      const ubah = !!panggil.current.tandai;
      const p = new m.Marker({ map: peta.current, position: { lat: t.lat, lng: t.lng }, title: t.nama, icon: ikon(m, ubah || t.id === aktif), draggable: ubah, ...(ubah ? {} : { label: { text: t.nama, className: 'pin-google', color: '#fff', fontSize: '14px' } }) });
      p.addListener('click', () => panggil.current.pilih?.(t.id));
      p.addListener('dragend', () => { const q = p.getPosition(); panggil.current.tandai?.(q.lat(), q.lng()); });
      return p;
    });
    const k = titik.map((t) => t.lat + ',' + t.lng).join(';');
    if (titik.length && k !== kunci.current) {
      kunci.current = k;
      if (titik.length === 1) { peta.current.setCenter({ lat: titik[0].lat, lng: titik[0].lng }); peta.current.setZoom(Math.max(16, peta.current.getZoom() ?? 0)); }
      else { const b = new m.LatLngBounds(); titik.forEach((t) => b.extend(t)); peta.current.fitBounds(b, 70); }
    }
  }, [m, titik, aktif]);
  return <div ref={el} className="peta" role="application" aria-label={label} />;
}
