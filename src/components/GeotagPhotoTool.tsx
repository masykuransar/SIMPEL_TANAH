import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, X } from 'lucide-react';

interface GeotagPhotoToolProps {
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export const GeotagPhotoTool: React.FC<GeotagPhotoToolProps> = ({ onNotify }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setPreviewUrl('');
    setStatus('');
    setLoading(false);
  };

  const handleClose = () => {
    setOpen(false);
    reset();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPreviewUrl('');
        setStatus('');
        setLoading(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const getDeviceGps = (): Promise<{ latitude: number; longitude: number }> =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Perangkat ini tidak mendukung GPS Geolocation.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        (err) => {
          if (err.code === 1) reject(new Error('Izin lokasi ditolak. Aktifkan izin lokasi di browser.'));
          else if (err.code === 2) reject(new Error('Posisi perangkat tidak tersedia.'));
          else if (err.code === 3) reject(new Error('Waktu habis saat membaca GPS perangkat.'));
          else reject(new Error(err.message || 'Gagal membaca GPS perangkat.'));
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });

  const degToDmsRational = (deg: number): [number, number][] => {
    const d = Math.floor(Math.abs(deg));
    const minFloat = (Math.abs(deg) - d) * 60;
    const m = Math.floor(minFloat);
    const sec = Math.round((minFloat - m) * 60 * 100);
    return [[d, 1], [m, 1], [sec, 100]];
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      onNotify('File harus berupa gambar (JPG/PNG).', 'warning');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      onNotify('Ukuran foto terlalu besar (maks. 25 MB).', 'warning');
      return;
    }

    setOpen(true);
    reset();
    setLoading(true);
    setStatus('1/3 Mencari koordinat (EXIF foto / GPS perangkat)...');

    let lat: number | undefined;
    let lon: number | undefined;
    let source = '';

    // 1. Try EXIF GPS first.
    try {
      const exifr = await import('exifr');
      const gps = await exifr.gps(file);
      if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
        lat = Number(gps.latitude);
        lon = Number(gps.longitude);
        source = 'EXIF foto';
      }
    } catch (err) {
      // Fall through to device GPS.
    }

    // 2. Fallback to device GPS.
    if (lat === undefined || lon === undefined) {
      try {
        const gps = await getDeviceGps();
        lat = gps.latitude;
        lon = gps.longitude;
        source = 'GPS perangkat';
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mendapat koordinat.';
        setStatus(msg);
        onNotify(msg, 'warning');
        setLoading(false);
        return;
      }
    }

    setStatus(`2/3 Koordinat didapat (${source}): ${lat.toFixed(6)}, ${lon.toFixed(6)}. Menggambar watermark...`);

    // 3. Load image.
    const objectUrl = URL.createObjectURL(file);
    let img: HTMLImageElement;
    try {
      img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Gagal memuat gambar. Pastikan file foto valid.'));
        image.src = objectUrl;
      });
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      const msg = err instanceof Error ? err.message : 'Gagal memuat gambar.';
      setStatus(msg);
      onNotify(msg, 'warning');
      setLoading(false);
      return;
    }
    URL.revokeObjectURL(objectUrl);

    // 4. Draw watermark.
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const msg = 'Gagal membuat canvas gambar.';
      setStatus(msg);
      onNotify(msg, 'warning');
      setLoading(false);
      return;
    }
    ctx.drawImage(img, 0, 0);

    const fontSize = Math.max(20, Math.round(canvas.width * 0.035));
    const barHeight = Math.round(fontSize * 3.2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(0, canvas.height - barHeight, canvas.width, barHeight);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.fillText(
      `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
      Math.round(fontSize * 0.7),
      canvas.height - barHeight + Math.round(fontSize * 1.35)
    );

    const waktu = new Date().toLocaleString('id-ID');
    ctx.font = `${Math.round(fontSize * 0.75)}px sans-serif`;
    ctx.fillText(
      `Waktu: ${waktu} | Sumber: ${source}`,
      Math.round(fontSize * 0.7),
      canvas.height - barHeight + Math.round(fontSize * 2.5)
    );

    let jpegDataUrl = '';
    try {
      jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    } catch {
      const msg = 'Gagal mengonversi gambar ke JPEG.';
      setStatus(msg);
      onNotify(msg, 'warning');
      setLoading(false);
      return;
    }
    if (!jpegDataUrl) {
      const msg = 'Hasil gambar kosong.';
      setStatus(msg);
      onNotify(msg, 'warning');
      setLoading(false);
      return;
    }

    setStatus('3/3 Menyuntikkan metadata EXIF GPS ke dalam file...');

    // 5. Inject EXIF GPS (lazy-load piexifjs only when needed).
    let finalDataUrl = jpegDataUrl;
    try {
      const piexifMod = await import('piexifjs');
      const piexif = (piexifMod as any).default ?? piexifMod;
      const gpsIfd: Record<string, any> = {};
      gpsIfd[piexif.GPSIFD.GPSLatitudeRef] = lat >= 0 ? 'N' : 'S';
      gpsIfd[piexif.GPSIFD.GPSLatitude] = degToDmsRational(lat);
      gpsIfd[piexif.GPSIFD.GPSLongitudeRef] = lon >= 0 ? 'E' : 'W';
      gpsIfd[piexif.GPSIFD.GPSLongitude] = degToDmsRational(lon);

      const exifBytes = piexif.dump({ GPS: gpsIfd });
      finalDataUrl = piexif.insert(exifBytes, jpegDataUrl);
    } catch (err) {
      // Keep the watermarked image even if EXIF injection fails.
      const msg = err instanceof Error ? err.message : 'Gagal menyuntikkan EXIF.';
      onNotify(`${msg} Foto tetap diunduh dengan watermark.`, 'warning');
    }

    setPreviewUrl(finalDataUrl);
    setStatus(`Selesai! Foto sudah punya TEKS watermark sekaligus EXIF GPS (${lat.toFixed(6)}, ${lon.toFixed(6)}).`);
    onNotify('Geotag foto lengkap selesai. Gunakan tombol Unduh.', 'success');
    setLoading(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
        className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hc-card disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
        <span>Geotag Foto (Teks+EXIF)</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="geotag-modal-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-lg border border-slate-200 bg-white p-4 shadow-xl hc-card"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 id="geotag-modal-title" className="text-sm font-bold text-slate-900">
                Geotag Foto (Teks + EXIF)
              </h3>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Tutup dialog geotag"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hc-card"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mb-2 text-xs text-slate-600 hc-muted">{status}</p>
            {loading && (
              <div className="mb-2 flex items-center gap-2 text-xs text-slate-500 hc-muted">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Memproses...</span>
              </div>
            )}
            {previewUrl && (
              <>
                <img src={previewUrl} alt="Pratinjau foto geotag" className="max-h-[60vh] w-full rounded-md border border-slate-200" />
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={previewUrl}
                    download={`geotag_lengkap_${Date.now()}.jpg`}
                    className="inline-flex min-h-[38px] items-center rounded-md bg-[#183a63] px-3.5 text-xs font-semibold text-white hover:opacity-95 hc-active"
                  >
                    Unduh Foto Geotag
                  </a>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="inline-flex min-h-[38px] items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 hc-card"
                  >
                    Tutup
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default GeotagPhotoTool;
