import type { SketchPoint, SketchState } from '../types';
import { computeSketchStats, getEdgeCardinalDirection } from './geometry';

/**
 * Seluruh 16 Zona TM-3° (DGN95 / WGS84) Standar ATR/BPN Indonesia
 * Rentang 93°BT – 141°BT (Aceh hingga Papua), lebar zona 3°:
 * - False Easting (FE)  = 200.000 m
 * - False Northing (FN) = 1.500.000 m
 * - Scale Factor (k0)   = 0.9999
 */
export interface Tm3ZoneDef {
  id: string;
  label: string;
  centralMeridian: number;
  minLon: number;
  maxLon: number;
  regionHint: string;
}

export const INDONESIA_TM3_ZONES: Tm3ZoneDef[] = [
  { id: '46.2', label: 'TM-3° Zona 46.2 (94.5°BT)', centralMeridian: 94.5, minLon: 93, maxLon: 96, regionHint: 'Aceh Barat' },
  { id: '47.1', label: 'TM-3° Zona 47.1 (97.5°BT)', centralMeridian: 97.5, minLon: 96, maxLon: 99, regionHint: 'Aceh Timur, Sumut Barat' },
  { id: '47.2', label: 'TM-3° Zona 47.2 (100.5°BT)', centralMeridian: 100.5, minLon: 99, maxLon: 102, regionHint: 'Sumut, Sumbar, Riau Barat' },
  { id: '48.1', label: 'TM-3° Zona 48.1 (103.5°BT)', centralMeridian: 103.5, minLon: 102, maxLon: 105, regionHint: 'Riau, Jambi, Sumsel, Kepri, Bengkulu' },
  { id: '48.2', label: 'TM-3° Zona 48.2 (106.5°BT)', centralMeridian: 106.5, minLon: 105, maxLon: 108, regionHint: 'Lampung, Banten, DKI Jakarta, Jabar Barat, Babel' },
  { id: '49.1', label: 'TM-3° Zona 49.1 (109.5°BT)', centralMeridian: 109.5, minLon: 108, maxLon: 111, regionHint: 'Jabar Timur, Jateng, DIY, Kalbar' },
  { id: '49.2', label: 'TM-3° Zona 49.2 (112.5°BT)', centralMeridian: 112.5, minLon: 111, maxLon: 114, regionHint: 'Jatim, Kalteng' },
  { id: '50.1', label: 'TM-3° Zona 50.1 (115.5°BT)', centralMeridian: 115.5, minLon: 114, maxLon: 117, regionHint: 'Bali, NTB Barat, Kalsel, Kaltim Barat' },
  { id: '50.2', label: 'TM-3° Zona 50.2 (118.5°BT)', centralMeridian: 118.5, minLon: 117, maxLon: 120, regionHint: 'NTB Timur, Kaltim, Kaltara, Sulbar, Sulsel' },
  { id: '51.1', label: 'TM-3° Zona 51.1 (121.5°BT)', centralMeridian: 121.5, minLon: 120, maxLon: 123, regionHint: 'NTT, Sulteng, Sultra, Gorontalo' },
  { id: '51.2', label: 'TM-3° Zona 51.2 (124.5°BT)', centralMeridian: 124.5, minLon: 123, maxLon: 126, regionHint: 'Sulawesi Utara, NTT Timur' },
  { id: '52.1', label: 'TM-3° Zona 52.1 (127.5°BT)', centralMeridian: 127.5, minLon: 126, maxLon: 129, regionHint: 'Maluku Utara, Maluku Barat' },
  { id: '52.2', label: 'TM-3° Zona 52.2 (130.5°BT)', centralMeridian: 130.5, minLon: 129, maxLon: 132, regionHint: 'Maluku, Papua Barat Daya' },
  { id: '53.1', label: 'TM-3° Zona 53.1 (133.5°BT)', centralMeridian: 133.5, minLon: 132, maxLon: 135, regionHint: 'Papua Barat, Papua Tengah Barat' },
  { id: '53.2', label: 'TM-3° Zona 53.2 (136.5°BT)', centralMeridian: 136.5, minLon: 135, maxLon: 138, regionHint: 'Papua Tengah, Papua' },
  { id: '54.1', label: 'TM-3° Zona 54.1 (139.5°BT)', centralMeridian: 139.5, minLon: 138, maxLon: 141.5, regionHint: 'Papua Selatan, Papua Pegunungan, Jayapura' },
];

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);

