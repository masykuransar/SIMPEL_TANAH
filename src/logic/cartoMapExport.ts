import type { AppState, SketchPoint } from '../types';
import {
  computeSketchStats,
  formatAreaCompact,
  formatLengthCompact,
  getEdgeBoundaryText,
  getEdgeCardinalDirection,
} from './geometry';
import { detectTm3Zone, getTm3ZoneById, wgs84ToTm3 } from './indonesiaCrs';
import { buildGroundTextureCanvas, type GroundBasemapMode } from './scene3d';
import type { ParcelElevationSummary } from './elevation';
import type { GsbAnalysisResult } from './surveyTools';
import { triggerDownload } from './exporters';

export interface CartoMapExportParams {
  state: AppState;
  basemapMode?: Exclude<GroundBasemapMode, 'schematic'>;
  tm3ZoneId?: string;
  elevationSummary?: ParcelElevationSummary | null;
  gsbAnalysis?: GsbAnalysisResult | null;
  gsbFrontM?: number;
  gsbSideM?: number;
}

export interface CartoMapExportResult {
  canvas: HTMLCanvasElement;
  scaleDenom: number;
  tm3ZoneLabel: string;
  mapsUrl: string;
}

function chooseNiceScaleBarMeters(mapSpanM: number): number {
  const target = mapSpanM * 0.22;
  const nice = [2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  for (const n of nice) {
    if (n >= target) return n;
  }
  return 1000;
}

function roundPaperScaleDenom(rawDenom: number): number {
  const standards = [100, 150, 200, 250, 500, 750, 1000, 1500, 2000, 2500, 5000, 10000];
  for (const s of standards) {
    if (s >= rawDenom * 0.85) return s;
  }
  return Math.ceil(rawDenom / 1000) * 1000;
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 3 && ctx.measureText(`${t}…`).width > maxW) {
    t = t.slice(0, -1);
  }
  return `${t}…`;
}

