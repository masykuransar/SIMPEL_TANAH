export interface PhotoCoordResult {
  lat: number | null;
  lon: number | null;
  source: 'exif' | 'none';
  rawText: string;
}

export async function extractCoordsFromPhoto(file: File): Promise<PhotoCoordResult> {
  // Read EXIF GPS metadata only (OCR coordinate guessing removed to prevent invalid/North Pole coordinates).
  try {
    const exifr = await import('exifr');
    const gps = await exifr.gps(file);
    const lat = Number(gps?.latitude);
    const lon = Number(gps?.longitude);
    if (
      gps &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180 &&
      !(lat === 0 && lon === 0)
    ) {
      return {
        lat,
        lon,
        source: 'exif',
        rawText: `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
      };
    }
  } catch {
    // Ignore EXIF parsing errors and return none.
  }

  return { lat: null, lon: null, source: 'none', rawText: '' };
}