export function detectTm3Zone(lon: number): Tm3ZoneDef {
  const clamped = Math.max(93.1, Math.min(141.0, lon));
  const found = INDONESIA_TM3_ZONES.find((z) => clamped >= z.minLon && clamped < z.maxLon);
  return found ?? INDONESIA_TM3_ZONES[4]; // Fallback 48.2 (Jakarta)
}

export function getTm3ZoneById(zoneId: string): Tm3ZoneDef {
  return (
    INDONESIA_TM3_ZONES.find((z) => z.id === zoneId) ??
    INDONESIA_TM3_ZONES[4]
  );
}

/**
 * Forward Transverse Mercator: WGS84 (lat, lon) -> Indonesian TM-3° (X Easting, Y Northing)
 */
export function wgs84ToTm3(
  lat: number,
  lon: number,
  zoneId?: string
): { x: number; y: number; zone: Tm3ZoneDef } {
  const zone = zoneId ? getTm3ZoneById(zoneId) : detectTm3Zone(lon);
  const k0 = 0.9999;
  const fe = 200000;
  const fn = 1500000;

  const phi = (lat * Math.PI) / 180;
  const lam = (lon * Math.PI) / 180;
  const lam0 = (zone.centralMeridian * Math.PI) / 180;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
  const T = tanPhi * tanPhi;
  const C = WGS84_EP2 * cosPhi * cosPhi;
  const A = cosPhi * (lam - lam0);

  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const M =
    WGS84_A *
    ((1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * phi -
      ((3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * phi) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * phi) -
      ((35 * e6) / 3072) * Math.sin(6 * phi));

  const x =
    fe +
    k0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * WGS84_EP2) * Math.pow(A, 5)) / 120);

  const y =
    fn +
    k0 *
      (M +
        N *
          tanPhi *
          ((A * A) / 2 +
            ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
            ((61 - 58 * T + T * T + 600 * C - 330 * WGS84_EP2) * Math.pow(A, 6)) / 720));

  return { x, y, zone };
}

/**
 * Inverse Transverse Mercator: Indonesian TM-3° (X, Y, zoneId) -> WGS84 (lat, lon)
 */
export function tm3ToWgs84(
  easting: number,
  northing: number,
  zoneId: string
): { lat: number; lon: number } {
  const zone = getTm3ZoneById(zoneId);
  const k0 = 0.9999;
  const fe = 200000;
  const fn = 1500000;

  const x = easting - fe;
  const y = northing - fn;
  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));

  const M = y / k0;
  const mu = M / (WGS84_A * (1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
    ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu) +
    ((1097 * Math.pow(e1, 4)) / 512) * Math.sin(8 * mu);

  const sinP = Math.sin(phi1);
  const cosP = Math.cos(phi1);
  const tanP = Math.tan(phi1);

  const N1 = WGS84_A / Math.sqrt(1 - e2 * sinP * sinP);
  const T1 = tanP * tanP;
  const C1 = WGS84_EP2 * cosP * cosP;
  const R1 = (WGS84_A * (1 - e2)) / Math.pow(1 - e2 * sinP * sinP, 1.5);
  const D = x / (N1 * k0);

  const latRad =
    phi1 -
    ((N1 * tanP) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * WGS84_EP2) * Math.pow(D, 4)) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * WGS84_EP2 - 3 * C1 * C1) *
          Math.pow(D, 6)) /
          720);

  const lonRad =
    (zone.centralMeridian * Math.PI) / 180 +
    (D -
      ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * WGS84_EP2 + 24 * T1 * T1) * Math.pow(D, 5)) /
        120) /
      cosP;

  return {
    lat: (latRad * 180) / Math.PI,
    lon: (lonRad * 180) / Math.PI,
  };
}