function safeSixDigitHex(color: string | undefined, fallback = '#10b981'): string {
  const trimmed = String(color || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return fallback;
}

/**
 * Generates an A4 Landscape (2480×1754) print-ready Indonesian cartographic parcel map
 * complete with HD Google Satellite/Hybrid tiles, North Arrow, true Graphic Scale Bar,
 * TM-3° & WGS84 coordinate table, boundary list, optional slope/GSB summary, and QR Code.
 */
export async function generateCartographicMapCanvas(
  params: CartoMapExportParams
): Promise<CartoMapExportResult> {
  const { state, elevationSummary, gsbAnalysis } = params;
  const sketch = state.sketch;
  const stats = computeSketchStats(sketch);
  const isGeo = sketch.mode === 'geo';

  const hasGeoOrigin = isGeo && (Boolean(stats.centroid) || Boolean(sketch.pinpoint));
  const originLat =
    isGeo && stats.centroid
      ? stats.centroid.lat
      : isGeo && sketch.pinpoint
      ? sketch.pinpoint.lat
      : 0;
  const originLon =
    isGeo && stats.centroid
      ? stats.centroid.lon
      : isGeo && sketch.pinpoint
      ? sketch.pinpoint.lon
      : 0;

  const tm3Zone = hasGeoOrigin
    ? params.tm3ZoneId
      ? getTm3ZoneById(params.tm3ZoneId)
      : detectTm3Zone(originLon)
    : null;

  const mPerDegLat = 110574;
  const mPerDegLon = hasGeoOrigin
    ? 111320 * Math.cos((originLat * Math.PI) / 180) || 111320
    : 111320;

  // Convert points to meters centered at origin
  let cxM = 0;
  let cyM = 0;
  const ptsM: Array<{ x: number; y: number }> = [];
  if (hasGeoOrigin) {
    for (const p of sketch.points) {
      ptsM.push({
        x: (p.x - originLon) * mPerDegLon,
        y: (p.y - originLat) * mPerDegLat,
      });
    }
  } else {
    if (sketch.points.length > 0) {
      cxM = sketch.points.reduce((a, p) => a + p.x, 0) / sketch.points.length;
      cyM = sketch.points.reduce((a, p) => a + p.y, 0) / sketch.points.length;
    }
    for (const p of sketch.points) {
      ptsM.push({ x: p.x - cxM, y: p.y - cyM });
    }
  }

  let maxExtentM = 28;
  for (const p of ptsM) {
    maxExtentM = Math.max(maxExtentM, Math.abs(p.x), Math.abs(p.y));
  }
  const mapSpanM = Math.max(60, Math.min(1100, Math.ceil((maxExtentM * 2.9) / 10) * 10));

  // A4 Landscape high-res canvas (2480 × 1754)
  const W = 2480;
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');

  // Crisp paper background + double border frame
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  // Exact square map viewport frame on the left so stitched square basemap fits edge-to-edge
  const mapX = 82;
  const mapY = 85;
  const mapW = 1584;
  const mapH = 1584;

  // Background fill for map area
  ctx.fillStyle = hasGeoOrigin ? '#1e293b' : '#f8fafc';
  ctx.fillRect(mapX, mapY, mapW, mapH);

  // Draw HD basemap image clipped to map frame (geo mode)
  const bgScalePxPerM = mapW / mapSpanM;
  if (hasGeoOrigin) {
    const basemapChoice = params.basemapMode ?? 'google_hybrid';
    const tileCanvas = await buildGroundTextureCanvas(
      originLat,
      originLon,
      mapSpanM,
      basemapChoice,
      undefined,
      2048
    );
    if (tileCanvas) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(mapX, mapY, mapW, mapH);
      ctx.clip();
      ctx.drawImage(tileCanvas, mapX, mapY, mapW, mapH);
      ctx.restore();
    }
  } else {
    // Offline schematic grid
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapX, mapY, mapW, mapH);
    ctx.clip();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    const stepPx = chooseNiceScaleBarMeters(mapSpanM) * 0.5 * bgScalePxPerM;
    for (let x = mapX + mapW / 2; x <= mapX + mapW; x += stepPx) {
      ctx.beginPath(); ctx.moveTo(x, mapY); ctx.lineTo(x, mapY + mapH); ctx.stroke();
    }
    for (let x = mapX + mapW / 2 - stepPx; x >= mapX; x -= stepPx) {
      ctx.beginPath(); ctx.moveTo(x, mapY); ctx.lineTo(x, mapY + mapH); ctx.stroke();
    }
    for (let y = mapY + mapH / 2; y <= mapY + mapH; y += stepPx) {
      ctx.beginPath(); ctx.moveTo(mapX, y); ctx.lineTo(mapX + mapW, y); ctx.stroke();
    }
    for (let y = mapY + mapH / 2 - stepPx; y >= mapY; y -= stepPx) {
      ctx.beginPath(); ctx.moveTo(mapX, y); ctx.lineTo(mapX + mapW, y); ctx.stroke();
    }
    ctx.restore();
  }

  const toCanvasPt = (pt: SketchPoint): { cx: number; cy: number } => {
    const mx = hasGeoOrigin ? (pt.x - originLon) * mPerDegLon : pt.x - cxM;
    const my = hasGeoOrigin ? (pt.y - originLat) * mPerDegLat : pt.y - cyM;
    return {
      cx: mapX + mapW / 2 + mx * bgScalePxPerM,
      cy: mapY + mapH / 2 - my * bgScalePxPerM,
    };
  };

  // Draw Parcel, Sub-Parcels, GSB, Stakes & Edge Lengths inside clipped map frame
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapX, mapY, mapW, mapH);
  ctx.clip();

  // Divided Sub-Parcels
  for (const sp of sketch.subParcels || []) {
    if (sp.points.length < 3) continue;
    const cPts = sp.points.map(toCanvasPt);
    ctx.beginPath();
    cPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.cx, p.cy) : ctx.lineTo(p.cx, p.cy)));
    ctx.closePath();
    ctx.fillStyle = `${safeSixDigitHex(sp.color, '#10b981')}55`;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();

    const scx = cPts.reduce((a, p) => a + p.cx, 0) / cPts.length;
    const scy = cPts.reduce((a, p) => a + p.cy, 0) / cPts.length;
    ctx.font = 'bold 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const spText = `${sp.label} (${formatAreaCompact(sp.area)})`;
    const tw = ctx.measureText(spText).width + 20;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(scx - tw / 2, scy - 18, tw, 36);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(spText, scx, scy);
  }

  // Main Parcel Polygon
  if (sketch.points.length >= 2) {
    const cPts = sketch.points.map(toCanvasPt);
    ctx.beginPath();
    cPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.cx, p.cy) : ctx.lineTo(p.cx, p.cy)));
    if (cPts.length >= 3) {
      ctx.closePath();
      ctx.fillStyle =
        (sketch.subParcels?.length || 0) > 0
          ? 'rgba(16, 185, 129, 0.12)'
          : 'rgba(16, 185, 129, 0.28)';
      ctx.fill();
    }
    // White halo + Amber cadastral stroke
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Optional GSB Setback Polygon
    if (gsbAnalysis && gsbAnalysis.insetGeoPoints.length >= 3) {
      const gPts = gsbAnalysis.insetGeoPoints.map(toCanvasPt);
      ctx.save();
      ctx.beginPath();
      gPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.cx, p.cy) : ctx.lineTo(p.cx, p.cy)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
      ctx.fill();
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    // Edge Lengths
    ctx.font = 'bold 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const edgeCount = cPts.length >= 3 ? cPts.length : cPts.length - 1;
    for (let i = 0; i < edgeCount; i++) {
      const a = cPts[i];
      const b = cPts[(i + 1) % cPts.length];
      const mx = (a.cx + b.cx) / 2;
      const my = (a.cy + b.cy) / 2;
      const lenM = stats.sides[i] ?? 0;
      const label = formatLengthCompact(lenM);
      const tw = ctx.measureText(label).width + 18;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.fillRect(mx - tw / 2, my - 16, tw, 32);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx - tw / 2, my - 16, tw, 32);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, mx, my);
    }

    // Corner Patok Stakes P1..Pn
    cPts.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      const tag = `P${idx + 1}`;
      ctx.font = 'bold 22px Inter, system-ui, sans-serif';
      const tw = ctx.measureText(tag).width + 14;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(p.cx + 12, p.cy - 26, tw, 28);
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, p.cx + 19, p.cy - 12);
    });
  }

  // Pinpoint Marker
  if (sketch.pinpoint && hasGeoOrigin) {
    const pp = toCanvasPt({ x: sketch.pinpoint.lon, y: sketch.pinpoint.lat });
    ctx.beginPath();
    ctx.arc(pp.cx, pp.cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }

  // North Arrow Badge (Top-Right of Map Frame)
  const naX = mapX + mapW - 76;
  const naY = mapY + 84;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.beginPath();
  ctx.arc(naX, naY, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Red North triangle
  ctx.beginPath();
  ctx.moveTo(naX, naY - 30);
  ctx.lineTo(naX - 13, naY + 4);
  ctx.lineTo(naX, naY - 4);
  ctx.closePath();
  ctx.fillStyle = '#ef4444';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(naX, naY - 30);
  ctx.lineTo(naX + 13, naY + 4);
  ctx.lineTo(naX, naY - 4);
  ctx.closePath();
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.font = 'bold 22px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#fbbf24';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('U', naX, naY + 22);

  // Graphic Scale Bar (Bottom-Left of Map Frame)
  const barMeters = chooseNiceScaleBarMeters(mapSpanM);
  const barPx = barMeters * bgScalePxPerM;
  const sbX = mapX + 34;
  const sbY = mapY + mapH - 76;
  const boxW = Math.max(240, barPx + 74);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillRect(sbX - 14, sbY - 28, boxW, 74);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.strokeRect(sbX - 14, sbY - 28, boxW, 74);

  const halfBar = barPx / 2;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(sbX, sbY + 8, halfBar, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sbX + halfBar, sbY + 8, halfBar, 14);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.strokeRect(sbX, sbY + 8, barPx, 14);

  ctx.font = 'bold 18px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('0', sbX, sbY + 2);
  ctx.textAlign = 'center';
  ctx.fillText(`${barMeters / 2} m`, sbX + halfBar, sbY + 2);
  ctx.fillText(`${barMeters} m`, sbX + barPx, sbY + 2);

  // Compute approximate A4 printed scale (mapW=1584px out of 2480px on 297mm A4 -> ~190mm wide)
  const mapWidthMmOnA4 = (mapW / W) * 297;
  const rawScaleDenom = (mapSpanM * 1000) / mapWidthMmOnA4;
  const scaleDenom = roundPaperScaleDenom(rawScaleDenom);

  ctx.textAlign = 'left';
  ctx.font = 'bold 16px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText(`Skala Grafis ≈ 1 : ${scaleDenom.toLocaleString('id-ID')}`, sbX, sbY + 40);

  ctx.restore();

  // Map frame outer border
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(mapX, mapY, mapW, mapH);

  // =========================================================================
  // RIGHT-HAND CARTOGRAPHIC LEGEND & COORDINATE BLOCK
  // =========================================================================
  const panelX = mapX + mapW + 30;
  const panelY = mapY;
  const panelW = W - 82 - panelX;
  const panelH = mapH;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(panelX, panelY, panelW, panelH);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(panelX, panelY, panelW, panelH);

  let curY = panelY;

  // Title Header Band
  ctx.fillStyle = '#0f2942';
  ctx.fillRect(panelX, curY, panelW, 138);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('SAHABAT TANAH · LAMPIRAN SPASIAL', panelX + 26, curY + 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Inter, system-ui, sans-serif';
  ctx.fillText('PETA SITUASI BIDANG', panelX + 26, curY + 54);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 20px Inter, system-ui, sans-serif';
  const locLine =
    [state.form.kel, state.form.kec, state.form.kabKota, state.form.provinsi]
      .filter(Boolean)
      .join(', ') || 'Wilayah Indonesia';
  ctx.fillText(truncateText(ctx, locLine, panelW - 52), panelX + 26, curY + 100);
  curY += 156;

  // Metrics Box (Luas, Keliling, Skala, Proyeksi)
  const padX = panelX + 24;
  const innerW = panelW - 48;

  const drawKvRow = (label: string, value: string, y: number, highlight = false) => {
    ctx.fillStyle = '#475569';
    ctx.font = '600 19px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, padX, y);
    ctx.fillStyle = highlight ? '#0f2942' : '#0f172a';
    ctx.font = highlight ? 'bold 22px Inter, system-ui, sans-serif' : '600 19px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(truncateText(ctx, value, innerW * 0.62), panelX + panelW - 24, y);
  };

  drawKvRow('Luas Bidang', stats.area > 0 ? formatAreaCompact(stats.area) : '-', curY, true);
  curY += 34;
  drawKvRow('Keliling / Patok', `${formatLengthCompact(stats.perim)} · ${sketch.points.length} Titik`, curY);
  curY += 34;
  drawKvRow('Skala Cetak (A4)', `1 : ${scaleDenom.toLocaleString('id-ID')}`, curY);
  curY += 34;
  const tm3ZoneLabel = tm3Zone ? tm3Zone.label : 'Meter Lokal (Offline)';
  drawKvRow('Sistem Proyeksi', tm3Zone ? `TM-3° Zona ${tm3Zone.id} / WGS84` : 'Meter Lokal', curY);
  curY += 34;
  if (state.form.nama) {
    drawKvRow('Pemohon', state.form.nama, curY);
    curY += 34;
  }
  if (elevationSummary) {
    drawKvRow(
      'Elevasi / Lereng',
      `${elevationSummary.centroidElevationM.toFixed(0)} mdpl · ${elevationSummary.maxSlopePct.toFixed(1)}%`,
      curY
    );
    curY += 34;
  }
  if (gsbAnalysis && gsbAnalysis.buildableAreaM2 > 0) {
    drawKvRow(
      `Area Bangun (GSB ${params.gsbFrontM ?? 3}m)`,
      `${formatAreaCompact(gsbAnalysis.buildableAreaM2)} (KDB ${gsbAnalysis.kdbPercent.toFixed(0)}%)`,
      curY
    );
    curY += 34;
  }

  // Divider
  curY += 8;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, curY);
  ctx.lineTo(panelX + panelW - 24, curY);
  ctx.stroke();
  curY += 18;

  // Batas-Batas Bidang (fall back to mapped edgeBoundaries by cardinal code for all 4 directions)
  const mappedBoundaries: Record<string, string> = {};
  if (sketch.points.length >= 3) {
    for (let i = 0; i < sketch.points.length; i++) {
      const bTxt = getEdgeBoundaryText(sketch, i);
      if (!bTxt) continue;
      const code = getEdgeCardinalDirection(sketch, i).code;
      if (!mappedBoundaries[code]) mappedBoundaries[code] = bTxt;
    }
  }

  ctx.fillStyle = '#0f2942';
  ctx.font = 'bold 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BATAS-BATAS BIDANG', padX, curY);
  curY += 30;

  const boundaries: Array<[string, string]> = [
    ['Utara', state.form.batasU || mappedBoundaries.U || '-'],
    ['Timur', state.form.batasT || mappedBoundaries.T || '-'],
    ['Selatan', state.form.batasS || mappedBoundaries.S || '-'],
    ['Barat', state.form.batasB || mappedBoundaries.B || '-'],
  ];
  for (const [dir, txt] of boundaries) {
    drawKvRow(dir, txt, curY);
    curY += 28;
  }

  // Divider
  curY += 10;
  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(padX, curY);
  ctx.lineTo(panelX + panelW - 24, curY);
  ctx.stroke();
  curY += 18;

  // Coordinate Table (TM-3° + Side Length)
  ctx.fillStyle = '#0f2942';
  ctx.font = 'bold 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    tm3Zone ? `TABEL KOORDINAT PATOK (TM-3° ${tm3Zone.id})` : 'TABEL KOORDINAT PATOK (METER)',
    padX,
    curY
  );
  curY += 32;

  // Table header
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(padX, curY, innerW, 32);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 17px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Patok', padX + 8, curY + 7);
  ctx.fillText(tm3Zone ? 'X (Easting)' : 'X (m)', padX + 95, curY + 7);
  ctx.fillText(tm3Zone ? 'Y (Northing)' : 'Y (m)', padX + 275, curY + 7);
  ctx.textAlign = 'right';
  ctx.fillText('Sisi', padX + innerW - 8, curY + 7);
  curY += 36;

  const maxRows = 12;
  const shownPts = sketch.points.slice(0, maxRows);
  ctx.font = '500 17px ui-monospace, SFMono-Regular, monospace';
  shownPts.forEach((pt, idx) => {
    if (idx % 2 === 1) {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(padX, curY - 3, innerW, 28);
    }
    const xy =
      hasGeoOrigin && tm3Zone
        ? wgs84ToTm3(pt.y, pt.x, tm3Zone.id)
        : { x: pt.x, y: pt.y };
    const sideLen = stats.sides[idx] !== undefined ? `${stats.sides[idx].toFixed(1)}m` : '-';
    const dir = sketch.points.length >= 3 ? getEdgeCardinalDirection(sketch, idx).code : '';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'left';
    ctx.fillText(`P${idx + 1}`, padX + 8, curY + 2);
    ctx.fillText(xy.x.toFixed(2), padX + 95, curY + 2);
    ctx.fillText(xy.y.toFixed(2), padX + 275, curY + 2);
    ctx.textAlign = 'right';
    ctx.fillText(`${sideLen}${dir ? ` ${dir}` : ''}`, padX + innerW - 8, curY + 2);
    curY += 28;
  });

  if (sketch.points.length > maxRows) {
    ctx.fillStyle = '#64748b';
    ctx.font = 'italic 16px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`+ ${sketch.points.length - maxRows} patok lainnya (tersedia di ekspor DXF/KML)`, padX + 8, curY + 4);
  }

  // Bottom QR Code Block (only in Geo mode with real coordinates; offline mode shows honest local-grid notice)
  const mapsUrl = hasGeoOrigin
    ? `https://www.google.com/maps/search/?api=1&query=${originLat.toFixed(6)},${originLon.toFixed(6)}`
    : '';
  const qrBoxH = 228;
  const qrBoxY = panelY + panelH - qrBoxH - 22;
  const todayStr = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(padX, qrBoxY, innerW, qrBoxH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX, qrBoxY, innerW, qrBoxH);

  if (hasGeoOrigin) {
    const QRCode = (await import('qrcode')).default;
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, mapsUrl, {
      width: 190,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    });
    ctx.drawImage(qrCanvas, padX + 18, qrBoxY + 19, 190, 190);

    const qrTxtX = padX + 226;
    const qrTxtW = innerW - 242;
    ctx.fillStyle = '#0f2942';
    ctx.font = 'bold 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('QR NAVIGASI LOKASI', qrTxtX, qrBoxY + 28);
    ctx.fillStyle = '#334155';
    ctx.font = '500 17px Inter, system-ui, sans-serif';
    ctx.fillText('Pindai dengan kamera HP', qrTxtX, qrBoxY + 60);
    ctx.fillText('untuk membuka titik bidang', qrTxtX, qrBoxY + 84);
    ctx.fillText('di Google Maps.', qrTxtX, qrBoxY + 108);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      truncateText(ctx, `WGS84: ${originLat.toFixed(6)}, ${originLon.toFixed(6)}`, qrTxtW),
      qrTxtX,
      qrBoxY + 148
    );
    ctx.fillStyle = '#64748b';
    ctx.font = '500 15px Inter, system-ui, sans-serif';
    ctx.fillText(`Dicetak: ${todayStr} · Indikatif`, qrTxtX, qrBoxY + 184);
  } else {
    const txtX = padX + 26;
    const txtW = innerW - 52;
    ctx.fillStyle = '#0f2942';
    ctx.font = 'bold 21px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MODE KOORDINAT LOKAL (OFFLINE)', txtX, qrBoxY + 32);
    ctx.fillStyle = '#334155';
    ctx.font = '500 17px Inter, system-ui, sans-serif';
    ctx.fillText(
      truncateText(ctx, 'Bidang digambar menggunakan grid meter lokal tanpa koordinat GPS.', txtW),
      txtX,
      qrBoxY + 72
    );
    ctx.fillText(
      truncateText(ctx, 'Gunakan Mode Peta Satelit (GPS) untuk menyertakan QR Google Maps', txtW),
      txtX,
      qrBoxY + 100
    );
    ctx.fillText(
      truncateText(ctx, 'dan transformasi koordinat TM-3° / WGS84.', txtW),
      txtX,
      qrBoxY + 128
    );
    ctx.fillStyle = '#64748b';
    ctx.font = '500 15px Inter, system-ui, sans-serif';
    ctx.fillText(`Dicetak: ${todayStr} · Sketsa Indikatif Lokal`, txtX, qrBoxY + 178);
  }

  return { canvas, scaleDenom, tm3ZoneLabel, mapsUrl };
}

export async function downloadCartographicPdf(params: CartoMapExportParams): Promise<CartoMapExportResult> {
  const [{ jsPDF }, res] = await Promise.all([
    import('jspdf'),
    generateCartographicMapCanvas(params),
  ]);
  const imgData = res.canvas.toDataURL('image/jpeg', 0.94);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210);
  pdf.save(`peta-situasi-bidang-A4-${Date.now()}.pdf`);
  return res;
}

export async function downloadCartographicPng(params: CartoMapExportParams): Promise<CartoMapExportResult> {
  const res = await generateCartographicMapCanvas(params);
  const blob = await new Promise<Blob | null>((resolve) =>
    res.canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) throw new Error('Gagal mengonversi kanvas ke PNG');
  triggerDownload(blob, `peta-situasi-bidang-A4-${Date.now()}.png`);
  return res;
}
