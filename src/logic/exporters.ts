import type { AppState } from '../types';
import { getServiceById } from '../data/services';
import { buildFullPackageHTML, buildPackageSheetsHTML, type RenderDocOptions } from '../templates/documentRenderers';
import { computeSketchStats, generateExportSketchPng } from './geometry';
import { loadQrStampEnabled, ensureQrDataUrl } from './qrStamp';

async function getQrStampOpts(): Promise<{ qrDataUrl?: string; qrCorner?: 'br' }> {
  if (!loadQrStampEnabled()) return {};
  const dataUrl = await ensureQrDataUrl();
  if (!dataUrl) return {};
  return { qrDataUrl: dataUrl, qrCorner: 'br' };
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 250);
}

export function extractPlainTextPackage(state: AppState): string {
  const temp = document.createElement('div');
  temp.innerHTML = buildFullPackageHTML(state);
  return (temp.innerText || temp.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

function generatePureJsPdf14(text: string): Blob {
  const ascii = String(text || '')
    .replace(/m²/g, 'm2')
    .replace(/±/g, '+/-')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\x20-\x7E\n]/g, ' ');

  const wrapped: string[] = [];
  ascii.split('\n').forEach((raw) => {
    if (!raw.length) {
      wrapped.push('');
      return;
    }
    for (let i = 0; i < raw.length; i += 88) wrapped.push(raw.slice(i, i + 88));
  });

  const linesPerPage = 52;
  const pageChunks: string[][] = [];
  for (let i = 0; i < wrapped.length; i += linesPerPage) {
    pageChunks.push(wrapped.slice(i, i + linesPerPage));
  }
  if (!pageChunks.length) pageChunks.push(['']);

  const fontObjId = 3 + pageChunks.length * 2;
  const kids = pageChunks.map((_, idx) => `${3 + idx * 2} 0 R`).join(' ');
  const objs = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    `2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pageChunks.length} >>\nendobj\n`,
  ];

  pageChunks.forEach((chunk, idx) => {
    const pageObjId = 3 + idx * 2;
    const contentObjId = pageObjId + 1;
    let stream = 'BT\n/F1 10 Tf\n40 800 Td\n14 TL\n';
    chunk.forEach((line) => {
      const safe = line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
      stream += `(${safe}) Tj T*\n`;
    });
    stream += 'ET';
    objs.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${contentObjId} 0 R /Resources << /Font << /F1 ${fontObjId} 0 R >> >> >>\nendobj\n`
    );
    objs.push(`${contentObjId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
  });
  objs.push(`${fontObjId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objs.forEach((o) => {
    offsets.push(pdf.length);
    pdf += o;
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

const PDF_RENDER_STYLES = `
  .pdf-export-root, .pdf-export-root * {
    box-sizing: border-box !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .pdf-export-root {
    background: #ffffff !important;
    color: #000000 !important;
    font-family: 'Bookman Old Style', Georgia, 'Times New Roman', serif !important;
    font-size: 10.5pt !important;
    line-height: 1.45 !important;
  }
  .pdf-export-root .paper-sheet {
    width: 100% !important;
    min-height: auto !important;
    max-width: none !important;
    padding: 0 !important;
    margin: 0 !important;
    border: none !important;
    box-shadow: none !important;
    background: #ffffff !important;
    color: #000000 !important;
    font-family: 'Bookman Old Style', Georgia, 'Times New Roman', serif !important;
    font-size: 10.5pt !important;
    line-height: 1.45 !important;
    position: relative !important;
  }
  .pdf-export-root .qr-stamp-overlay {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
  .pdf-export-root .doc-title {
    text-align: center !important;
    font-weight: 700 !important;
    font-size: 11.5pt !important;
    text-transform: uppercase !important;
    text-decoration: underline !important;
    margin: 0 0 6pt 0 !important;
    color: #000000 !important;
  }
  .pdf-export-root .doc-subtitle {
    text-align: center !important;
    font-size: 9.5pt !important;
    margin: 0 0 10pt 0 !important;
    color: #111111 !important;
  }
  .pdf-export-root p {
    margin: 0 0 6pt 0 !important;
  }
  .pdf-export-root table {
    width: 100% !important;
    max-width: 100% !important;
    table-layout: fixed !important;
    border-collapse: collapse !important;
    margin-bottom: 4pt;
    background: transparent !important;
    font-size: 10.5pt;
  }
  .pdf-export-root td, .pdf-export-root th {
    vertical-align: top !important;
    padding: 2.5pt 4pt !important;
    font-size: inherit !important;
    overflow-wrap: break-word !important;
    word-break: normal !important;
    color: #000000 !important;
  }
  .pdf-export-root .doc-table-scroll {
    width: 100% !important;
    max-width: 100% !important;
    overflow: visible !important;
    margin: 4pt 0 8pt 0 !important;
  }
  .pdf-export-root .doc-table-scroll > table {
    margin: 0 !important;
  }
  .pdf-export-root .doc-border-table {
    min-width: 0 !important;
    width: 100% !important;
  }
  .pdf-export-root .doc-border-table,
  .pdf-export-root .doc-border-table th,
  .pdf-export-root .doc-border-table td {
    border: 1px solid #000000 !important;
    padding: 4pt 5pt !important;
    font-size: inherit !important;
  }
  .pdf-export-root .doc-border-table th {
    vertical-align: middle !important;
    line-height: 1.3 !important;
    word-break: normal !important;
    overflow-wrap: break-word !important;
  }
  .pdf-export-root .doc-ol {
    margin: 4pt 0 8pt 18pt !important;
    padding: 0 !important;
    list-style-type: decimal !important;
  }
  .pdf-export-root .doc-ol li {
    margin-bottom: 3pt !important;
    text-align: justify !important;
  }
  .pdf-export-root .meterai-box {
    display: inline-block !important;
    border: 1px dashed #333333 !important;
    padding: 5pt 10pt !important;
    font-size: 8.5pt !important;
    margin: 5pt 0 !important;
    color: #000000 !important;
    background: #ffffff !important;
  }
  .pdf-export-root .sketsa-box {
    border: 1px solid #000000 !important;
    padding: 8pt !important;
    margin-top: 8pt !important;
    background: #ffffff !important;
  }
  .pdf-export-root .print-sketch-img {
    display: block !important;
    width: 100% !important;
    max-width: 100% !important;
    height: auto !important;
    margin: 6pt auto !important;
    border: 1px solid #444444 !important;
  }
  .pdf-export-root .doc-footnote {
    font-size: 8.5pt !important;
    margin-top: 8pt !important;
    border-top: 1px solid #666666 !important;
    padding-top: 4pt !important;
    text-align: justify !important;
    color: #111111 !important;
  }
`;

async function waitForImagesIn(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  if (!imgs.length) return;
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            if (typeof img.decode === 'function') {
              img.decode().then(() => resolve()).catch(() => resolve());
            } else {
              resolve();
            }
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          window.setTimeout(done, 3500);
        })
    )
  );
}

/**
 * Inserts a non-collapsing vertical spacer before an element so CSS margin
 * collapsing can never pull the element back across a PDF page boundary.
 */
function pushElementToNextPage(el: HTMLElement, pushPx: number): void {
  if (pushPx <= 0) return;
  if (el.tagName === 'LI') {
    const existingPad = parseFloat(window.getComputedStyle(el).paddingTop) || 0;
    el.style.paddingTop = `${existingPad + pushPx}px`;
    return;
  }
  const spacer = document.createElement('div');
  spacer.style.display = 'block';
  spacer.style.width = '100%';
  spacer.style.height = `${pushPx}px`;
  spacer.style.margin = '0';
  spacer.style.padding = '0';
  spacer.style.border = '0';
  spacer.style.overflow = 'hidden';
  el.parentNode?.insertBefore(spacer, el);
}

/**
 * Prevents images, map sketch boxes, paragraphs, signature blocks, and tables
 * from being sliced mid-element across PDF page boundaries.
 */
function applySmartPageBreakSpacers(sheetEl: HTMLElement, pageHeightPx: number): void {
  const rootTop = () => sheetEl.getBoundingClientRect().top;
  const candidates = Array.from(
    sheetEl.querySelectorAll<HTMLElement>(
      '.sketsa-box, .print-sketch-img, img, .doc-footnote, p, .doc-ol > li, table'
    )
  );

  for (const el of candidates) {
    // Skip nested inner tables inside another table or inside .sketsa-box (unless .sketsa-box itself is taller than a page)
    if (el.tagName === 'TABLE') {
      const parentTable = el.parentElement?.closest('table');
      if (parentTable) continue;
      const parentSketch = el.parentElement?.closest('.sketsa-box') as HTMLElement | null;
      if (parentSketch && parentSketch.getBoundingClientRect().height <= pageHeightPx * 0.94) {
        continue;
      }
    }
    // Skip <img> if its parent .sketsa-box fits on one page and was already kept intact
    if (el.tagName === 'IMG') {
      const parentSketch = el.parentElement?.closest('.sketsa-box') as HTMLElement | null;
      if (parentSketch && parentSketch.getBoundingClientRect().height <= pageHeightPx * 0.94) {
        continue;
      }
    }

    const rect = el.getBoundingClientRect();
    const h = rect.height;
    // Allow pushing any atomic block (including large map boxes/images) up to 94% of a page
    if (h <= 0 || h > pageHeightPx * 0.94) continue;

    const relTop = rect.top - rootTop();
    const relBottom = relTop + h;
    const startPage = Math.floor((relTop + 2) / pageHeightPx);
    const endPage = Math.floor((relBottom - 2) / pageHeightPx);

    if (endPage > startPage) {
      const nextPageTop = (startPage + 1) * pageHeightPx;
      const pushPx = Math.ceil(nextPageTop - relTop + 6);
      pushElementToNextPage(el, pushPx);
    }
  }
}

/**
 * Splits a single document sheet HTML at any `.hard-page-break` marker into
 * separate sheet HTML fragments so elements like SKETSA BIDANG TANAH begin
 * cleanly at y = 0 of a fresh PDF page with zero risk of slicing.
 */
function splitSheetAtHardBreaks(sheetHtml: string): string[] {
  const parserDiv = document.createElement('div');
  parserDiv.innerHTML = sheetHtml;
  const sheetRoot = parserDiv.firstElementChild as HTMLElement | null;
  if (!sheetRoot) return [sheetHtml];

  const hardBreak = sheetRoot.querySelector('.hard-page-break');
  if (!hardBreak) return [sheetHtml];

  const parts: string[] = [];
  let currentNodes: Node[] = [];
  const classAttr = sheetRoot.className;
  const orientAttr = sheetRoot.getAttribute('data-orientation');

  const wrapNodes = (nodes: Node[]): string => {
    const wrapper = document.createElement('div');
    wrapper.className = classAttr;
    if (orientAttr) wrapper.setAttribute('data-orientation', orientAttr);
    nodes.forEach((n) => wrapper.appendChild(n.cloneNode(true)));
    return wrapper.outerHTML;
  };

  Array.from(sheetRoot.childNodes).forEach((node) => {
    if (node instanceof HTMLElement && node.classList.contains('hard-page-break')) {
      if (currentNodes.length) {
        parts.push(wrapNodes(currentNodes));
        currentNodes = [];
      }
    } else {
      currentNodes.push(node);
    }
  });

  if (currentNodes.length) {
    parts.push(wrapNodes(currentNodes));
  }

  return parts.length ? parts : [sheetHtml];
}

function isSheetHtmlLandscape(sheetHtml: string): boolean {
  return /class="[^"]*\bis-landscape\b|data-orientation="landscape"/i.test(sheetHtml);
}

export async function exportPdfPackage(state: AppState): Promise<string> {
  const srv = getServiceById(state.activeServiceId);
  const fname = `Berkas_${srv.id}_${(state.form.nama || 'Pemohon').replace(/\W+/g, '_')}.pdf`;

  const isF4 = state.paperSize === 'f4';
  const portraitWmm = isF4 ? 215 : 210;
  const portraitHmm = isF4 ? 330 : 297;

  // Render at 96dpi CSS pixel equivalent of the exact printable content area
  const PX_PER_MM = 96 / 25.4;

  let host: HTMLDivElement | null = null;
  let styleEl: HTMLStyleElement | null = null;

  try {
    const [{ default: html2canvas }, { jsPDF }, exportSketchPng] = await Promise.all([
      import('html2canvas-pro'),
      import('jspdf'),
      generateExportSketchPng(state.sketch),
    ]);
    const qrOpts = await getQrStampOpts();
    const rawSheets = buildPackageSheetsHTML(state, {
      exportSketchPng,
      pageBreakBeforeSketch: true,
    });
    const sheets = rawSheets.flatMap(splitSheetAtHardBreaks);

    styleEl = document.createElement('style');
    styleEl.textContent = PDF_RENDER_STYLES;
    document.head.appendChild(styleEl);

    host = document.createElement('div');
    host.className = 'pdf-export-root';
    host.style.position = 'fixed';
    host.style.left = '-14000px';
    host.style.top = '0';
    host.style.background = '#ffffff';
    host.style.padding = '0';
    host.style.margin = '0';
    host.style.zIndex = '-1';
    document.body.appendChild(host);

    const firstIsLandscape = sheets.length > 0 && isSheetHtmlLandscape(sheets[0]);
    const doc = new jsPDF({
      orientation: firstIsLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: isF4 ? [215, 330] : 'a4',
      compress: true,
    });

    let isFirstPdfPage = true;

    for (let sheetIdx = 0; sheetIdx < sheets.length; sheetIdx += 1) {
      const sheetHtml = sheets[sheetIdx];
      const isSheetLandscape = isSheetHtmlLandscape(sheetHtml);
      const sheetWmm = isSheetLandscape ? portraitHmm : portraitWmm;
      const sheetHmm = isSheetLandscape ? portraitWmm : portraitHmm;
      const marginXmm = isSheetLandscape ? 12 : 15;
      const marginYmm = isSheetLandscape ? 12 : 14;
      const contentWmm = sheetWmm - marginXmm * 2;
      const contentHmm = sheetHmm - marginYmm * 2;
      const contentWpx = Math.round(contentWmm * PX_PER_MM);
      const contentHpx = Math.round(contentHmm * PX_PER_MM);

      host.style.width = `${contentWpx}px`;
      host.innerHTML = sheetHtml;
      const sheetEl = (host.firstElementChild as HTMLElement) || host;
      await waitForImagesIn(host);
      applySmartPageBreakSpacers(sheetEl, contentHpx);

      const scale = 2;
      const canvas = await html2canvas(sheetEl, {
        scale,
        width: contentWpx,
        windowWidth: contentWpx,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      });

      const pageSlicePx = Math.round(contentHpx * scale);
      let yOffsetPx = 0;

      while (yOffsetPx < canvas.height) {
        const remainingPx = canvas.height - yOffsetPx;
        // Skip tiny trailing empty slivers (< 6mm)
        if (yOffsetPx > 0 && remainingPx < Math.round(6 * PX_PER_MM * scale)) {
          break;
        }
        const sliceH = Math.min(pageSlicePx, remainingPx);

        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = sliceH;
        const sctx = sliceCanvas.getContext('2d');
        if (sctx) {
          sctx.fillStyle = '#ffffff';
          sctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          sctx.drawImage(
            canvas,
            0,
            yOffsetPx,
            canvas.width,
            sliceH,
            0,
            0,
            canvas.width,
            sliceH
          );
        }

        const imgData = sliceCanvas.toDataURL('image/jpeg', 0.94);
        const sliceHmm = (sliceH / canvas.width) * contentWmm;

        if (!isFirstPdfPage) {
          doc.addPage(isF4 ? [215, 330] : 'a4', isSheetLandscape ? 'landscape' : 'portrait');
        }
        isFirstPdfPage = false;

        doc.addImage(imgData, 'JPEG', marginXmm, marginYmm, contentWmm, sliceHmm, undefined, 'FAST');

        const isLastSliceOfSheet =
          yOffsetPx + pageSlicePx >= canvas.height ||
          canvas.height - (yOffsetPx + pageSlicePx) < Math.round(6 * PX_PER_MM * scale);
        if (sheetIdx === 0 && isLastSliceOfSheet && qrOpts.qrDataUrl) {
          const qrSizeMm = 18;
          const boxPadMm = 1.5;
          const boxW = qrSizeMm + boxPadMm * 2;
          const boxH = qrSizeMm + boxPadMm * 2 + 4;
          const bx = sheetWmm - marginXmm - boxW;
          const by = sheetHmm - marginYmm - boxH;
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(148, 163, 184);
          doc.setLineWidth(0.3);
          doc.roundedRect(bx, by, boxW, boxH, 1, 1, 'FD');
          doc.addImage(qrOpts.qrDataUrl, 'PNG', bx + boxPadMm, by + boxPadMm, qrSizeMm, qrSizeMm);
          doc.setFont('courier', 'bold');
          doc.setFontSize(6.5);
          doc.setTextColor(0, 0, 0);
          doc.text('QR Validasi', bx + boxW / 2, by + qrSizeMm + boxPadMm + 2.8, { align: 'center' });
        }

        yOffsetPx += pageSlicePx;
      }
    }

    doc.save(fname);
    return `PDF resmi (${state.paperSize.toUpperCase()}) dengan tata letak & peta berhasil diunduh.`;
  } catch {
    const text = extractPlainTextPackage(state);
    const blob = generatePureJsPdf14(text);
    triggerDownload(blob, fname);
    return 'PDF (Mode Cadangan) berhasil diunduh.';
  } finally {
    if (host && host.parentNode) host.parentNode.removeChild(host);
    if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
  }
}

const PRINT_STYLES = `
  @page { size: __PORTRAIT_SIZE__; margin: 15mm; }
  @page landscapePage { size: __LANDSCAPE_SIZE__; margin: 12mm; }
  body { font-family: 'Bookman Old Style', Georgia, serif; font-size: 11pt; line-height: 1.45; color: #000; margin: 0; background: #fff; }
  .paper-sheet { position: relative; width: 100%; padding: 0; margin: 0; }
  .paper-sheet.is-landscape { page: landscapePage; }
  .qr-stamp-overlay { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; break-inside: avoid !important; page-break-inside: avoid !important; }
  .doc-title { text-align: center; font-weight: 700; font-size: 11.5pt; text-transform: uppercase; text-decoration: underline; margin-bottom: 6pt; }
  .doc-subtitle { text-align: center; font-size: 10pt; margin-bottom: 10pt; }
  table { width: 100%; max-width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 10.5pt; }
  td, th { vertical-align: top; padding: 2pt 4pt; font-size: inherit; overflow-wrap: break-word; word-break: normal; }
  .doc-table-scroll { width: 100%; overflow: visible; margin: 4pt 0 8pt 0; }
  .doc-table-scroll > table { margin: 0; }
  .doc-border-table { min-width: 0; width: 100%; }
  .doc-border-table, .doc-border-table th, .doc-border-table td { border: 1px solid #000; padding: 4pt; font-size: inherit; }
  .doc-border-table th { vertical-align: middle; line-height: 1.3; word-break: normal; overflow-wrap: break-word; }
  .doc-ol { margin: 4pt 0 8pt 18pt; padding: 0; }
  .doc-ol li { margin-bottom: 3pt; text-align: justify; }
  .meterai-box { display: inline-block; border: 1px dashed #333; padding: 5pt 10pt; font-size: 8.5pt; margin: 5pt 0; }
  .hard-page-break { display: block; height: 0; margin: 0; padding: 0; border: 0; page-break-before: always !important; break-before: page !important; }
  .sketsa-box { border: 1px solid #000; padding: 8pt; margin-top: 8pt; break-inside: avoid !important; page-break-inside: avoid !important; }
  .sketsa-keep-table, .sketsa-keep-table tr, .sketsa-keep-table td { break-inside: avoid !important; page-break-inside: avoid !important; }
  .print-sketch-img, .print-sketch-svg, .print-sketch-composite, img, svg { break-inside: avoid !important; page-break-inside: avoid !important; }
  .print-sketch-img, .print-sketch-svg, .print-sketch-composite { display: block; width: 100%; max-width: 165mm; height: auto; margin: 4pt auto; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .doc-footnote { font-size: 8.5pt; margin-top: 8pt; border-top: 0.75pt solid #666; padding-top: 4pt; text-align: justify; break-inside: avoid !important; page-break-inside: avoid !important; }
`;

function buildWordStyles(portraitSizeCss: string, landscapeSizeCss: string): string {
  return `
    @page WordSectionPortrait {
      size: ${portraitSizeCss};
      margin: 15mm 15mm 15mm 18mm;
      mso-header-margin: 10mm;
      mso-footer-margin: 10mm;
      mso-paper-source: 0;
      mso-page-orientation: portrait;
    }
    div.WordSectionPortrait {
      page: WordSectionPortrait;
    }
    @page WordSectionLandscape {
      size: ${landscapeSizeCss};
      margin: 12mm 14mm 12mm 14mm;
      mso-header-margin: 10mm;
      mso-footer-margin: 10mm;
      mso-paper-source: 0;
      mso-page-orientation: landscape;
    }
    div.WordSectionLandscape {
      page: WordSectionLandscape;
    }
    body {
      font-family: 'Bookman Old Style', Georgia, 'Times New Roman', serif;
      font-size: 10.5pt;
      line-height: 1.42;
      color: #000000;
      margin: 0;
      background: #ffffff;
    }
    .paper-sheet {
      width: 100%;
      padding: 0;
      margin: 0;
    }
    p {
      margin: 0 0 6pt 0;
    }
    .doc-title {
      text-align: center;
      font-weight: 700;
      font-size: 11.5pt;
      text-transform: uppercase;
      text-decoration: underline;
      margin: 0 0 6pt 0;
    }
    .doc-subtitle {
      text-align: center;
      font-size: 9.5pt;
      margin: 0 0 10pt 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
      table-layout: fixed;
      font-size: 10.5pt;
    }
    td, th {
      vertical-align: top;
      padding: 2pt 4pt;
      font-family: 'Bookman Old Style', Georgia, 'Times New Roman', serif;
      font-size: inherit;
      word-wrap: break-word;
    }
    .doc-table-scroll {
      width: 100%;
      overflow: visible;
      margin: 4pt 0 8pt 0;
    }
    .doc-border-table {
      border: 0.75pt solid #000000;
      min-width: 0;
      width: 100%;
    }
    .doc-border-table th,
    .doc-border-table td {
      border: 0.75pt solid #000000;
      padding: 4pt 5pt;
      font-size: inherit;
    }
    .doc-border-table th {
      vertical-align: middle;
    }
    .doc-ol {
      margin: 4pt 0 8pt 18pt;
      padding: 0;
    }
    .doc-ol li {
      margin-bottom: 3pt;
      text-align: justify;
    }
    .meterai-box {
      border: 0.75pt dashed #333333;
      padding: 5pt 8pt;
      font-size: 8.5pt;
      width: 92pt;
      margin: 6pt auto;
      text-align: center;
    }
    .sketsa-box {
      border: 0.75pt solid #000000;
      padding: 8pt;
      margin-top: 8pt;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sketsa-keep-table,
    .sketsa-keep-table tr,
    .sketsa-keep-table td {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .print-sketch-img {
      display: block;
      width: 155mm;
      height: auto;
      margin: 6pt auto;
      border: 0.75pt solid #444444;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .doc-footnote {
      font-size: 8.5pt;
      margin-top: 8pt;
      border-top: 0.75pt solid #666666;
      padding-top: 4pt;
      text-align: justify;
      page-break-inside: avoid;
      break-inside: avoid;
    }
  `;
}

export async function exportWordPackage(state: AppState): Promise<string> {
  const srv = getServiceById(state.activeServiceId);
  const portraitSizeCss = state.paperSize === 'f4' ? '215mm 330mm' : '210mm 297mm';
  const landscapeSizeCss = state.paperSize === 'f4' ? '330mm 215mm' : '297mm 210mm';
  const exportSketchPng = await generateExportSketchPng(state.sketch);
  const qrOpts = await getQrStampOpts();
  const sheets = buildPackageSheetsHTML(state, {
    exportSketchPng,
    pageBreakBeforeSketch: true,
    wordMode: true,
    ...qrOpts,
  });

  // Group consecutive sheets by orientation so Microsoft Word switches cleanly between Portrait and Landscape sections
  const wordPageBreak =
    '<br clear="all" style="page-break-before:always; mso-break-type:page-break;" />';
  const wordSectionBreak =
    '<br clear="all" style="page-break-before:always; mso-break-type:section-break;" />';

  const sectionGroups: Array<{ landscape: boolean; sheets: string[] }> = [];
  for (const sheet of sheets) {
    const landscape = isSheetHtmlLandscape(sheet);
    const last = sectionGroups[sectionGroups.length - 1];
    if (last && last.landscape === landscape) {
      last.sheets.push(sheet);
    } else {
      sectionGroups.push({ landscape, sheets: [sheet] });
    }
  }

  const bodySections = sectionGroups
    .map((group) => {
      const cls = group.landscape ? 'WordSectionLandscape' : 'WordSectionPortrait';
      return `<div class="${cls}">${group.sheets.join(wordPageBreak)}</div>`;
    })
    .join(wordSectionBreak);

  const html = `<!DOCTYPE html>
<html xmlns:v="urn:schemas-microsoft-com:vml"
      xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40"
      lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="ProgId" content="Word.Document" />
  <meta name="Generator" content="Sahabat Tanah Indonesia" />
  <title>${srv.name}</title>
  <!--[if gte mso 9]><xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml><![endif]-->
  <style>${buildWordStyles(portraitSizeCss, landscapeSizeCss)}</style>
</head>
<body>
  ${bodySections}
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const fname = `Berkas_${srv.id}_${(state.form.nama || 'Pemohon').replace(/\W+/g, '_')}.doc`;
  triggerDownload(blob, fname);
  return `Paket Word (.doc ${state.paperSize.toUpperCase()}) rapi dengan peta utuh berhasil diunduh.`;
}

/**
 * Iframe-safe direct print using a hidden iframe so it works inside AI Studio
 * preview iframes without calling blocked window.open().
 */
export async function printPackage(state: AppState, opts?: RenderDocOptions): Promise<boolean> {
  const portraitSizeCss = state.paperSize === 'f4' ? '215mm 330mm' : '210mm 297mm';
  const landscapeSizeCss = state.paperSize === 'f4' ? '330mm 215mm' : '297mm 210mm';
  const resolvedPrintCss = PRINT_STYLES.replace('__PORTRAIT_SIZE__', portraitSizeCss).replace(
    '__LANDSCAPE_SIZE__',
    landscapeSizeCss
  );
  const qrOpts = opts ?? (await getQrStampOpts());
  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"/><title>Cetak Berkas - Sahabat Tanah</title><style>${resolvedPrintCss}</style></head><body>${buildFullPackageHTML(state, {
    pageBreakBeforeSketch: true,
    ...qrOpts,
  })}</body></html>`;

  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      window.print();
      return true;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1200);
      }
    };

    const imgs = Array.from(doc.querySelectorAll('img'));
    if (imgs.length === 0) {
      setTimeout(triggerPrint, 250);
    } else {
      let printed = false;
      const runOnce = () => {
        if (printed) return;
        printed = true;
        setTimeout(triggerPrint, 180);
      };
      const waitAll = Promise.all(
        imgs.map(
          (img) =>
            new Promise<void>((res) => {
              if (img.complete) return res();
              img.addEventListener('load', () => res(), { once: true });
              img.addEventListener('error', () => res(), { once: true });
            })
        )
      );
      waitAll.then(runOnce);
      setTimeout(runOnce, 2500);
    }
    return true;
  } catch {
    window.print();
    return true;
  }
}

export async function copyTextReliable(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.focus({ preventScroll: true });
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function buildWhatsAppSummary(state: AppState): { text: string; url: string } {
  const svc = getServiceById(state.activeServiceId);
  const f = state.form;
  const core = [f.nama, f.nik, f.alamat, f.kec, f.kel, f.luas];
  const filled = core.filter((v) => String(v || '').trim().length > 0).length;
  const wilayahParts = [f.kel, f.kec, f.kabKota, f.provinsi].filter((v) => String(v || '').trim().length > 0);
  const lines = [
    '*RINGKASAN BERKAS - SAHABAT TANAH*',
    `Layanan: ${svc.name} (${svc.id})`,
    svc.sla ? `Estimasi SLA: ${svc.sla}` : '',
    `Pemohon: ${f.nama || '-'}`,
    `Wilayah: ${wilayahParts.join(', ') || '-'}`,
    `Luas (Formulir): ${f.luas || '-'}`,
    `Kelengkapan Data Inti: ${filled}/6`,
  ];

  if (state.sketch.points.length >= 3) {
    const stats = computeSketchStats(state.sketch);
    lines.push(`Luas (Sketsa Peta): ~${stats.area.toFixed(1)} m² (${state.sketch.points.length} titik)`);
    if (state.sketch.mode === 'geo' && stats.centroid) {
      const lat = stats.centroid.lat.toFixed(6);
      const lon = stats.centroid.lon.toFixed(6);
      lines.push(`Titik Tengah: ${lat}, ${lon}`);
      lines.push(`Google Maps: https://maps.google.com/?q=${lat},${lon}`);
      lines.push('Bhumi ATR/BPN: https://bhumi.atrbpn.go.id/peta');
    }
  }

  const text = lines.filter(Boolean).join('\n');
  return {
    text,
    url: `https://wa.me/?text=${encodeURIComponent(text)}`,
  };
}

export function exportJsonBackup(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `SahabatTanah_${state.activeServiceId}.json`);
}