// =========================================================================
// AUTOCAD .DXF EXPORTER (AC1009 / R12 — kompatibel AutoCAD, Civil 3D, GeoKKP, QGIS)
// =========================================================================
export function buildParcelDxf(
  sketch: SketchState,
  opts: {
    tm3ZoneId?: string;
    title?: string;
    setbackGeoPoints?: SketchPoint[];
  } = {}
): { content: string; zoneLabel: string } {
  const stats = computeSketchStats(sketch);
  const isGeo = sketch.mode === 'geo';

  const zone = isGeo && stats.centroid
    ? opts.tm3ZoneId
      ? getTm3ZoneById(opts.tm3ZoneId)
      : detectTm3Zone(stats.centroid.lon)
    : null;

  const toXY = (pt: SketchPoint): { x: number; y: number } => {
    if (isGeo && zone) {
      const r = wgs84ToTm3(pt.y, pt.x, zone.id);
      return { x: r.x, y: r.y };
    }
    return { x: pt.x, y: pt.y };
  };

  const lines: string[] = [];
  const push = (code: number | string, value: string | number) => {
    lines.push(String(code), String(value));
  };

  const addLayer = (name: string, color: number) => {
    push(0, 'LAYER');
    push(2, name);
    push(70, 0);
    push(62, color);
    push(6, 'CONTINUOUS');
  };

  const addPolyline = (pts: Array<{ x: number; y: number }>, layer: string, closed = true) => {
    if (pts.length < 2) return;
    push(0, 'POLYLINE');
    push(8, layer);
    push(66, 1);
    push(70, closed ? 1 : 0);
    for (const p of pts) {
      push(0, 'VERTEX');
      push(8, layer);
      push(10, p.x.toFixed(3));
      push(20, p.y.toFixed(3));
      push(30, '0.000');
    }
    push(0, 'SEQEND');
    push(8, layer);
  };

  const addCircle = (x: number, y: number, r: number, layer: string) => {
    push(0, 'CIRCLE');
    push(8, layer);
    push(10, x.toFixed(3));
    push(20, y.toFixed(3));
    push(30, '0.000');
    push(40, r.toFixed(3));
  };

  const addText = (x: number, y: number, height: number, text: string, layer: string) => {
    const clean = text.replace(/[\r\n]+/g, ' ').trim();
    if (!clean) return;
    push(0, 'TEXT');
    push(8, layer);
    push(10, x.toFixed(3));
    push(20, y.toFixed(3));
    push(30, '0.000');
    push(40, height.toFixed(2));
    push(1, clean);
  };

  // HEADER
  push(0, 'SECTION');
  push(2, 'HEADER');
  push(9, '$ACADVER');
  push(1, 'AC1009');
  push(9, '$INSUNITS');
  push(70, 6); // Meters
  push(0, 'ENDSEC');

  // TABLES (Layers)
  push(0, 'SECTION');
  push(2, 'TABLES');
  push(0, 'TABLE');
  push(2, 'LAYER');
  push(70, 7);
  addLayer('BATAS_BIDANG', 2); // Yellow
  addLayer('PATOK_BPN', 1); // Red
  addLayer('TEKS_PATOK', 7); // White/Black
  addLayer('LABEL_UKURAN', 4); // Cyan
  addLayer('SUB_BIDANG', 3); // Green
  addLayer('GARIS_SEMPADAN_GSB', 6); // Magenta
  addLayer('PINPOINT', 1); // Red
  push(0, 'ENDTAB');
  push(0, 'ENDSEC');

  // ENTITIES
  push(0, 'SECTION');
  push(2, 'ENTITIES');

  const mainXY = sketch.points.map(toXY);
  if (mainXY.length >= 2) {
    addPolyline(mainXY, 'BATAS_BIDANG', mainXY.length >= 3);
  }

  // Adaptive text size based on parcel perimeter
  const textH = Math.max(0.45, Math.min(3.0, (stats.perim || 40) * 0.012));
  const stakeR = Math.max(0.18, textH * 0.32);

  mainXY.forEach((p, idx) => {
    addCircle(p.x, p.y, stakeR, 'PATOK_BPN');
    addText(p.x + stakeR * 1.6, p.y + stakeR * 1.6, textH, `P${idx + 1}`, 'TEKS_PATOK');

    if (mainXY.length >= 2 && (idx < mainXY.length - 1 || mainXY.length >= 3)) {
      const next = mainXY[(idx + 1) % mainXY.length];
      const mx = (p.x + next.x) / 2;
      const my = (p.y + next.y) / 2;
      const len = stats.sides[idx] ?? Math.hypot(next.x - p.x, next.y - p.y);
      const dir = getEdgeCardinalDirection(sketch, idx);
      addText(mx, my, textH * 0.85, `${len.toFixed(2)} m (${dir.code})`, 'LABEL_UKURAN');
    }
  });

  // Area & title annotation at centroid
  if (mainXY.length >= 3) {
    const cx = mainXY.reduce((a, p) => a + p.x, 0) / mainXY.length;
    const cy = mainXY.reduce((a, p) => a + p.y, 0) / mainXY.length;
    const areaStr = `LUAS: ${stats.area.toFixed(2)} m2`;
    addText(cx, cy, textH * 1.15, areaStr, 'LABEL_UKURAN');
    if (opts.title) {
      addText(cx, cy + textH * 1.6, textH * 0.9, opts.title, 'TEKS_PATOK');
    }
  }

  // Sub-parcels
  (sketch.subParcels || []).forEach((sp) => {
    const spXY = sp.points.map(toXY);
    if (spXY.length >= 3) {
      addPolyline(spXY, 'SUB_BIDANG', true);
      const scx = spXY.reduce((a, p) => a + p.x, 0) / spXY.length;
      const scy = spXY.reduce((a, p) => a + p.y, 0) / spXY.length;
      addText(scx, scy, textH * 0.95, `${sp.label} (${sp.area.toFixed(1)} m2)`, 'SUB_BIDANG');
    }
  });

  // Optional GSB setback polygon
  if (opts.setbackGeoPoints && opts.setbackGeoPoints.length >= 3) {
    addPolyline(opts.setbackGeoPoints.map(toXY), 'GARIS_SEMPADAN_GSB', true);
  }

  // Pinpoint
  if (sketch.pinpoint && isGeo && zone) {
    const pin = wgs84ToTm3(sketch.pinpoint.lat, sketch.pinpoint.lon, zone.id);
    addCircle(pin.x, pin.y, stakeR * 1.5, 'PINPOINT');
    addText(pin.x + stakeR * 2.2, pin.y, textH * 0.85, 'PINPOINT', 'PINPOINT');
  }

  push(0, 'ENDSEC');
  push(0, 'EOF');

  return {
    content: lines.join('\r\n') + '\r\n',
    zoneLabel: zone ? zone.label : 'Koordinat Meter Lokal',
  };
}

