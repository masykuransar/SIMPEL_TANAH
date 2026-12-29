import { parseCoordinateTextBlock } from './geometry';

export interface PhotoCoordResult {
  lat: number | null;
  lon: number | null;
  source: 'exif' | 'ocr' | 'none';
  rawText: string;
}

export async function extractCoordsFromPhoto(file: File): Promise<PhotoCoordResult> {
  // 1. Try EXIF GPS metadata first.
  try {
    const exifr = await import('exifr');
    const gps = await exifr.gps(file);
    if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
      return {
        lat: Number(gps.latitude),
        lon: Number(gps.longitude),
        source: 'exif',
        rawText: `${Number(gps.latitude).toFixed(6)}, ${Number(gps.longitude).toFixed(6)}`,
      };
    }
  } catch {
    // Fall through to OCR.
  }

  // 2. Fallback: OCR text in the photo, parsed flexibly.
  let rawText = '';
  try {
    const tess = await import('tesseract.js');
    const worker = await tess.createWorker('eng');
    const ret = await worker.recognize(file);
    await worker.terminate();
    rawText = ret?.data?.text || '';

    // Use the same flexible parser as manual coordinate input (decimals, DMS, TM-3, links, etc.).
    const parsed = parseCoordinateTextBlock(rawText, 'auto');
    if (parsed.points.length > 0) {
      const pt = parsed.points[0];
      return { lat: pt.y, lon: pt.x, source: 'ocr', rawText };
    }

    // Last-resort decimal regex.
    const coordRegex = /(-?\d{1,3}[.,]\d{4,})\s*[,;\s]\s*(-?\d{1,3}[.,]\d{4,})/;
    const match = rawText.match(coordRegex);
    if (match) {
      const lat = parseFloat(match[1].replace(',', '.'));
      const lon = parseFloat(match[2].replace(',', '.'));
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        return { lat, lon, source: 'ocr', rawText };
      }
    }
  } catch {
    // ignore
  }

  return { lat: null, lon: null, source: 'none', rawText };
}