export interface PhotoCoordResult {
  lat: number;
  lon: number;
  source: 'exif' | 'ocr';
}

export async function extractCoordsFromPhoto(file: File): Promise<PhotoCoordResult | null> {
  // 1. Try EXIF GPS metadata first.
  try {
    const exifr = await import('exifr');
    const gps = await exifr.gps(file);
    if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
      return { lat: Number(gps.latitude), lon: Number(gps.longitude), source: 'exif' };
    }
  } catch {
    // Fall through to OCR.
  }

  // 2. Fallback: OCR text in the photo.
  try {
    const tess = await import('tesseract.js');
    const worker = await tess.createWorker('eng');
    const ret = await worker.recognize(file);
    await worker.terminate();
    const text = ret?.data?.text || '';
    const coordRegex = /(-?\d{1,3}\.\d{4,})\s*[,;\s]\s*(-?\d{1,3}\.\d{4,})/;
    const match = text.match(coordRegex);
    if (match) {
      const lat = parseFloat(match[1]);
      const lon = parseFloat(match[2]);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        return { lat, lon, source: 'ocr' };
      }
    }
  } catch {
    // ignore
  }

  return null;
}