// =========================================================================
// GOOGLE EARTH / AVENZA .KML EXPORTER
// =========================================================================
function xmlEsc(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildParcelKml(
  sketch: SketchState,
  opts: { title?: string; description?: string; setbackGeoPoints?: SketchPoint[] } = {}
): string {
  const stats = computeSketchStats(sketch);
  const title = opts.title || 'Bidang Tanah - Sahabat Tanah';
  const desc =
    opts.description ||
    `Luas: ${stats.area.toFixed(2)} m² | Keliling: ${stats.perim.toFixed(2)} m | ${sketch.points.length} Titik Patok`;

  const coordRing = (pts: SketchPoint[]) => {
    const closed = pts.length >= 3 ? [...pts, pts[0]] : pts;
    return closed.map((p) => `${p.x.toFixed(7)},${p.y.toFixed(7)},0`).join(' ');
  };

  const parts: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    `    <name>${xmlEsc(title)}</name>`,
    `    <description>${xmlEsc(desc)}</description>`,
    '    <Style id="parcelStyle">',
    '      <LineStyle><color>ff00bfff</color><width>3</width></LineStyle>',
    '      <PolyStyle><color>5510b981</color></PolyStyle>',
    '    </Style>',
    '    <Style id="subParcelStyle">',
    '      <LineStyle><color>ffffffff</color><width>2</width></LineStyle>',
    '      <PolyStyle><color>5538bdf8</color></PolyStyle>',
    '    </Style>',
    '    <Style id="gsbStyle">',
    '      <LineStyle><color>ff3b82f6</color><width>2</width></LineStyle>',
    '      <PolyStyle><color>22f43f5e</color></PolyStyle>',
    '    </Style>',
  ];

  if (sketch.points.length >= 3) {
    parts.push(
      '    <Placemark>',
      `      <name>${xmlEsc(title)}</name>`,
      `      <description>${xmlEsc(desc)}</description>`,
      '      <styleUrl>#parcelStyle</styleUrl>',
      '      <Polygon><outerBoundaryIs><LinearRing>',
      `        <coordinates>${coordRing(sketch.points)}</coordinates>`,
      '      </LinearRing></outerBoundaryIs></Polygon>',
      '    </Placemark>'
    );
  } else if (sketch.points.length === 2) {
    parts.push(
      '    <Placemark>',
      `      <name>${xmlEsc(title)}</name>`,
      '      <styleUrl>#parcelStyle</styleUrl>',
      '      <LineString>',
      `        <coordinates>${coordRing(sketch.points)}</coordinates>`,
      '      </LineString>',
      '    </Placemark>'
    );
  }

  sketch.points.forEach((pt, idx) => {
    parts.push(
      '    <Placemark>',
      `      <name>P${idx + 1}</name>`,
      `      <description>Patok P${idx + 1} (${pt.y.toFixed(6)}, ${pt.x.toFixed(6)})</description>`,
      `      <Point><coordinates>${pt.x.toFixed(7)},${pt.y.toFixed(7)},0</coordinates></Point>`,
      '    </Placemark>'
    );
  });

  if (sketch.pinpoint) {
    parts.push(
      '    <Placemark>',
      '      <name>Pinpoint Lokasi</name>',
      `      <Point><coordinates>${sketch.pinpoint.lon.toFixed(7)},${sketch.pinpoint.lat.toFixed(7)},0</coordinates></Point>`,
      '    </Placemark>'
    );
  }

  (sketch.subParcels || []).forEach((sp) => {
    if (sp.points.length < 3) return;
    parts.push(
      '    <Placemark>',
      `      <name>${xmlEsc(sp.label)} (${sp.area.toFixed(1)} m²)</name>`,
      '      <styleUrl>#subParcelStyle</styleUrl>',
      '      <Polygon><outerBoundaryIs><LinearRing>',
      `        <coordinates>${coordRing(sp.points)}</coordinates>`,
      '      </LinearRing></outerBoundaryIs></Polygon>',
      '    </Placemark>'
    );
  });

  if (opts.setbackGeoPoints && opts.setbackGeoPoints.length >= 3) {
    parts.push(
      '    <Placemark>',
      '      <name>Area Efektif Bangunan (GSB)</name>',
      '      <styleUrl>#gsbStyle</styleUrl>',
      '      <Polygon><outerBoundaryIs><LinearRing>',
      `        <coordinates>${coordRing(opts.setbackGeoPoints)}</coordinates>`,
      '      </LinearRing></outerBoundaryIs></Polygon>',
      '    </Placemark>'
    );
  }

  parts.push('  </Document>', '</kml>');
  return parts.join('\n');
}

