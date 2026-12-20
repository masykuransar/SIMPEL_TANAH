import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { copyTextReliable } from '../logic/exporters';

type BhumiBasemapKey = 'google_hybrid' | 'google_streets' | 'esri_sat' | 'osm';

const BHUMI_BASEMAPS: Record<
  BhumiBasemapKey,
  { url: string; label: string; maxZoom: number; attribution: string }
> = {
  google_hybrid: {
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    label: 'Google Hybrid',
    maxZoom: 20,
    attribution: 'Google Maps Hybrid',
  },
  google_streets: {
    url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    label: 'Google Jalan',
    maxZoom: 20,
    attribution: 'Google Maps',
  },
  esri_sat: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    label: 'Esri Satelit',
    maxZoom: 19,
    attribution: 'Tiles &copy; Esri',
  },
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    label: 'OpenStreetMap',
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap',
  },
};

export function buildBhumiUrl(
  lat: number,
  lng: number,
  deltaLat = 0.00114,
  width = 443,
  height = 809
): string {
  const cosLat = Math.cos((lat * Math.PI) / 180) || 1;
  const deltaLng = (deltaLat * (width / height)) / cosLat;

  const minLng = Number((lng - deltaLng).toFixed(7));
  const maxLng = Number((lng + deltaLng).toFixed(7));
  const minLat = Number((lat - deltaLat).toFixed(7));
  const maxLat = Number((lat + deltaLat).toFixed(7));
  const safeLat = Number(lat.toFixed(6));
  const safeLng = Number(lng.toFixed(6));

  // Gunakan koma mentah pada bbox agar kompatibel dengan parser query Bhumi ATR/BPN
  const query = [
    `bbox=${minLng},${minLat},${maxLng},${maxLat}`,
    `height=${height}`,
    `width=${width}`,
    `x=${Math.round(width / 2)}`,
    `y=${Math.round(height / 2)}`,
    `latitude=${safeLat}`,
    `longitude=${safeLng}`,
    `recenter=1`,
  ].join('&');

  return `https://bhumi.atrbpn.go.id/?${query}`;
}

function computeBounds(
  lat: number,
  lng: number,
  deltaLat: number,
  width = 443,
  height = 809
): [[number, number], [number, number]] {
  const cosLat = Math.cos((lat * Math.PI) / 180) || 1;
  const deltaLng = (deltaLat * (width / height)) / cosLat;
  return [
    [lat - deltaLat, lng - deltaLng],
    [lat + deltaLat, lng + deltaLng],
  ];
}

function silentCopyClipboard(text: string): void {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
  }
}

interface BhumiJiplakMapProps {
  initialLat?: number;
  initialLng?: number;
}