// =========================================================================
// .KML & .GPX IMPORTER (Google Earth, Avenza Maps, GPS Handheld Garmin)
// =========================================================================
function stripClosingDuplicate(pts: SketchPoint[]): SketchPoint[] {
  if (
    pts.length > 3 &&
    Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 1e-7
  ) {
    return pts.slice(0, -1);
  }
  return pts;
}

export function parseKmlOrGpxText(rawText: string): {
  points: SketchPoint[];
  detectedFormat: 'KML' | 'GPX';
} | null {
  const txt = String(rawText || '').trim();
  if (!txt) return null;

  // Prefer native DOMParser for namespace-safe KML & GPX parsing
  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(txt, 'application/xml');
      const hasParseErr = doc.getElementsByTagName('parsererror').length > 0;
      if (!hasParseErr) {
        const rootName = (doc.documentElement?.localName || '').toLowerCase();

        // KML: <coordinates>lon,lat[,alt] ...</coordinates> (supports kml:coordinates)
        const coordEls = Array.from(doc.getElementsByTagNameNS('*', 'coordinates'));
        if (rootName === 'kml' || coordEls.length > 0) {
          let bestRing: SketchPoint[] = [];
          for (const el of coordEls) {
            const tokens = (el.textContent || '').trim().split(/\s+/).filter(Boolean);
            const parsed: SketchPoint[] = [];
            for (const tok of tokens) {
              const parts = tok.split(',');
              if (parts.length < 2) continue;
              const lon = Number.parseFloat(parts[0]);
              const lat = Number.parseFloat(parts[1]);
              if (
                Number.isFinite(lat) &&
                Number.isFinite(lon) &&
                Math.abs(lat) <= 90 &&
                Math.abs(lon) <= 180
              ) {
                parsed.push({ x: lon, y: lat });
              }
            }
            if (parsed.length > bestRing.length) {
              bestRing = parsed;
            }
          }
          if (bestRing.length > 0) {
            return { points: stripClosingDuplicate(bestRing), detectedFormat: 'KML' };
          }
        }

        // GPX: <trkpt>, <rtept>, <wpt> with lat/lon attributes
        const gpxTags = ['trkpt', 'rtept', 'wpt'] as const;
        for (const tag of gpxTags) {
          const els = Array.from(doc.getElementsByTagNameNS('*', tag));
          if (els.length === 0) continue;
          const pts: SketchPoint[] = [];
          for (const el of els) {
            const lat = Number.parseFloat(el.getAttribute('lat') ?? '');
            const lon = Number.parseFloat(el.getAttribute('lon') ?? '');
            if (
              Number.isFinite(lat) &&
              Number.isFinite(lon) &&
              Math.abs(lat) <= 90 &&
              Math.abs(lon) <= 180
            ) {
              pts.push({ x: lon, y: lat });
            }
          }
          if (pts.length > 0) {
            return { points: stripClosingDuplicate(pts), detectedFormat: 'GPX' };
          }
        }
      }
    } catch {
      // Fall through to safe fallback below for slightly malformed XML exports
    }
  }

  // Fallback for non-strict XML KML snippets
  const coordBlocks = Array.from(
    txt.matchAll(/<(?:\w+:)?coordinates\b[^>]*>([\s\S]*?)<\/(?:\w+:)?coordinates>/gi)
  );
  if (coordBlocks.length > 0) {
    let bestRing: SketchPoint[] = [];
    for (const m of coordBlocks) {
      const tokens = m[1].trim().split(/\s+/).filter(Boolean);
      const parsed: SketchPoint[] = [];
      for (const tok of tokens) {
        const parts = tok.split(',');
        if (parts.length < 2) continue;
        const lon = Number.parseFloat(parts[0]);
        const lat = Number.parseFloat(parts[1]);
        if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
          parsed.push({ x: lon, y: lat });
        }
      }
      if (parsed.length > bestRing.length) bestRing = parsed;
    }
    if (bestRing.length > 0) {
      return { points: stripClosingDuplicate(bestRing), detectedFormat: 'KML' };
    }
  }

  // Fallback for non-strict GPX snippets (strictly restricted to trkpt/rtept/wpt tags)
  const gpxPts: SketchPoint[] = [];
  const tagRegex = /<(?:trkpt|rtept|wpt)\b([^>]*)>/gi;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = tagRegex.exec(txt)) !== null) {
    const attrs = tagMatch[1];
    const latM = /\blat=["']([^"']+)["']/i.exec(attrs);
    const lonM = /\blon=["']([^"']+)["']/i.exec(attrs);
    if (!latM || !lonM) continue;
    const lat = Number.parseFloat(latM[1]);
    const lon = Number.parseFloat(lonM[1]);
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      gpxPts.push({ x: lon, y: lat });
    }
  }
  if (gpxPts.length > 0) {
    return { points: stripClosingDuplicate(gpxPts), detectedFormat: 'GPX' };
  }

  return null;
}