export default function BhumiJiplakMap({
  initialLat,
  initialLng,
}: BhumiJiplakMapProps) {
  const startLat = Number.isFinite(initialLat) ? (initialLat as number) : 1.448;
  const startLng = Number.isFinite(initialLng) ? (initialLng as number) : 125.1665;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const activeBasemapRef = useRef<BhumiBasemapKey>('google_hybrid');
  const markerRef = useRef<L.Marker | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const miniTabRef = useRef<Window | null>(null);

  const autoOpenRef = useRef(false);
  const deltaRef = useRef(0.00114);

  const [ready, setReady] = useState(false);
  const [basemap, setBasemap] = useState<BhumiBasemapKey>('google_hybrid');
  const [lat, setLat] = useState(startLat);
  const [lng, setLng] = useState(startLng);
  const [coordInput, setCoordInput] = useState(
    `${startLat.toFixed(6)}, ${startLng.toFixed(6)}`
  );
  const [deltaLat, setDeltaLat] = useState(0.00114);
  const [autoOpen, setAutoOpen] = useState(false);
  const [miniOpen, setMiniOpen] = useState(false);

  // State Mode Jiplak (overlay)
  const [rawImage, setRawImage] = useState<string>('');
  const [overlayImage, setOverlayImage] = useState<string>('');
  const [overlayBounds, setOverlayBounds] = useState<
    [[number, number], [number, number]] | null
  >(null);
  const [opacity, setOpacity] = useState(0.7);
  const [cropTopPx, setCropTopPx] = useState(0);
  const [showOverlay, setShowOverlay] = useState(true);
  const [status, setStatus] = useState(
    'Klik titik di peta Google Maps -> Buka Bhumi ATR/BPN -> Tangkap ke Mode Jiplak.'
  );

  useEffect(() => {
    autoOpenRef.current = autoOpen;
  }, [autoOpen]);

  useEffect(() => {
    deltaRef.current = deltaLat;
  }, [deltaLat]);

  // Crop bagian atas (title bar / address bar browser) secara langsung
  useEffect(() => {
    if (!rawImage) {
      setOverlayImage('');
      return;
    }
    if (cropTopPx <= 0) {
      setOverlayImage(rawImage);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const safeCrop = Math.min(cropTopPx, Math.max(0, img.height - 50));
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height - safeCrop;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(
        img,
        0,
        safeCrop,
        img.width,
        img.height - safeCrop,
        0,
        0,
        canvas.width,
        canvas.height
      );
      setOverlayImage(canvas.toDataURL('image/png'));
    };
    img.src = rawImage;

    return () => {
      cancelled = true;
    };
  }, [rawImage, cropTopPx]);

  // Render / update overlay jiplak di Leaflet
  useEffect(() => {
    if (!ready || !mapRef.current) return;

    if (overlayRef.current) {
      mapRef.current.removeLayer(overlayRef.current);
      overlayRef.current = null;
    }

    if (!overlayImage || !overlayBounds || !showOverlay) return;

    overlayRef.current = L.imageOverlay(overlayImage, overlayBounds, {
      opacity,
      interactive: false,
    }).addTo(mapRef.current);
  }, [overlayImage, overlayBounds, opacity, showOverlay, ready]);

  // Buka / arahkan Mini-Window Bhumi khusus Desktop (popup 443x809)
  const openBhumiMiniWindow = (
    targetLat = lat,
    targetLng = lng,
    targetDelta = deltaLat
  ): boolean => {
    const width = 443;
    const height = 809;
    const url = buildBhumiUrl(targetLat, targetLng, targetDelta, width, height);

    const screenX = typeof window.screenX === 'number' ? window.screenX : 0;
    const screenY = typeof window.screenY === 'number' ? window.screenY : 0;
    const outerW = window.outerWidth || window.innerWidth || 1280;
    const left = Math.max(0, Math.round(screenX + outerW - width - 20));
    const top = Math.max(0, Math.round(screenY + 60));

    let popupWin: Window | null = null;
    try {
      popupWin = window.open(
        url,
        'bhumiMiniTab',
        `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
      );
    } catch {
      popupWin = null;
    }

    const coordText = `${targetLat.toFixed(6)}, ${targetLng.toFixed(6)}`;
    silentCopyClipboard(coordText);

    if (popupWin && !popupWin.closed) {
      miniTabRef.current = popupWin;
      setMiniOpen(true);
      try {
        popupWin.focus();
      } catch {
        // Abaikan pembatasan cross-origin focus
      }
      setStatus(`Mini-window Bhumi diarahkan ke ${coordText}.`);
      return true;
    }

    setStatus(
      `Popup mini-window diblokir browser — gunakan tombol utama "1. Buka Peta Bhumi ATR/BPN ↗" atau "Bhumi /peta ↗".`
    );
    return false;
  };

  const closeMiniWindow = () => {
    if (miniTabRef.current && !miniTabRef.current.closed) {
      miniTabRef.current.close();
      miniTabRef.current = null;
      setMiniOpen(false);
      setStatus('Mini-window Bhumi ditutup.');
    } else {
      setMiniOpen(false);
      setStatus('Tidak ada mini-window Bhumi yang sedang aktif.');
    }
  };

  const handleCopyBhumiLink = async () => {
    const url = buildBhumiUrl(lat, lng, deltaLat, 443, 809);
    const ok = await copyTextReliable(url);
    setStatus(ok ? 'Link Bhumi ATR/BPN berhasil disalin.' : 'Gagal menyalin link.');
  };

  // Tangkap Mini-Window -> langsung muat ke Mode Jiplak
  const captureMiniWindowToJiplak = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setStatus(
        'Fitur tangkap layar langsung hanya tersedia di desktop Chrome/Edge.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { preferCurrentTab: false } as MediaTrackConstraints,
        audio: false,
      });

      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((r) => window.setTimeout(r, 300));

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 443;
      canvas.height = video.videoHeight || 809;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/png');

      stream.getTracks().forEach((t) => t.stop());

      const nextBounds = computeBounds(lat, lng, deltaLat, 443, 809);
      setRawImage(dataUrl);
      setOverlayBounds(nextBounds);
      setShowOverlay(true);
      setCropTopPx(80);

      if (mapRef.current) {
        mapRef.current.fitBounds(nextBounds);
      }

      setStatus(
        'Berhasil ditangkap & dimuat ke mode jiplak. Atur Opacity / Crop Atas jika perlu.'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus(`Tangkapan dibatalkan/gagal: ${msg}`);
    }
  };

  // Alternatif manual: unggah gambar screenshot (untuk HP / file tersimpan)
  const handleUploadManual = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const nextBounds = computeBounds(lat, lng, deltaLat, 443, 809);
        setRawImage(reader.result);
        setOverlayBounds(nextBounds);
        setShowOverlay(true);
        setCropTopPx(0);
        if (mapRef.current) mapRef.current.fitBounds(nextBounds);
        setStatus(`Gambar "${file.name}" dimuat ke mode jiplak.`);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGoToInput = () => {
    const parts = coordInput.split(',').map((s) => parseFloat(s.trim()));
    if (parts.length !== 2 || parts.some(Number.isNaN)) {
      setStatus('Format tidak valid. Contoh: 1.448000, 125.166500');
      return;
    }
    const [newLat, newLng] = parts;
    setLat(newLat);
    setLng(newLng);
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([newLat, newLng]);
      mapRef.current.setView(
        [newLat, newLng],
        Math.max(mapRef.current.getZoom(), 17)
      );
    }
    setStatus(`Titik dipindahkan ke ${newLat.toFixed(6)}, ${newLng.toFixed(6)}.`);
    if (autoOpenRef.current) {
      openBhumiMiniWindow(newLat, newLng, deltaRef.current);
    }
  };

  const clearOverlay = () => {
    setRawImage('');
    setOverlayImage('');
    setOverlayBounds(null);
    setStatus('Overlay mode jiplak dihapus.');
  };

  const downloadOverlayPng = () => {
    if (!overlayImage) return;
    const a = document.createElement('a');
    a.href = overlayImage;
    a.download = `bhumi_${lat.toFixed(5)}_${lng.toFixed(5)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Inisialisasi Leaflet dengan default Google Maps Hybrid
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      keyboard: false,
      zoomControl: true,
      maxZoom: 20,
    }).setView([startLat, startLng], 17);

    const initBm = BHUMI_BASEMAPS[activeBasemapRef.current];
    baseLayerRef.current = L.tileLayer(initBm.url, {
      attribution: initBm.attribution,
      maxZoom: initBm.maxZoom,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: '',
      html: `<div style="width:26px;height:26px;border-radius:9999px;background:#0284c7;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div></div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });

    markerRef.current = L.marker([startLat, startLng], { icon: pinIcon }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextLat = e.latlng.lat;
      const nextLng = e.latlng.lng;
      const coordStr = `${nextLat.toFixed(6)}, ${nextLng.toFixed(6)}`;
      setLat(nextLat);
      setLng(nextLng);
      setCoordInput(coordStr);
      markerRef.current?.setLatLng([nextLat, nextLng]);

      if (autoOpenRef.current) {
        openBhumiMiniWindow(nextLat, nextLng, deltaRef.current);
      } else {
        silentCopyClipboard(coordStr);
        setStatus(`Titik dipilih: ${coordStr}`);
      }
    });

    mapRef.current = map;
    setReady(true);

    const rafId = window.requestAnimationFrame(() => map.invalidateSize());
    const t1 = window.setTimeout(() => map.invalidateSize(), 150);
    const t2 = window.setTimeout(() => map.invalidateSize(), 500);
    const ro =
      typeof ResizeObserver !== 'undefined' && containerRef.current
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    if (ro && containerRef.current) {
      ro.observe(containerRef.current);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      markerRef.current = null;
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ganti basemap hanya saat pilihan basemap berubah
  useEffect(() => {
    if (!ready || !mapRef.current || activeBasemapRef.current === basemap) return;
    activeBasemapRef.current = basemap;
    if (baseLayerRef.current) {
      mapRef.current.removeLayer(baseLayerRef.current);
    }
    const bm = BHUMI_BASEMAPS[basemap];
    baseLayerRef.current = L.tileLayer(bm.url, {
      attribution: bm.attribution,
      maxZoom: bm.maxZoom,
    }).addTo(mapRef.current);
    baseLayerRef.current.bringToBack();
  }, [basemap, ready]);

  const bhumiUrl = buildBhumiUrl(lat, lng, deltaLat, 443, 809);
  const bhumiPetaUrl = 'https://bhumi.atrbpn.go.id/peta';

  return (
    <div className="relative z-0 flex min-h-[calc(100vh-112px)] w-full flex-col overflow-x-hidden bg-slate-950 pb-20 text-slate-100 lg:h-[calc(100vh-112px)] lg:flex-row lg:overflow-hidden lg:pb-0">
      {/* Peta (di atas pada HP agar langsung terlihat, di kanan pada desktop) */}
      <div className="relative z-0 isolate order-1 h-[46vh] min-h-[320px] max-h-[460px] w-full shrink-0 overflow-hidden bg-slate-900 lg:order-2 lg:h-full lg:max-h-none lg:min-w-0 lg:flex-1">
        <div
          ref={containerRef}
          className="h-[46vh] min-h-[320px] max-h-[460px] w-full lg:h-full lg:max-h-none"
        />
      </div>

      {/* Panel Kontrol */}
      <div className="workspace-scroll relative z-10 order-2 w-full shrink-0 space-y-4 overflow-y-auto border-t border-slate-800 bg-slate-950 p-4 lg:order-1 lg:h-full lg:w-96 lg:border-t-0 lg:border-r">
        <div>
          <h1 className="text-lg font-semibold">Bhumi Mini-Window &amp; Jiplak</h1>
          <p className="text-xs text-slate-400">
            Plot lokasi di peta Google Maps, buka Bhumi ATR/BPN, lalu tangkap atau
            unggah screenshot ke mode jiplak.
          </p>
        </div>

        {/* Input Koordinat */}
        <div className="space-y-1.5">
          <label className="text-xs text-slate-300">Koordinat (Lat, Lng)</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={coordInput}
              onChange={(e) => setCoordInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleGoToInput();
              }}
              placeholder="1.448000, 125.166500"
              className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={handleGoToInput}
              className="rounded bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700"
            >
              Plot
            </button>
          </div>
        </div>

        {/* Cakupan Zoom */}
        <div className="space-y-1.5">
          <label className="text-xs text-slate-300">Cakupan Zoom Bhumi</label>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {[
              { label: 'Bidang', value: 0.00114 },
              { label: 'Blok', value: 0.003 },
              { label: 'Kawasan', value: 0.00924 },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDeltaLat(opt.value)}
                className={`rounded-md border py-1.5 ${
                  deltaLat === opt.value
                    ? 'border-sky-400 bg-slate-700 font-medium text-white'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Basemap Google Maps & alternatif */}
        <div className="space-y-1.5">
          <label className="text-xs text-slate-300">Peta Dasar</label>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {(Object.keys(BHUMI_BASEMAPS) as BhumiBasemapKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setBasemap(key)}
                className={`rounded-md border py-1.5 ${
                  basemap === key
                    ? 'border-sky-400 bg-slate-700 font-medium text-white'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {BHUMI_BASEMAPS[key].label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={autoOpen}
            onChange={(e) => setAutoOpen(e.target.checked)}
            className="accent-sky-500"
          />
          Otomatis pindahkan mini-window saat klik peta (Desktop)
        </label>

        {/* Langkah 1 & 2 */}
        <div className="space-y-2">
          {/* Tautan murni target="_blank" tanpa e.preventDefault() agar PASTI terbuka di HP & domain publish */}
          <a
            href={bhumiUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              const coordStr = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
              window.setTimeout(() => silentCopyClipboard(coordStr), 50);
              setStatus(
                `Membuka Bhumi ATR/BPN untuk titik ${coordStr}. Jika halaman utama lambat, coba tombol "Bhumi /peta ↗".`
              );
            }}
            className="block w-full rounded-lg bg-sky-600 py-2.5 text-center text-sm font-medium text-white transition hover:bg-sky-500"
          >
            1. Buka Peta Bhumi ATR/BPN ↗
          </a>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                openBhumiMiniWindow(lat, lng, deltaLat);
              }}
              className="rounded-lg bg-slate-800 py-1.5 text-[11px] font-medium text-sky-300 transition hover:bg-slate-700"
              title="Buka jendela mini 443x809 di desktop"
            >
              Mini-Window ↗
            </button>
            <a
              href={bhumiPetaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                const coordStr = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
                window.setTimeout(() => silentCopyClipboard(coordStr), 50);
                setStatus(
                  `Membuka portal Bhumi /peta — koordinat ${coordStr} disalin ke clipboard.`
                );
              }}
              className="rounded-lg bg-slate-800 py-1.5 text-center text-[11px] font-medium text-emerald-300 transition hover:bg-slate-700"
              title="Buka langsung portal bhumi.atrbpn.go.id/peta"
            >
              Bhumi /peta ↗
            </a>
            <button
              type="button"
              onClick={() => {
                void handleCopyBhumiLink();
              }}
              className="rounded-lg bg-slate-800 py-1.5 text-[11px] font-medium text-slate-100 transition hover:bg-slate-700"
            >
              Salin Link
            </button>
          </div>

          {miniOpen && (
            <button
              type="button"
              onClick={closeMiniWindow}
              className="w-full rounded-lg bg-slate-800 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-900/60"
            >
              Tutup Mini-Window Aktif
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              void captureMiniWindowToJiplak();
            }}
            className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500"
          >
            2. Tangkap ke Mode Jiplak (Desktop)
          </button>

          <label className="block w-full cursor-pointer rounded-lg bg-slate-800 py-2 text-center text-xs font-medium text-slate-100 transition hover:bg-slate-700">
            Atau Unggah Screenshot Manual
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadManual}
              className="hidden"
            />
          </label>
        </div>

        {/* Kontrol Mode Jiplak (tampil saat gambar sudah dimuat) */}
        {rawImage && (
          <div className="space-y-3 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-400">
                Mode Jiplak Aktif
              </span>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={showOverlay}
                  onChange={(e) => setShowOverlay(e.target.checked)}
                  className="accent-emerald-500"
                />
                Tampilkan
              </label>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Transparansi (Opacity)</span>
                <span>{Math.round(opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(parseFloat(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Potong Bar Atas Browser</span>
                <span>{cropTopPx} px</span>
              </div>
              <input
                type="range"
                min={0}
                max={160}
                step={4}
                value={cropTopPx}
                onChange={(e) => setCropTopPx(parseInt(e.target.value, 10))}
                className="w-full accent-sky-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={downloadOverlayPng}
                className="rounded bg-slate-800 py-1.5 text-xs text-slate-100 hover:bg-slate-700"
              >
                Unduh PNG
              </button>
              <button
                type="button"
                onClick={clearOverlay}
                className="rounded bg-slate-800 py-1.5 text-xs text-red-300 hover:bg-red-900/60"
              >
                Hapus Overlay
              </button>
            </div>
          </div>
        )}

        {status && (
          <div className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-sky-300">
            {status}
          </div>
        )}

        {/* Link Langsung Bhumi */}
        <div className="space-y-1">
          <label className="text-[11px] text-slate-400">Link Bhumi ATR/BPN:</label>
          <a
            href={bhumiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block break-all rounded border border-slate-800 bg-slate-900 p-2 font-mono text-[10px] text-sky-400 underline-offset-2 hover:border-sky-600 hover:underline"
          >
            {bhumiUrl}
          </a>
        </div>
      </div>
    </div>
  );
}
