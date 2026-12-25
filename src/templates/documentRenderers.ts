import type { AppState } from '../types';
import { COMPANION_CATALOG } from '../data/companionCatalog';
import { getServiceById, PNBP_PERMEN25_RULES } from '../data/services';
import { getActiveScheme, resolveCompanionDocs, resolveServiceConfig } from '../logic/serviceResolver';
import { localizeInstitutionalText, resolveLocationLabels } from '../logic/locationHelper';
import { buildPrintableSketchSvg, computeSketchStats, escapeHtml } from '../logic/geometry';

const esc = escapeHtml;

function valOrDots(v: string | undefined | null, dots = '........................................'): string {
  const t = String(v || '').trim();
  return t ? esc(t) : dots;
}

export function formatIndoDate(iso: string): string {
  if (!iso) return '........................ 2026';
  const bulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const m = parseInt(parts[1], 10) - 1;
  return `${parseInt(parts[2], 10)} ${bulan[m] || parts[1]} ${parts[0]}`;
}

function parseWitness(str: string): { nama: string; umur: string; pekerjaan: string } {
  const p = String(str || '')
    .split('/')
    .map((s) => s.trim());
  return {
    nama: p[0] || '..................................',
    umur: p[1] || '.......... Tahun',
    pekerjaan: p[2] || '..........................',
  };
}

interface TemplateData {
  [key: string]: any;
}

function buildTemplateData(state: AppState): TemplateData {
  const f = state.form;
  const srv = getServiceById(state.activeServiceId);
  const s68Scheme = state.activeServiceId === 's68' ? getActiveScheme('s68', state.schemeSelection) : null;
  const pnbpInfo = s68Scheme ? PNBP_PERMEN25_RULES[s68Scheme.id] : null;
  const modeAkta =
    state.activeServiceId === 's20'
      ? 'hgu_pemberian'
      : ['s31', 's32'].includes(state.activeServiceId)
      ? 'hgu_perpanjangan'
      : ['s17', 's24'].includes(state.activeServiceId)
      ? 'hgb_hp_pemberian'
      : 'hgb_hp_perpanjangan';
  const activeSchemeObj = getActiveScheme(state.activeServiceId, state.schemeSelection);
  const isTukarGantiWakaf =
    state.activeServiceId === 's13b' && Boolean(activeSchemeObj && activeSchemeObj.id === 'wakaf_tukar_ganti');

  const s = (v: string | undefined) => (v ? esc(String(v).trim()) : '');
  const loc = resolveLocationLabels(f);
  return {
    provinsi: esc(loc.provinsiLabel),
    kabKota: esc(loc.kabKotaLabel),
    kedudukanHpl: s(f.kabKota) || 'Kab./Kota ........................',
    nama: s(f.nama),
    nik: s(f.nik),
    umur: s(f.umur),
    agama: s(f.agama),
    pekerjaan: s(f.pekerjaan),
    telepon: s(f.hp),
    alamat: s(f.alamat),
    kecamatan: s(f.kec),
    kelurahan: s(f.kel),
    lokasiTanah: s(f.letak),
    noHak: s(f.noHak),
    jenisHak: s(f.jenisHak),
    luas: s(f.luas).replace(/\s*m²/gi, '').replace(/\s*m2/gi, ''),
    nib: s(f.nib),
    tanggal: esc(formatIndoDate(f.tanggal)),
    jenisPermohonan: esc(srv.name),
    namaBadanHukum: s(f.namaBH),
    namaBH: s(f.namaBH),
    jabatan: s(f.jabatan),
    npwp: s(f.npwp),
    noAhu: s(f.npwp),
    nipKarpeg: s(f.npwp),
    pihak1Nama: s(f.pihakLain),
    pihakLain: s(f.pihakLain),
    namaPemohonHm: s(f.nama),
    pemegangHpl: s(f.pihakLain),
    namaWakif: s(f.pihakLain),
    namaPemilik: s(f.pihakLain),
    namaPpat: s(f.namaBH) || s(f.nama),
    noPerkara: s(f.noDokPendukung),
    noSkNazhir: s(f.noDokPendukung),
    noAiw: s(f.noDokPendukung),
    noSkBwi: s(f.noDokPendukung),
    noApht: s(f.noDokPendukung),
    noPengumuman: s(f.noDokPendukung),
    noSurat: s(f.noDokPendukung),
    noDokPendukung: s(f.noDokPendukung),
    rencanaKegiatan: s(f.penggunaan),
    penggunaan: s(f.penggunaan),
    atasNama: s(f.namaBH) || s(f.nama),
    modeAkta,
    isTukarGantiWakaf,
    activeServiceId: state.activeServiceId,
    dynState: state.dynState,
    raw: f,
    saksi1: parseWitness(f.saksi1),
    saksi2: parseWitness(f.saksi2),
    activeSchemeId: activeSchemeObj ? activeSchemeObj.id : '',
    activeSchemeLabel: activeSchemeObj ? esc(activeSchemeObj.label) : '',
    batasU: s(f.batasU),
    batasT: s(f.batasT),
    batasS: s(f.batasS),
    batasB: s(f.batasB),
    dasarPerolehan: s(f.dasarPerolehan),
    tahunKuasai: s(f.tahunKuasai),
    perolehDari: s(f.perolehDari),
    kategoriPihakTertentu: pnbpInfo ? esc(pnbpInfo.label) : '',
    dokPendukungPnbp: pnbpInfo ? esc(pnbpInfo.syarat) : '',
    takSnapshot: state.takSnapshot,
    email: s(f.email),
    noKkprl: s(f.noKkprl),
    tanggalLahir: f.tanggalLahir ? esc(formatIndoDate(f.tanggalLahir)) : '',
    statusPerkawinan: s(f.statusPerkawinan),
    koordinat: (() => {
      if (state.sketch.pinpoint) {
        return `${state.sketch.pinpoint.lat.toFixed(6)}, ${state.sketch.pinpoint.lon.toFixed(6)}`;
      }
      const pts = state.sketch.points || [];
      if (state.sketch.mode === 'geo' && pts.length > 0) {
        const stats = computeSketchStats(state.sketch);
        if (stats.centroid) {
          return `${stats.centroid.lat.toFixed(6)}, ${stats.centroid.lon.toFixed(6)}`;
        }
      }
      return '';
    })(),
  };
}

function cleanKuasaNama(rawName?: string, fallbackPihakLain?: string): string {
  const chosen = (rawName && rawName.trim()) || (fallbackPihakLain && fallbackPihakLain.trim()) || '';
  return chosen.replace(/\s*\(Penerima Kuasa\)\s*/gi, '').trim();
}

function formatKuasaInlineSummary(f: AppState['form'] | undefined, includeDetails: boolean): string {
  if (!f) return '-';
  const nama = cleanKuasaNama(f.kuasaNama, f.pihakLain);
  const noSk = (f.noSuratKuasa || '').trim();
  const tglSk = formatIndoDate(f.tglSuratKuasa || f.tanggal);
  if (!nama && !noSk) return '-';
  const parts: string[] = [];
  if (nama) parts.push(`<strong>${esc(nama)}</strong>`);
  if (includeDetails) {
    if (f.kuasaTtl?.trim()) parts.push(`TTL: ${esc(f.kuasaTtl.trim())}`);
    if (f.kuasaNik?.trim()) parts.push(`NIK: ${esc(f.kuasaNik.trim())}`);
    if (f.kuasaAlamat?.trim()) parts.push(`Alamat: ${esc(f.kuasaAlamat.trim())}`);
    if (f.kuasaHp?.trim()) parts.push(`Telp: ${esc(f.kuasaHp.trim())}`);
  }
  const refParts: string[] = [];
  if (noSk) refParts.push(`No. ${esc(noSk)}`);
  if (tglSk) refParts.push(`tgl. ${esc(tglSk)}`);
  const skRef = refParts.length > 0 ? `Berdasarkan Surat Kuasa Khusus ${refParts.join(' ')}` : 'Surat Kuasa Khusus terlampir';
  return `${parts.join(' · ')} (${skRef})`;
}

function getPermohonanCoordRowHTML(state: AppState): string {
  const pts = state.sketch.points || [];
  if (state.sketch.mode !== 'geo' || !pts.length) return '';
  const stats = computeSketchStats(state.sketch);
  if (!stats.centroid) return '';
  return `<tr><td>Koordinat Titik Tengah</td><td>:</td><td style="font-family:monospace; font-size:9.5pt;">${stats.centroid.lat.toFixed(
    6
  )}, ${stats.centroid.lon.toFixed(6)} (${pts.length} titik sudut)</td></tr>`;
}

// --- 35 SPECIALIZED LEGAL TEMPLATES ---

function renderPernyataanPertanian99(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN CALON PENERIMA HAK ATAS TANAH PERTANIAN
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Pasal 99 ayat (1) Permen ATR/BPN Nomor 16 Tahun 2021)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:32%;">Nama</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>NIK / No. KTP</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Umur / Pekerjaan</td><td>:</td><td>${d.umur || '......'} Tahun / ${d.pekerjaan || '............................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku calon penerima peralihan Hak Atas Tanah pertanian atas bidang tanah
        <strong>${d.jenisHak || 'Hak Milik'} Nomor ${d.noHak || '..........'}</strong>,
        luas <strong>${d.luas || '..........'} m&sup2;</strong>, terletak di Kelurahan
        <strong>${d.kelurahan || '....................'}</strong>, Kecamatan
        <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, Provinsi Sulawesi Utara,
        dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-top:8px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Dengan pemindahan hak tersebut, saya <strong>tidak menjadi Pemegang Hak Atas Tanah yang melebihi ketentuan batas maksimum penguasaan tanah</strong> sesuai dengan ketentuan peraturan perundang-undangan;</li>
        <li style="margin-bottom:6px;">Dengan pemindahan hak tersebut, saya <strong>tidak menjadi Pemegang Hak Atas Tanah <em>absentee</em> (guntai)</strong> sesuai dengan ketentuan peraturan perundang-undangan;</li>
        <li style="margin-bottom:6px;">Saya menyadari bahwa apabila pernyataan sebagaimana dimaksud pada angka 1 dan angka 2 tersebut tidak benar, maka tanah kelebihan atau tanah <em>absentee</em> tersebut <strong>menjadi objek landreform</strong>;</li>
        <li style="margin-bottom:6px;">Saya bersedia <strong>menanggung semua akibat hukumnya</strong> apabila pernyataan sebagaimana dimaksud pada angka 1 dan angka 2 tersebut tidak benar.</li>
      </ol>
      <p style="text-align:justify;">
        Demikian Surat Pernyataan ini saya buat dengan sebenarnya, penuh kesadaran, dan telah dijelaskan maksud serta isinya oleh Pejabat Pembuat Akta Tanah (PPAT) sebelum pembuatan akta pemindahan hak.
      </p>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanPerkara126(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN PARA PIHAK ATAS OBJEK DALAM PERKARA PENGADILAN
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Pasal 126 ayat (2) dan ayat (3) Permen ATR/BPN Nomor 16 Tahun 2021)
      </div>
      <p>Kami yang bertanda tangan di bawah ini:</p>
      <p style="margin-bottom:4px;"><strong>I. Pihak yang Mengalihkan / Debitur:</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama</td><td style="width:3%;">:</td><td>${d.pihak1Nama || '............................................................'}</td></tr>
        <tr><td>NIK / Identitas</td><td>:</td><td>${d.pihak1Nik || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.pihak1Alamat || '............................................................'}</td></tr>
      </table>
      <p style="margin-bottom:4px;"><strong>II. Pihak Penerima Peralihan Hak / Kreditur:</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:32%;">Nama</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>NIK / Identitas</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan pendaftaran peralihan hak / pembebanan Hak Tanggungan atas bidang tanah
        <strong>${d.jenisHak || 'HM/HGB/HP/HMSRS'} Nomor ${d.noHak || '..........'}</strong>,
        Kelurahan <strong>${d.kelurahan || '....................'}</strong>, Kecamatan
        <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, yang pada Buku Tanah terdapat catatan perkara pengadilan dan telah melampaui jangka waktu 30 (tiga puluh) hari kalender tanpa perintah <em>status quo</em> atau sita, dengan ini Para Pihak menyatakan:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-top:8px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Identitas Para Pihak yang mengalihkan dan menerima peralihan hak (atau pihak debitur dan kreditur) sebagaimana tercantum di atas adalah benar dan sah secara hukum;</li>
        <li style="margin-bottom:6px;">Para Pihak <strong>mengetahui sepenuhnya bahwa objek tanah yang akan dialihkan atau dibebani Hak Tanggungan masih dalam perkara</strong> di pengadilan (Nomor Perkara: ${d.noPerkara || '........................................'}) dan pendaftaran ini tidak menghapus catatan perkara tersebut;</li>
        <li style="margin-bottom:6px;">Para Pihak <strong>akan tunduk kepada putusan pengadilan yang telah memperoleh kekuatan hukum tetap (<em>inkracht van gewijsde</em>)</strong> dengan segala keuntungan, kerugian, dan/atau beban yang didapat atas putusan pengadilan dimaksud, serta membebaskan Kantor Pertanahan Kota Bitung dari segala tuntutan hukum di kemudian hari.</li>
      </ol>
      <p>Demikian Surat Pernyataan ini dibuat bersama dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya.</p>
      <table style="width:100%;margin-top:24px;text-align:center;">
        <tr>
          <td style="width:50%;">
            Pihak yang Mengalihkan / Debitur,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.pihak1Nama || '........................................'})</strong>
          </td>
          <td style="width:50%;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pihak Penerima Peralihan / Kreditur,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanPemilikManfaat(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN PEMILIK MANFAAT (BENEFICIAL OWNERSHIP) &amp; PERUSAHAAN TERAFILIASI
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Sesuai Pasal 64 ayat (1) huruf h / Pasal 73 ayat (1) huruf j Permen ATR/BPN No. 18/2021 jo. Perpres No. 13/2018 &amp; Lampiran SE Menteri ATR/BPN No. 6/SE-HM.01/IX/2019 hal. 5)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Lengkap</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>NIK / Paspor</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Jabatan</td><td>:</td><td>${d.jabatan || 'Direktur Utama / Pengurus Berwenang'}</td></tr>
        <tr><td>Bertindak untuk &amp; atas nama</td><td>:</td><td><strong>${d.namaBadanHukum || 'PT / CV ............................................................'}</strong></td></tr>
        <tr><td>NIB / No. AHU / SKT SABU</td><td>:</td><td>${d.nib || '........................'} / ${d.noAhu || '........................'}</td></tr>
        <tr><td>Kedudukan / Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan <strong>${d.jenisPermohonan || 'Pemberian / Perpanjangan / Pembaruan / Peralihan Hak Atas Tanah'}</strong>
        atas bidang tanah seluas <strong>${d.luas || '..........'} m&sup2;</strong> terletak di Kelurahan/Desa
        <strong>${d.kelurahan || '....................'}</strong>, Kecamatan
        <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, Provinsi Sulawesi Utara,
        dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-top:6px;margin-bottom:10px;">
        <li style="margin-bottom:5px;">Korporasi telah menerapkan prinsip mengenali Pemilik Manfaat (<em>Beneficial Owner</em>) dan telah melaporkan informasi Pemilik Manfaat secara benar kepada Kementerian Hukum RI sesuai Peraturan Presiden Nomor 13 Tahun 2018 dan SE Menteri ATR/BPN Nomor 6/SE-HM.01/IX/2019;</li>
        <li style="margin-bottom:5px;">Pemilik Manfaat (<em>Beneficial Owner</em>) dari <strong>${d.namaBadanHukum || 'PT / CV ........................'}</strong> adalah orang perseorangan dengan identitas sebagai berikut:<br/>
          &bull; Nama Lengkap: ${d.boNama || '............................................................'}<br/>
          &bull; NIK / No. Identitas &amp; NPWP: ${d.boNik || '............................................................'}<br/>
          &bull; Kewarganegaraan &amp; Alamat: ${d.boAlamat || '............................................................'}<br/>
          &bull; Hubungan / Kriteria Pemilik Manfaat: ${d.boKriteria || 'Pemegang saham > 25% / Pengendali Akhir'}
        </li>
        <li style="margin-bottom:5px;">Daftar penguasaan/pemilikan tanah oleh perusahaan pemohon dan perusahaan terafiliasi (Lampiran SE Menteri ATR/BPN No. 6/SE-HM.01/IX/2019 hal. 5) adalah sebagai berikut:</li>
      </ol>
      <div style="font-weight:bold;font-size:9pt;margin-bottom:3px;">Tabel 1. Tanah yang Dimiliki / Dikuasai Perusahaan Pemohon (${d.namaBadanHukum || 'PT / CV ................'})</div>
      <div class="doc-table-scroll">
        <table class="doc-border-table" style="font-size:8.5pt;margin-bottom:10px;">
          <thead>
            <tr style="background:#f3f4f6;">
              <th style="width:6%;text-align:center;">No</th>
              <th style="width:44%;">Tanah Terdaftar<br/><span style="font-weight:normal;">(No. Hak, Luas, Lokasi)</span></th>
              <th style="width:36%;">Tanah Belum Terdaftar<br/><span style="font-weight:normal;">(Alas Hak, Luas, Lokasi)</span></th>
              <th style="width:14%;">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:center;">1</td>
              <td>${d.noHak ? `${d.jenisHak ? d.jenisHak + ' ' : ''}${d.noHak}; ± ${d.luas || '....'} m&sup2;; Kel. ${d.kelurahan || '....'}, Kec. ${d.kecamatan || '....'}` : '................................................'}</td>
              <td>${!d.noHak && d.dasarPerolehan ? `${d.dasarPerolehan}; ± ${d.luas || '....'} m&sup2;; Kel. ${d.kelurahan || '....'}` : '........................................'}</td>
              <td>Objek dimohon</td>
            </tr>
            <tr><td style="text-align:center;">2</td><td style="height:18px;"></td><td></td><td></td></tr>
          </tbody>
        </table>
      </div>
      <div style="font-weight:bold;font-size:9pt;margin-bottom:3px;">Tabel 2. Perusahaan Terafiliasi (Lampiran SE Menteri ATR/BPN No. 6/SE-HM.01/IX/2019)</div>
      <div class="doc-table-scroll">
        <table class="doc-border-table" style="font-size:8.5pt;margin-bottom:10px;">
          <thead>
            <tr style="background:#f3f4f6;">
              <th style="width:6%;text-align:center;">No</th>
              <th style="width:26%;">Nama Perusahaan Terafiliasi</th>
              <th style="width:36%;">Tanah Terdaftar<br/><span style="font-weight:normal;">(No. Hak, Luas, Lokasi)</span></th>
              <th style="width:32%;">Tanah Belum Terdaftar<br/><span style="font-weight:normal;">(Alas Hak, Luas, Lokasi)</span></th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="text-align:center;">1</td><td style="height:18px;"></td><td></td><td></td></tr>
            <tr><td style="text-align:center;">2</td><td style="height:18px;"></td><td></td><td></td></tr>
            <tr><td style="text-align:center;">3</td><td style="height:18px;"></td><td></td><td></td></tr>
          </tbody>
        </table>
      </div>
      <p style="text-align:justify;font-size:9.5pt;">
        Kami bertanggung jawab sepenuhnya secara perdata maupun pidana atas kebenaran materiil data Pemilik Manfaat dan daftar perusahaan terafiliasi tersebut di atas, serta bersedia menerima sanksi hukum termasuk pembatalan keputusan hak atas tanah apabila pernyataan ini terbukti tidak benar.
      </p>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:52%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <strong>${d.namaBadanHukum || 'PT / CV ........................................'}</strong><br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000 &amp; Cap Perusahaan</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong><br/>
            ${d.jabatan || 'Direktur Utama / Pesero Pengurus'}
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPelepasanSebagianHpl(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;margin-bottom:16px;">
        <div style="text-decoration:underline;">SURAT PERNYATAAN</div>
        <div>PELEPASAN TANAH HAK PENGELOLAAN DAN PERSETUJUAN PERMOHONAN HAK MILIK</div>
        <div>ATAS NAMA ${d.namaPemohonHm || '........................'} ATAS TANAH HAK PENGELOLAAN NOMOR ${d.noHpl || '........'}</div>
        <div>TERLETAK DI KOTA BITUNG, PROVINSI SULAWESI UTARA</div>
      </div>
      <p style="text-align:justify;">
        Yang bertanda tangan di bawah ini, <strong>${d.pejabatHpl || '....................................'}</strong>,
        Jabatan <strong>${d.jabatanHpl || 'Kepala Instansi / Direktur Utama ........................'}</strong>,
        berkedudukan di <strong>${d.kedudukanHpl || 'Kota Bitung'}</strong>, bertindak untuk dan atas nama
        Pemegang Hak Pengelolaan <strong>${d.pemegangHpl || '........................................'}</strong>,
        dengan ini menyatakan sebagai berikut:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-top:8px;margin-bottom:12px;">
        <li style="margin-bottom:8px;">Bahwa <strong>${d.pemegangHpl || '........................'}</strong> adalah pemegang Hak Pengelolaan Nomor <strong>${d.noHpl || '........'}</strong> yang terletak di Kelurahan <strong>${d.kelurahan || '................'}</strong>, Kecamatan <strong>${d.kecamatan || '................'}</strong>, Kota Bitung, Provinsi Sulawesi Utara, luas keseluruhan <strong>${d.luasHplInduk || '..........'} m&sup2;</strong> sebagaimana diuraikan dalam Peta Bidang Tanah / Surat Ukur tanggal <strong>${d.tglPbtInduk || '................'}</strong> Nomor <strong>${d.noPbtInduk || '................'}</strong> NIB <strong>${d.nibInduk || '................'}</strong>.</li>
        <li style="margin-bottom:8px;">Bahwa <strong>${d.pemegangHpl || '........................'}</strong> melepaskan sebagian Hak Pengelolaan Nomor <strong>${d.noHpl || '........'}</strong> yang terletak di Kota Bitung, Provinsi Sulawesi Utara, seluas <strong>${d.luas || '..........'} m&sup2;</strong> (<em>${d.luasTerbilang || '........................ meter persegi'}</em>) sebagaimana diuraikan dalam Peta Bidang Tanah Nomor <strong>${d.noPbt || '................'}</strong> tanggal <strong>${d.tglPbt || '................'}</strong> yang diterbitkan oleh Kantor Pertanahan Kota Bitung, Provinsi Sulawesi Utara, menjadi tanah yang langsung dikuasai oleh Negara.</li>
        <li style="margin-bottom:8px;">Selanjutnya <strong>${d.pemegangHpl || '........................'}</strong> berkedudukan di <strong>${d.kedudukanHpl || 'Kota Bitung'}</strong> berdasarkan Perjanjian Pemanfaatan Tanah Nomor <strong>${d.noPpt || '................'}</strong> tanggal <strong>${d.tglPpt || '................'}</strong> yang dibuat oleh dan di hadapan <strong>${d.notarisPpt || '........................'}</strong>, Notaris di <strong>${d.kotaNotaris || '................'}</strong>, setuju tanah yang dilepaskan tersebut dimohon dengan <strong>Hak Milik</strong> oleh <strong>${d.namaPemohonHm || d.nama || '....................................'}</strong>.</li>
      </ol>
      <p style="text-align:justify;">
        Demikian surat pernyataan pelepasan sebagian tanah hak pengelolaan dan persetujuan permohonan Hak Milik ini kami buat dengan sebenar-benarnya dengan penuh rasa tanggung jawab dan bertanggung jawab secara perdata dan pidana apabila pernyataan dan persetujuan ini tidak benar.
      </p>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:52%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Menyatakan,<br/>
            ${d.jabatanHpl || 'Direktur Utama / Pimpinan'} ${d.pemegangHpl || '........................'}<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000 &amp; Cap Dinas/Perusahaan</div><br/><br/>
            <strong>(${d.pejabatHpl || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderDraftAktaSppfbtBadanHukum(d: TemplateData): string {
  const mode: string = d.modeAkta || 'hgu_pemberian';
  const isHgu = mode === 'hgu_pemberian' || mode === 'hgu_perpanjangan';
  const isPerpanjangan = mode === 'hgu_perpanjangan' || mode === 'hgb_hp_perpanjangan';

  const judulMap: Record<string, string> = {
    hgu_pemberian: 'KONSEP KLAUSUL AKTA NOTARIIL PERNYATAAN PENGUASAAN FISIK BIDANG TANAH (PEMBERIAN HGU)',
    hgu_perpanjangan: 'KONSEP KLAUSUL AKTA NOTARIIL PERNYATAAN PENGUASAAN FISIK BIDANG TANAH (PERPANJANGAN/PEMBARUAN HGU)',
    hgb_hp_pemberian: 'KONSEP KLAUSUL AKTA NOTARIIL PERNYATAAN PENGUASAAN FISIK BIDANG TANAH (PEMBERIAN HGB / HAK PAKAI BADAN HUKUM)',
    hgb_hp_perpanjangan: 'KONSEP KLAUSUL AKTA NOTARIIL PERNYATAAN PENGUASAAN FISIK BIDANG TANAH (PERPANJANGAN / PEMBARUAN HGB / HAK PAKAI BADAN HUKUM)',
  };

  const klausulDasar = [
    'Tanah yang dimohon adalah benar dikuasai secara fisik oleh Pemohon, bukan milik pihak lain, dan berstatus Tanah Negara (atau bekas hak yang dimohon perpanjangan/pembaruan);',
    'Penguasaan tanah dilakukan dengan iktikad baik dan secara terbuka oleh Pemohon sebagai yang berhak atas tanah;',
    'Bidang tanah tidak dalam sengketa, konflik, atau perkara dengan pihak lain, tidak dijadikan jaminan utang/tergadai tanpa persetujuan pemegang hak tanggungan, dan tidak berada dalam kawasan hutan negara maupun aset BMN/BMD/BUMN/BUMD;',
    'Bersedia melaksanakan Tanggung Jawab Sosial dan Lingkungan / Corporate Social Responsibility (CSR) (wajib bagi HGU Badan Hukum serta HGB/HP Badan Hukum yang usahanya di bidang dan/atau berkaitan dengan sumber daya alam);',
    'Bersedia untuk tidak mengurung atau menutup pekarangan atau bidang tanah lain dari lalu lintas umum, akses publik, dan/atau jalan air;',
    'Bersedia melepaskan tanah untuk kepentingan umum baik sebagian atau seluruhnya sesuai ketentuan peraturan perundang-undangan;',
    'Bersedia menerima luas hasil pengukuran ulang apabila terdapat perbedaan luas akibat pengukuran/penataan batas oleh Kantor Pertanahan;',
  ];

  const klausulKhususHgu = [
    'Bidang tanah bukan merupakan lahan pertanian pangan produktif (apabila permohonan HGU dalam rangka percetakan sawah baru) dan berada di luar areal penghentian izin baru hutan alam primer dan lahan gambut (Inpres 5/2019);',
    'Bersedia mengelola, memelihara, mengawasi, serta mempertahankan fungsi Kawasan Konservasi Bernilai Tinggi (High Conservation Value / HCV), fungsi konservasi sempadan badan air, atau fungsi konservasi lainnya;',
    'Bersedia melakukan dan tetap mempertahankan tindakan pencegahan pengendalian kebakaran lahan, termasuk menyediakan sumber air, tata kelola air, serta penerapan Pusat Penanganan Krisis Pemadaman Kebakaran secara Dini (Crisis Center);',
    'Bersedia TIDAK mengusahakan, membuka, dan/atau mengolah lahan dengan cara membakar.',
  ];

  const klausulKhususHgbHp = [
    isPerpanjangan
      ? 'Bangunan dan/atau fasilitas pendukung di atas tanah Hak Guna Bangunan telah efektif digunakan dan/atau dimanfaatkan (Pasal 98) / pemanfaatan tanah dan/atau bangunan di atas Hak Pakai telah terlaksana seluruhnya (Pasal 125);'
      : 'Bersedia menggunakan dan memanfaatkan tanah sesuai Dokumen Perencanaan Peruntukan, Penggunaan, dan Pemanfaatan Tanah serta RTRW/RDTR yang berlaku;',
    'Bersedia mengelola, memelihara, dan mengawasi serta mempertahankan fungsi konservasi sempadan badan air atau fungsi konservasi lainnya.',
  ];

  const daftarKlausul = isHgu ? [...klausulDasar, ...klausulKhususHgu] : [...klausulDasar, ...klausulKhususHgbHp];

  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        ${judulMap[mode] || judulMap.hgu_pemberian}
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:14px;">
        (Bahan Acuan Wajib Dituangkan dalam Akta Notariil: Permen ATR/BPN Nomor 18 Tahun 2021)
      </div>
      <p style="font-size:9.5pt;border:1px solid #000;padding:8px;margin-bottom:14px;">
        <strong>Catatan Loket Kantah Kota Bitung:</strong> Dokumen ini adalah daftar klausul wajib sebagai panduan bagi Pemohon Badan Hukum dan Notaris. Berkas resmi yang diserahkan ke loket wajib berupa <strong>Salinan Akta Pernyataan Notariil</strong>.
      </p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:32%;">Badan Hukum Pemohon</td><td style="width:3%;">:</td><td><strong>${d.namaBadanHukum || 'PT ............................................................'}</strong></td></tr>
        <tr><td>Diwakili oleh (Direksi)</td><td>:</td><td>${d.nama || '............................................................'} (${d.jabatan || 'Direktur Utama'})</td></tr>
        <tr><td>Objek Tanah / No. Hak</td><td>:</td><td>${d.jenisHak || 'HGU/HGB/HP'} ${d.noHak || '(Tanah Negara / No. ........)'}: Luas ${d.luas || '..........'} m&sup2;</td></tr>
        <tr><td>Letak Tanah</td><td>:</td><td>Kel. ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}, Kota Bitung</td></tr>
      </table>
      <p><strong>Pokok Pernyataan yang Wajib Dimuat dalam Akta Notariil:</strong></p>
      <ol style="text-align:justify;padding-left:22px;margin-top:6px;margin-bottom:12px;">
        ${daftarKlausul.map((item) => `<li style="margin-bottom:6px;">${item}</li>`).join('')}
      </ol>
      <p style="text-align:justify;">
        <strong>Klausul Pertanggungjawaban Hukum Wajib (Lampiran I.E Permen 18/2021):</strong><br/>
        <em>"Pernyataan ini dibuat dengan sebenar-benarnya dengan penuh tanggung jawab baik secara perdata maupun pidana; apabila di kemudian hari terdapat unsur-unsur yang tidak benar dalam pernyataan ini maka segala akibat yang timbul menjadi tanggung jawab Pemohon sepenuhnya, bersedia dituntut sesuai ketentuan peraturan perundang-undangan serta tidak melibatkan pihak lain, dan bersedia sertipikat yang diterima dibatalkan oleh pejabat yang berwenang."</em>
      </p>
    </div>
  `;
}

function renderPernyataanBukanAsetBmn(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN TANAH BUKAN ASET BMN/BMD ATAU BUMN/BUMD
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Lampiran VIII Permen ATR/BPN Nomor 18 Tahun 2021: Perubahan Hak Rumah Negara Gol. III / Pegawai Negeri)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:34%;">Nama</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>NIK / NIP / Karpeg</td><td>:</td><td>${d.nik || '........................'} / ${d.nipKarpeg || '........................'}</td></tr>
        <tr><td>Pekerjaan / Status</td><td>:</td><td>${d.pekerjaan || 'Pegawai Negeri Sipil / Pensiunan / Ahli Waris'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Dengan ini menyatakan dengan sebenar-benarnya bahwa bidang tanah yang di atasnya berdiri bangunan rumah tinggal
        (eks Rumah Negara Golongan III) yang saya mohonkan Pemberian Hak Milik berdasarkan
        <strong>${d.jenisHak || 'HGB / Hak Pakai'} Nomor ${d.noHak || '..........'}</strong>
        seluas <strong>${d.luas || '..........'} m&sup2;</strong>, terletak di:
      </p>
      <table style="width:96%;border-collapse:collapse;margin:8px 0 12px 16px;">
        <tr><td style="width:28%;">Jalan / Lokasi</td><td style="width:3%;">:</td><td>${d.lokasiTanah || '............................................................'}</td></tr>
        <tr><td>Kelurahan</td><td>:</td><td>${d.kelurahan || '............................................................'}</td></tr>
        <tr><td>Kecamatan</td><td>:</td><td>${d.kecamatan || '............................................................'}</td></tr>
        <tr><td>Kota / Provinsi</td><td>:</td><td>Kota Bitung, Provinsi Sulawesi Utara</td></tr>
      </table>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Telah dibeli dan dibayar lunas oleh Pegawai Negeri dari Pemerintah sesuai dengan ketentuan peraturan perundang-undangan;</li>
        <li style="margin-bottom:6px;">Bidang tanah dan bangunan tersebut <strong>bukan merupakan aset Barang Milik Negara (BMN), Barang Milik Daerah (BMD), maupun aset Badan Usaha Milik Negara (BUMN) / Badan Usaha Milik Daerah (BUMD)</strong> serta telah dihapuskan dari daftar inventaris aset instansi asal;</li>
        <li style="margin-bottom:6px;">Apabila di kemudian hari pernyataan ini terbukti tidak benar, saya bersedia bertanggung jawab penuh secara perdata maupun pidana serta bersedia menerima pembatalan Hak Milik oleh pejabat yang berwenang tanpa melibatkan Kantor Pertanahan Kota Bitung.</li>
      </ol>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanBebasSengketaWakaf(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN NAZHIR TANAH WAKAF
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Permen ATR/BPN Nomor 2 Tahun 2017 tentang Tata Cara Pendaftaran Tanah Wakaf)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:34%;">Nama Nazhir</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>NIK / Identitas</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>SK Pengesahan Nazhir</td><td>:</td><td>Nomor ${d.noSkNazhir || '........................'} tanggal ${d.tglSkNazhir || '........................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku Nazhir atas bidang tanah ${
          d.isTukarGantiWakaf
            ? `pengganti hasil tukar ganti tanah wakaf berdasarkan Surat Keputusan Persetujuan Tukar Ganti Benda Wakaf dari Menteri Agama / Berita Acara Tukar Ganti Nomor <strong>${d.noAiw || '....................'}</strong> tanggal <strong>${d.tglAiw || '....................'}</strong>`
            : `wakaf berdasarkan Akta Ikrar Wakaf (AIW) / APAIW Nomor <strong>${d.noAiw || '....................'}</strong> tanggal <strong>${d.tglAiw || '....................'}</strong>`
        }
        (asal hak: <strong>${d.jenisHak || 'HM/HGB/HP/Tanah Pengganti'} Nomor ${d.noHak || '..........'}</strong>),
        seluas <strong>${d.luas || '..........'} m&sup2;</strong>, terletak di Kelurahan
        <strong>${d.kelurahan || '....................'}</strong>, Kecamatan
        <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, Provinsi Sulawesi Utara,
        dengan ini menyatakan dengan sesungguhnya bahwa bidang tanah tersebut:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;"><strong>Tidak sedang dalam sengketa</strong> dengan pihak mana pun;</li>
        <li style="margin-bottom:6px;"><strong>Tidak sedang menjadi objek perkara</strong> di pengadilan;</li>
        <li style="margin-bottom:6px;"><strong>Tidak sedang berada dalam sita</strong> (sita jaminan, sita eksekusi, sita pidana, maupun sita pajak); dan</li>
        <li style="margin-bottom:6px;"><strong>Tidak sedang dijaminkan / dibebani Hak Tanggungan</strong> atau jaminan utang kepada pihak mana pun.</li>
      </ol>
      <p style="text-align:justify;">
        Demikian Surat Pernyataan ini saya buat dengan sebenar-benarnya dan penuh tanggung jawab hukum secara perdata maupun pidana apabila pernyataan ini di kemudian hari ternyata tidak benar.
      </p>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Nazhir Yang Menyatakan,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPersetujuanGantiNazhir(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERSETUJUAN PENGGANTIAN / PERUBAHAN NAZHIR TANAH WAKAF
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Pasal 13 ayat (2) huruf c Permen ATR/BPN Nomor 2 Tahun 2017)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:34%;">Nama Wakif / Ahli Waris</td><td style="width:3%;">:</td><td>${d.namaWakif || '............................................................'}</td></tr>
        <tr><td>NIK / Identitas</td><td>:</td><td>${d.nikWakif || '............................................................'}</td></tr>
        <tr><td>Kedudukan</td><td>:</td><td>Wakif / Ahli Waris Wakif (coret yang tidak perlu)</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamatWakif || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan berhentinya Nazhir sebelumnya (<strong>${d.nazhirLama || '....................................'}</strong>)
        atas bidang tanah wakaf <strong>Sertipikat Tanah Wakaf Nomor ${d.noHak || '..........'}</strong>,
        seluas <strong>${d.luas || '..........'} m&sup2;</strong>, terletak di Kelurahan
        <strong>${d.kelurahan || '....................'}</strong>, Kecamatan
        <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, dengan ini menyatakan
        <strong>SETUJU DAN TIDAK KEBERATAN</strong> atas penggantian/perubahan Nazhir kepada:
      </p>
      <table style="width:96%;border-collapse:collapse;margin:8px 0 12px 16px;">
        <tr><td style="width:34%;">Nama Nazhir Pengganti</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Bentuk Nazhir</td><td>:</td><td>Perseorangan / Organisasi / Badan Hukum</td></tr>
        <tr><td>Penetapan BWI</td><td>:</td><td>Nomor ${d.noSkBwi || '........................'} tanggal ${d.tglSkBwi || '........................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Untuk selanjutnya didaftarkan pencatatan penggantian Nazhir pada Buku Tanah dan Sertipikat Tanah Wakaf di Kantor Pertanahan Kota Bitung sesuai ketentuan peraturan perundang-undangan.
      </p>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Wakif / Ahli Waris Wakif,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.namaWakif || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanKeaslian19(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN PEMEGANG HAK (PENGECEKAN / SKPT)
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Pasal 5 ayat (2) huruf c Permen ATR/BPN Nomor 19 Tahun 2020)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:32%;">Nama</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>NIK / Identitas</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan layanan informasi pertanahan (<strong>Pengecekan Sertipikat / SKPT</strong>) atas bidang tanah
        <strong>${d.jenisHak || 'HM/HGB/HP/HMSRS'} Nomor ${d.noHak || '..........'}</strong>,
        Kelurahan <strong>${d.kelurahan || '....................'}</strong>, Kecamatan
        <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Sertipikat Hak Atas Tanah / HMSRS yang diajukan adalah <strong>asli dan sah</strong> diterbitkan oleh instansi yang berwenang;</li>
        <li style="margin-bottom:6px;">Saya adalah <strong>pemegang hak yang sebenar-benarnya</strong> (atau kuasa sah dari pemegang hak yang sebenar-benarnya) atas bidang tanah dimaksud;</li>
        <li style="margin-bottom:6px;">Saya mengajukan permohonan dengan <strong>itikad baik dan bertanggung jawab penuh secara hukum</strong> atas segala penggunaan data dan informasi pertanahan yang diperoleh dari Kantor Pertanahan Kota Bitung.</li>
      </ol>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanHtelLampiran1(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN PERTANGGUNGJAWABAN KEABSAHAN DAN KEBENARAN DATA DOKUMEN ELEKTRONIK
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Lampiran I Permen ATR/BPN Nomor 5 Tahun 2020 tentang Pelayanan Hak Tanggungan Terintegrasi Secara Elektronik)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:34%;">Nama PPAT</td><td style="width:3%;">:</td><td>${d.namaPpat || d.nama || '............................................................'}</td></tr>
        <tr><td>Nomor SK Pengangkatan PPAT</td><td>:</td><td>${d.noSkPpat || '............................................................'}</td></tr>
        <tr><td>Wilayah Kerja</td><td>:</td><td>Kota Bitung, Provinsi Sulawesi Utara</td></tr>
        <tr><td>Alamat Kantor</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan penyampaian dokumen elektronik Akta Pemberian Hak Tanggungan (APHT) Nomor
        <strong>${d.noApht || '....................'}</strong> tanggal <strong>${d.tglApht || '....................'}</strong>
        beserta kelengkapannya melalui Sistem Elektronik Mitra ATR/BPN atas bidang tanah
        <strong>${d.jenisHak || 'HM/HGB/HP/HMSRS'} Nomor ${d.noHak || '..........'}</strong>, Kelurahan
        <strong>${d.kelurahan || '....................'}</strong>, Kecamatan <strong>${d.kecamatan || '....................'}</strong>,
        Kota Bitung, dengan ini menyatakan bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Seluruh dokumen elektronik yang diunggah dan disampaikan adalah <strong>hasil alih media (pemindaian) dari dokumen asli yang sah</strong> serta sesuai dengan keadaan sebenarnya;</li>
        <li style="margin-bottom:6px;">Seluruh data fisik, data yuridis, identitas para pihak, dan nilai tanggungan yang diinput ke dalam sistem HT-el adalah <strong>benar dan sesuai dengan minuta akta</strong>;</li>
        <li style="margin-bottom:6px;">Saya bertanggung jawab penuh secara perdata, pidana, maupun administratif atas keabsahan dan kebenaran dokumen elektronik yang disampaikan, dan membebaskan Kantor Pertanahan Kota Bitung dari segala tuntutan hukum apabila di kemudian hari terdapat ketidaksesuaian.</li>
      </ol>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pejabat Pembuat Akta Tanah (PPAT),<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000 &amp; Cap PPAT</div><br/><br/>
            <strong>(${d.namaPpat || d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanReputasiBaik176(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN CALON PENERIMA HAK DALAM RANGKA IZIN PERALIHAN HAK ATAS TANAH
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Pasal 175 huruf c jo. Pasal 184 huruf c Permen ATR/BPN Nomor 18 Tahun 2021)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:34%;">Nama Lengkap</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>NIK / Identitas</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Bertindak untuk &amp; atas nama</td><td>:</td><td>${d.namaBadanHukum || 'Diri Sendiri / PT ............................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku calon penerima peralihan atas bidang tanah <strong>${d.jenisHak || 'HGU/HGB/HP/HM'} Nomor ${d.noHak || '..........'}</strong>,
        luas <strong>${d.luas || '..........'} m&sup2;</strong>, terletak di Kelurahan <strong>${d.kelurahan || '....................'}</strong>,
        Kecamatan <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, dengan ini menyatakan dengan sebenar-benarnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Calon penerima hak <strong>mempunyai reputasi yang baik</strong>;</li>
        <li style="margin-bottom:6px;">Calon penerima hak <strong>tidak pernah dikenakan sanksi pembatalan hak atas tanah</strong> karena pelanggaran kewajiban atau ketentuan peraturan perundang-undangan;</li>
        <li style="margin-bottom:6px;">Calon penerima hak <strong>tidak pernah terlibat dalam kejahatan korporasi</strong> atau tindak pidana di bidang pertanahan/kehutanan/lingkungan hidup;</li>
        <li style="margin-bottom:6px;">Calon penerima hak <strong>tidak pernah masuk dalam daftar hitam (<em>blacklist</em>) perbankan</strong>; dan</li>
        <li style="margin-bottom:6px;">Bidang tanah yang dimiliki/dikuasai calon penerima hak <strong>tidak pernah masuk dalam usulan atau penetapan Tanah Telantar</strong>.</li>
      </ol>
      <p style="text-align:justify;">
        Demikian Surat Pernyataan ini dibuat dengan penuh rasa tanggung jawab secara perdata maupun pidana apabila di kemudian hari pernyataan ini terbukti tidak benar.
      </p>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Calon Penerima Hak,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderKesediaanPelepasanPtp(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN KESEDIAAN PEMILIK TANAH UNTUK DILEPASKAN HAKNYA
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Kelengkapan Permohonan Pertimbangan Teknis Pertanahan: Juknis Layanan PTP TA 2025)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:34%;">Nama Pemilik Tanah</td><td style="width:3%;">:</td><td>${d.namaPemilik || '............................................................'}</td></tr>
        <tr><td>NIK / No. KTP</td><td>:</td><td>${d.nikPemilik || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamatPemilik || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku pemegang hak yang sah atas bidang tanah <strong>${d.jenisHak || 'HM/HGB/HP'} Nomor ${d.noHak || '..........'}</strong>
        seluas <strong>${d.luas || '..........'} m&sup2;</strong> di Kelurahan <strong>${d.kelurahan || '....................'}</strong>,
        Kecamatan <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, dengan ini menyatakan bahwa saya
        <strong>BERSEDIA MELEPASKAN / MENGALIHKAN HAK ATAS TANAH</strong> tersebut kepada Pemohon Pertimbangan Teknis Pertanahan (PTP):
        <strong>${d.nama || '............................................................'}</strong>
        (bertindak atas nama: <strong>${d.namaBadanHukum || '............................................'}</strong>)
        untuk keperluan rencana kegiatan <strong>${d.rencanaKegiatan || '............................................'}</strong>
        sesuai ketentuan peraturan perundang-undangan dan kesepakatan para pihak.
      </p>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemilik Tanah Yang Menyatakan,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.namaPemilik || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanRekonstruksi17(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">SURAT PERNYATAAN</div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Lampiran VI Permen ATR/BPN Nomor 17 Tahun 2021 tentang Tata Cara Penetapan Tanah Musnah)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:36%;">Nama</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>Umur</td><td>:</td><td>${d.umur || '......'} Tahun</td></tr>
        <tr><td>Kewarganegaraan</td><td>:</td><td>${d.kewarganegaraan || 'Indonesia'}</td></tr>
        <tr><td>Nomor Identitas Diri</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${d.pekerjaan || '............................................................'}</td></tr>
        <tr><td>No. Telepon</td><td>:</td><td>${d.telepon || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>Bertindak untuk dan atas nama (Badan Hukum)</td><td>:</td><td>${d.namaBadanHukum || '-'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Dengan ini menyatakan bahwa bidang tanah dengan <strong>${d.jenisHak || 'HPL/HM/HGU/HGB/HP'} Nomor ${d.noHak || '..........'}</strong>
        atas nama <strong>${d.atasNama || d.nama || '....................................'}</strong> seluas
        <strong>${d.luas || '..........'} m&sup2;</strong> yang terletak di:
      </p>
      <ol style="padding-left:22px;margin:6px 0 12px 0;">
        <li>Jalan : ${d.lokasiTanah || '............................................................'}</li>
        <li>Desa/Kelurahan : ${d.kelurahan || '............................................................'}</li>
        <li>Kecamatan : ${d.kecamatan || '............................................................'}</li>
        <li>Kabupaten/Kota : Kota Bitung</li>
        <li>Provinsi : Sulawesi Utara</li>
      </ol>
      <p style="text-align:justify;">
        Yang berdasarkan Pengumuman Kepala Kantor Pertanahan Kota Bitung Nomor
        <strong>${d.noPengumuman || '........................'}</strong> tanggal <strong>${d.tglPengumuman || '........................'}</strong>
        akan ditetapkan sebagai tanah musnah seluruhnya/sebagian*). Atas hal tersebut sebagai pemegang hak, saya
        <strong>akan melaksanakan rekonstruksi atau reklamasi</strong> di atas bidang tanah yang akan ditetapkan sebagai tanah musnah.
        Apabila dalam jangka waktu <strong>1 (satu) tahun</strong> rekonstruksi atau reklamasi belum selesai, maka saya
        <strong>tidak keberatan bidang tanah tersebut ditetapkan menjadi tanah musnah</strong>.
      </p>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderKomitmenLsd3Tahun(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN KOMITMEN PELAKSANAAN PEMBANGUNAN (REKOMENDASI LSD)
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:18px;">
        (Sesuai Pasal 13 ayat (3) Permen ATR/BPN Nomor 2 Tahun 2024 jo. Perpres Nomor 4 Tahun 2026)
      </div>
      <p>Kepada Yth.<br/>
      <strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>
      c.q. Direktur Jenderal Pengendalian dan Penertiban Tanah dan Ruang (PPTR)<br/>
      di Jakarta</p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:32%;">Nama</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>NIK / NPWP</td><td>:</td><td>${d.nik || '........................'} / ${d.npwp || '........................'}</td></tr>
        <tr><td>Bertindak atas nama</td><td>:</td><td>${d.namaBadanHukum || 'Perorangan / Instansi'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan Rekomendasi Perubahan Penggunaan Tanah pada Lahan Sawah yang Dilindungi (LSD)
        seluas <strong>${d.luas || '..........'} m&sup2;</strong> di Kelurahan <strong>${d.kelurahan || '....................'}</strong>,
        Kecamatan <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, untuk rencana kegiatan
        <strong>${d.rencanaKegiatan || '............................................'}</strong>, dengan ini menyatakan berkomitmen penuh untuk:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Melaksanakan pembangunan dan/atau pengembangan kegiatan sesuai rencana penggunaan dan pemanfaatan tanah dalam jangka waktu <strong>paling lama 3 (tiga) tahun</strong> sejak Rekomendasi Perubahan Penggunaan Tanah pada LSD diterbitkan;</li>
        <li style="margin-bottom:6px;">Mematuhi seluruh ketentuan tata ruang, lingkungan hidup, dan kewajiban penggantian lahan apabila dipersyaratkan sesuai peraturan perundang-undangan;</li>
        <li style="margin-bottom:6px;">Bertanggung jawab secara hukum atas kebenaran dokumen yang dilampirkan serta bersedia menerima pencabutan/pembatalan rekomendasi apabila komitmen ini tidak dipenuhi.</li>
      </ol>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemohon,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPermohonanPnbp25(d: TemplateData): string {
  return `
    <div style="font-size:10.5pt;line-height:1.45;">
      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
        <tr>
          <td style="width:54%;vertical-align:top;">
            Nomor : ${d.noSurat || '................................'}<br/>
            Lampiran : 1 (satu) berkas<br/>
            Perihal : <strong>Pengenaan Tarif atas Jenis Penerimaan Negara Bukan Pajak Terhadap Pihak Tertentu</strong>
          </td>
          <td style="width:46%;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/><br/>
            Kepada Yth.<br/>
            <strong>Kepala Kantor Pertanahan Kota Bitung</strong><br/>
            di -<br/>
            &nbsp;&nbsp;&nbsp;&nbsp;Kota Bitung
          </td>
        </tr>
      </table>
      <p style="text-align:justify;">
        Yang bertanda tangan di bawah ini, nama <strong>${d.nama || '................................'}</strong>,
        alamat <strong>${d.alamat || '................................'}</strong>, dalam hal ini bertindak untuk dan atas nama *)
        <strong>${d.atasNama || 'Diri Sendiri / ................................'}</strong>, dengan ini mengajukan permohonan
        Pengenaan Tarif Atas Jenis Penerimaan Negara Bukan Pajak Terhadap Pihak Tertentu dengan keterangan sebagai berikut:
      </p>
      <p style="font-weight:bold;margin:8px 0 4px 0;">A. DATA DIRI PEMOHON</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:5%;">1.</td><td style="width:42%;">Nama</td><td style="width:3%;">:</td><td>${d.nama || '............................................'}</td></tr>
        <tr><td>2.</td><td>Tempat / Tanggal Lahir</td><td>:</td><td>${d.ttl || '............................................'}</td></tr>
        <tr><td>3.</td><td>Nomor Identitas (NIK)</td><td>:</td><td>${d.nik || '............................................'}</td></tr>
        <tr><td>4.</td><td>Tempat Tinggal / Kedudukan</td><td>:</td><td>${d.alamat || '............................................'}</td></tr>
        <tr><td>5.</td><td>Akta Pendirian Badan Hukum (Tgl/No.) **)</td><td>:</td><td>${d.aktaBh || '-'}</td></tr>
        <tr><td>6.</td><td>Pemohon Termasuk Pihak Tertentu ***)</td><td>:</td><td><strong>${d.kategoriPihakTertentu || '............................................'}</strong></td></tr>
      </table>
      <p style="font-weight:bold;margin:8px 0 4px 0;">B. MENGENAI JENIS PELAYANAN DAN BESARAN TARIF ****)</p>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-4" style="width:100%;border-collapse:collapse;font-size:9.5pt;">
          <thead>
            <tr style="background:#f2f2f2;">
              <th style="padding:5px;width:7%;">No.</th>
              <th style="padding:5px;text-align:left;width:63%;">Jenis Pelayanan</th>
              <th style="padding:5px;width:30%;text-align:left;">Besaran Tarif</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="padding:5px;text-align:center;vertical-align:top;">1.</td><td style="padding:5px;">a. Pengukuran dan Pemetaan Batas Bidang Tanah<br/>b. Pemeriksaan Tanah oleh Panitia A / Petugas Konstatasi<br/>c. Pendaftaran Tanah untuk Pertama Kali</td><td style="padding:5px;">Tarif Rp0,00 (nol rupiah)<br/>Tarif Rp0,00 (nol rupiah)<br/>Tarif Rp0,00 (nol rupiah)</td></tr>
            <tr><td style="padding:5px;text-align:center;vertical-align:top;">2.</td><td style="padding:5px;">Pendaftaran Hak Tanggungan / APHT Program Perumahan Sederhana (nilai HT s.d. Rp250.000.000,-)</td><td style="padding:5px;">Tarif Rp0,00 (nol rupiah)</td></tr>
            <tr><td style="padding:5px;text-align:center;vertical-align:top;">3.</td><td style="padding:5px;">Pelayanan Informasi Pertanahan (Instansi Pemerintah penyusun RTR)</td><td style="padding:5px;">Tarif Rp0,00 (nol rupiah)</td></tr>
            <tr><td style="padding:5px;text-align:center;vertical-align:top;">4.</td><td style="padding:5px;">a. Pengukuran dan Pemetaan Batas Bidang Tanah<br/>b. Pemeriksaan Tanah oleh Panitia A / Petugas Konstatasi<br/>c. Pendaftaran Tanah untuk Pertama Kali</td><td style="padding:5px;">Tarif 50% dari tarif PNBP<br/>Tarif 50% dari tarif PNBP<br/>Tarif 50% dari tarif PNBP</td></tr>
            <tr><td style="padding:5px;text-align:center;vertical-align:top;">5.</td><td style="padding:5px;">a. Pemeliharaan Data Pendaftaran Tanah (Instansi Pemerintah)<br/>b. Pelayanan Informasi Pertanahan (Instansi Pemerintah)<br/>c. Penetapan Tanah Objek P3MB / Prk.5 Tahun 1965</td><td style="padding:5px;">Tarif Rp0,00 (nol rupiah)<br/>Tarif Rp0,00 (nol rupiah)<br/>Tarif Rp0,00 (nol rupiah)</td></tr>
          </tbody>
        </table>
      </div>
      <p style="font-weight:bold;margin:8px 0 4px 0;">C. PERSYARATAN YANG DILAMPIRKAN</p>
      <ol style="padding-left:22px;margin:0 0 10px 0;">
        <li>Fotokopi kartu identitas (KTP);</li>
        <li>Salinan akta pendirian badan hukum yang dilegalisir **);</li>
        <li>Dokumen persyaratan pendukung sesuai Pasal 5 / Pasal 7 / Pasal 8 Permen ATR/BPN Nomor 25 Tahun 2016: <em>${d.dokPendukungPnbp || 'Surat Keterangan RT/RW diketahui Lurah / SK Pensiun / Surat Keterangan Pimpinan Instansi / AIW / Penetapan MHA'}</em>.</li>
      </ol>
      <p>Demikian surat permohonan ini kami buat dengan sebenarnya.</p>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:55%;font-size:8.5pt;vertical-align:bottom;">
            *) diisi bila dikuasakan/mewakili BH/instansi<br/>
            **) diisi bila pemohon badan hukum<br/>
            ***) diisi sesuai daftar Pihak Tertentu (lihat Halaman Belakang)<br/>
            ****) lingkari jenis pelayanan dan tarif yang dimohonkan
          </td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemohon,<br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
      <div style="page-break-before:always;margin-top:18px;padding-top:12px;border-top:1.5px dashed #333;">
        <div style="text-align:center;font-weight:bold;margin-bottom:4px;">HALAMAN BELAKANG</div>
        <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:8px;">DAFTAR PENGENAAN TARIF TERHADAP PIHAK TERTENTU</div>
        <p style="text-align:justify;font-size:9pt;margin-bottom:8px;">
          Tarif atas jenis Penerimaan Negara Bukan Pajak sesuai dengan Pasal 22, Pasal 24, dan Pasal 25 Peraturan Pemerintah Nomor 128 Tahun 2015 tentang Jenis dan Tarif Atas Jenis Penerimaan Negara Bukan Pajak yang Berlaku pada Kementerian ATR/BPN terhadap Pihak Tertentu:
        </p>
        <div class="doc-table-scroll">
          <table class="doc-border-table doc-table-cols-4" style="width:100%;border-collapse:collapse;font-size:8.5pt;">
            <thead>
              <tr style="background:#f2f2f2;">
                <th style="padding:4px;width:6%;">No</th>
                <th style="padding:4px;width:30%;text-align:left;">Jenis Layanan</th>
                <th style="padding:4px;width:18%;text-align:left;">Besaran Tarif</th>
                <th style="padding:4px;width:46%;text-align:left;">Pihak Tertentu ***)</th>
              </tr>
            </thead>
            <tbody>
              <tr><td style="padding:4px;text-align:center;">1.</td><td style="padding:4px;">a. Pengukuran &amp; Pemetaan Batas Bidang Tanah<br/>b. Pemeriksaan Tanah Panitia A / Konstatasi<br/>c. Pendaftaran Tanah Pertama Kali</td><td style="padding:4px;">Tarif Rp0,00 (nol rupiah)</td><td style="padding:4px;">a. Masyarakat tidak mampu; b. Peserta Program Pemerintah Perumahan Sederhana; c. Badan hukum keagamaan &amp; sosial (ibadah, pesantren, panti, cagar budaya, situs ziarah maks. 500 m²); d. Veteran, Pensiunan PNS, Purnawirawan TNI/POLRI &amp; Suami/Istri/Janda/Dudanya; e. Instansi Pemerintah &amp; Pemda (tugas non-profit); f. Wakif; g. Masyarakat Hukum Adat.</td></tr>
              <tr><td style="padding:4px;text-align:center;">2.</td><td style="padding:4px;">Pendaftaran Hak Tanggungan / APHT (nilai HT s.d. Rp250.000.000,-)</td><td style="padding:4px;">Tarif Rp0,00 (nol rupiah)</td><td style="padding:4px;">Masyarakat yang termasuk dalam Program Pemerintah Bidang Perumahan Sederhana.</td></tr>
              <tr><td style="padding:4px;text-align:center;">3.</td><td style="padding:4px;">Pelayanan Informasi Pertanahan</td><td style="padding:4px;">Tarif Rp0,00 (nol rupiah)</td><td style="padding:4px;">Instansi Pemerintah dan Pemerintah Daerah dalam rangka menyusun Rencana Tata Ruang (RTR).</td></tr>
              <tr><td style="padding:4px;text-align:center;">4.</td><td style="padding:4px;">a. Pengukuran &amp; Pemetaan Batas Bidang Tanah<br/>b. Pemeriksaan Tanah Panitia A / Konstatasi<br/>c. Pendaftaran Tanah Pertama Kali</td><td style="padding:4px;">50% dari tarif PNBP</td><td style="padding:4px;">a. PNS, Prajurit TNI, Anggota POLRI &amp; Suami/Istri; b. BUMN/BUMD; c. Badan penugasan khusus dari Pemerintah; d. Badan hukum swasta pengelola/pengguna Kawasan Industri atau KEK (mis. KEK Bitung).</td></tr>
              <tr><td style="padding:4px;text-align:center;">5.</td><td style="padding:4px;">a. Pemeliharaan Data Pendaftaran Tanah<br/>b. Pelayanan Informasi Pertanahan<br/>c. Penetapan Objek P3MB / Prk.5 Tahun 1965</td><td style="padding:4px;">Tarif Rp0,00 (nol rupiah)</td><td style="padding:4px;">Instansi Pemerintah (Pasal 8 Permen 25/2016).</td></tr>
            </tbody>
          </table>
        </div>
        <p style="font-size:8.5pt;margin-top:6px;"><strong>Catatan Pasal 10 Permen 25/2016:</strong> Pengenaan tarif Rp0 atau 50% untuk Pengukuran dan Pemeriksaan Tanah tidak termasuk biaya transportasi, akomodasi, dan konsumsi petugas (dibebankan kepada wajib bayar).</p>
      </div>
    </div>
  `;
}

function renderTandaBatasMha14(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran I Permen ATR/BPN Nomor 14 Tahun 2024</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">
        SURAT PERNYATAAN PEMASANGAN TANDA BATAS DAN PERSETUJUAN PEMILIK YANG BERBATASAN<br/>(TANAH ULAYAT MASYARAKAT HUKUM ADAT)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Umur</td><td>:</td><td>${d.umur || '......'} Tahun</td></tr>
        <tr><td>NIK</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Pekerjaan / Jabatan Adat</td><td>:</td><td>${d.jabatan || d.pekerjaan || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        adalah <strong>masyarakat hukum adat</strong> (${d.namaBadanHukum || 'Kesatuan Masyarakat Hukum Adat ........................'}) yang memiliki Tanah Ulayat seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> yang terletak di Desa/Kelurahan <strong>${d.kelurahan || '....................'}</strong>, Kecamatan <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung berdasarkan <strong>${d.dasarPerolehan || 'Perda / SK Pengakuan &amp; Penetapan MHA'}</strong>.
      </p>
      <p>Dengan ini menyatakan bahwa tanah tersebut:</p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:10px;">
        <li style="margin-bottom:4px;">Telah dipasang patok/tanda batas;</li>
        <li style="margin-bottom:4px;">Terhadap patok yang dipasang tersebut tidak ada pihak yang berkeberatan;</li>
        <li style="margin-bottom:4px;">Apabila ternyata luas hasil ukur lebih kecil dari luas yang tertulis pada alas hak/akta peralihan hak/surat-surat lain dalam berkas permohonan sertipikat, kami menerima luas hasil ukuran petugas kantor pertanahan; dan</li>
        <li style="margin-bottom:4px;">Apabila luas hasil pengukuran ternyata lebih besar dari yang tertulis pada alas hak/akta peralihan hak/surat-surat lain dalam berkas permohonan sertipikat, kami tidak mengambil hak orang lain dan tidak ada perolehan lain selain bukti pemilikan tersebut di atas, apabila ada gugatan/keberatan dari pihak lain saya akan bertanggung jawab.</li>
      </ol>
      <table style="width:100%;margin-top:16px;table-layout:fixed;border-collapse:collapse;">
        <tr>
          <td style="width:55%;padding-right:12px;vertical-align:top;font-size:9.5pt;">
            <strong>Menyetujui pemilik yang berbatasan:</strong>
            <table style="width:100%;margin-top:6px;table-layout:fixed;border-collapse:collapse;font-size:9pt;">
              <tr>
                <td style="width:56%;padding:3px 4px 3px 0;vertical-align:bottom;">1. Utara: ${d.batasU || '................'}</td>
                <td style="width:44%;padding:3px 0;vertical-align:bottom;"><div style="border-bottom:1px solid #000;height:14px;"></div></td>
              </tr>
              <tr>
                <td style="padding:5px 4px 3px 0;vertical-align:bottom;">2. Timur: ${d.batasT || '................'}</td>
                <td style="padding:5px 0 3px 0;vertical-align:bottom;"><div style="border-bottom:1px solid #000;height:14px;"></div></td>
              </tr>
              <tr>
                <td style="padding:5px 4px 3px 0;vertical-align:bottom;">3. Selatan: ${d.batasS || '................'}</td>
                <td style="padding:5px 0 3px 0;vertical-align:bottom;"><div style="border-bottom:1px solid #000;height:14px;"></div></td>
              </tr>
              <tr>
                <td style="padding:5px 4px 3px 0;vertical-align:bottom;">4. Barat: ${d.batasB || '................'}</td>
                <td style="padding:5px 0 3px 0;vertical-align:bottom;"><div style="border-bottom:1px solid #000;height:14px;"></div></td>
              </tr>
            </table>
          </td>
          <td style="width:45%;padding-left:8px;vertical-align:top;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang membuat pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:8px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderSppfbtMha14(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran V Permen ATR/BPN Nomor 14 Tahun 2024</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:12px;">
        SURAT PERNYATAAN PENGUASAAN FISIK BIDANG TANAH<br/>KELOMPOK ANGGOTA MASYARAKAT HUKUM ADAT
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Ketua / Wakil Kelompok</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Umur</td><td>:</td><td>${d.nik || '........................'} / ${d.umur || '......'} Tahun</td></tr>
        <tr><td>Kelompok Anggota MHA</td><td>:</td><td><strong>${d.namaBadanHukum || 'Kelompok Anggota MHA ....................................'}</strong></td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="margin-bottom:4px;"><strong>1. Informasi Bidang Tanah Ulayat:</strong> Bahwa Kelompok Anggota MHA <strong>${d.namaBadanHukum || '........................'}</strong> telah menguasai/memiliki tanah yang terletak di:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 14px;font-size:10pt;">
        <tr><td style="width:30%;">Desa/Kelurahan &amp; Kecamatan</td><td style="width:3%;">:</td><td>Kel. ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}, Kota Bitung, Sulawesi Utara</td></tr>
        <tr><td>Status Tanah / Penggunaan</td><td>:</td><td>Tanah Ulayat / ${d.rencanaKegiatan || '....................................'} · Luas ± ${d.luas || '..........'} m&sup2;</td></tr>
        <tr><td>Sejarah &amp; Hubungan Hukum</td><td>:</td><td>${d.dasarPerolehan || 'Penguasaan turun-temurun kelompok anggota MHA sesuai hukum adat &amp; silsilah terlampir'} (sejak ${d.tahunKuasai || '........'})</td></tr>
        <tr><td>Batas-batas Tanah</td><td>:</td><td>Utara: ${d.batasU || '......'} | Timur: ${d.batasT || '......'} | Selatan: ${d.batasS || '......'} | Barat: ${d.batasB || '......'}</td></tr>
      </table>
      <ol start="2" style="text-align:justify;padding-left:22px;margin-bottom:10px;font-size:10pt;">
        <li style="margin-bottom:4px;">Bahwa bidang tanah tersebut adalah benar milik Kelompok Anggota Masyarakat Hukum Adat <strong>${d.namaBadanHukum || '........................'}</strong> bukan milik orang lain.</li>
        <li style="margin-bottom:4px;">Bahwa bidang tanah tersebut dikuasai secara fisik secara terus-menerus dan tidak ada pihak lain yang menguasainya.</li>
        <li style="margin-bottom:4px;">Penguasaan tanah dilakukan dengan iktikad baik dan secara terbuka oleh yang bersangkutan sebagai pihak yang berhak atas tanah.</li>
        <li style="margin-bottom:4px;">Bahwa data perolehan tanah tersebut dibuat sesuai data yang sebenarnya dan apabila ternyata di kemudian hari terjadi permasalahan menjadi tanggung jawab sepenuhnya pemohon dan tidak akan melibatkan Kementerian Agraria dan Tata Ruang/Badan Pertanahan Nasional.</li>
        <li style="margin-bottom:4px;">Bahwa bidang tanah tersebut tidak terdapat keberatan dari pihak lain serta tidak dalam keadaan konflik, sengketa, dan perkara, baik sengketa batas ataupun sengketa penguasaan/pemilikan.</li>
        <li style="margin-bottom:4px;">Bahwa bidang tanah tersebut tidak dalam jaminan suatu utang, baik pada bank atau pihak lain.</li>
        <li style="margin-bottom:4px;">Bahwa bidang tanah tersebut bukan aset pemerintah pusat/pemerintah daerah atau aset badan usaha milik negara/badan usaha milik daerah lainnya.</li>
        <li style="margin-bottom:4px;">Bahwa bidang tanah tersebut berada di luar kawasan hutan dan/atau di luar areal yang dihentikan perizinannya pada hutan alam primer dan lahan gambut.</li>
        <li style="margin-bottom:4px;">Bersedia untuk tidak mengurung/menutup pekarangan atau bidang tanah lain dari lalu lintas umum, akses publik, dan/atau jalan air.</li>
      </ol>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:52%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan (Wakil Kelompok MHA),<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderBlokir13(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        FORMULIR PERMOHONAN &amp; PERNYATAAN PENCATATAN BLOKIR SERTIPIKAT
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:16px;">
        (Sesuai Pasal 3, Pasal 6, dan Pasal 13 Permen ATR/BPN Nomor 13 Tahun 2017 tentang Tata Cara Blokir dan Sita)
      </div>
      <p>Kepada Yth. <strong>Kepala Kantor Pertanahan Kota Bitung</strong> di Bitung</p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama / Institusi</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong>${d.namaBadanHukum ? ' (' + d.namaBadanHukum + ')' : ''}</td></tr>
        <tr><td>NIK / Identitas</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Alamat &amp; No. HP</td><td>:</td><td>${d.alamat || '............................................................'} (${d.telepon || '-'})</td></tr>
      </table>
      <p style="text-align:justify;">Dengan ini mengajukan permohonan pencatatan blokir atas bidang tanah terdaftar sebagai berikut:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 10px 14px;">
        <tr><td style="width:32%;">Nama Pemegang Hak</td><td style="width:3%;">:</td><td>${d.pihak1Nama || d.atasNama || '............................................................'}</td></tr>
        <tr><td>Jenis &amp; Nomor Hak / NIB</td><td>:</td><td><strong>${d.jenisHak || 'HM/HGB/HP/HMSRS'} Nomor ${d.noHak || '..........'}</strong> (NIB: ${d.nib || '-'})</td></tr>
        <tr><td>Luas &amp; Letak Tanah</td><td>:</td><td>± ${d.luas || '..........'} m&sup2;, Kel. ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}, Kota Bitung</td></tr>
        <tr><td>Dasar / Hubungan Hukum</td><td>:</td><td>${d.activeSchemeLabel || 'Gugatan / Sengketa / Perbuatan Hukum'} (No. Dokumen/Perkara: ${d.noPerkara || '....................'})</td></tr>
      </table>
      <p><strong>PERNYATAAN PERSETUJUAN WAJIB (Pasal 6 angka 1 Permen ATR/BPN 13/2017):</strong></p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya menyatakan bahwa permohonan pencatatan blokir ini baru diajukan <strong>untuk pertama kalinya (maksimal 1 kali oleh 1 pemohon pada 1 objek yang sama)</strong> sesuai Pasal 3 ayat (2) huruf b Permen ATR/BPN 13/2017;</li>
        <li style="margin-bottom:6px;">Saya <strong>SETUJU DAN MENYADARI SEPENUHNYA bahwa pencatatan pemblokiran atas permohonan perorangan/badan hukum berlaku selama 30 (tiga puluh) hari kalender sejak tanggal pencatatan dan HAPUS DENGAN SENDIRINYA apabila jangka waktunya berakhir tanpa adanya perpanjangan berdasarkan penetapan atau putusan pengadilan</strong> (Pasal 6 angka 1 jo. Pasal 13 Permen ATR/BPN 13/2017);</li>
        <li style="margin-bottom:6px;">Seluruh bukti hubungan hukum yang dilampirkan adalah asli/sah dan saya bertanggung jawab penuh secara perdata maupun pidana atas kebenarannya.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemohon Pencatatan Blokir,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderFormulirPtp12(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran II Permen ATR/BPN No. 12 Tahun 2021 jo. Lampiran 2 Juknis Layanan PTP TA 2025</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">PERMOHONAN PERTIMBANGAN TEKNIS PERTANAHAN (PTP)</div>
      <p>Kepada Yth.<br/><strong>Kepala Kantor Pertanahan Kota Bitung</strong><br/>di tempat.</p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:38%;">Nama</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Nomor Induk Kependudukan (NIK)</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>NPWP</td><td>:</td><td>${d.npwp || '............................................................'}</td></tr>
        <tr><td>Nomor Induk Berusaha (NIB) *)</td><td>:</td><td>${d.nib || '- (diisi bagi Pelaku Usaha yang sudah memiliki NIB)'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>Bertindak untuk dan atas nama</td><td>:</td><td>${d.namaBadanHukum || 'Diri Sendiri'}</td></tr>
      </table>
      <p style="margin-bottom:4px;">dengan ini mengajukan permohonan <strong>Pertimbangan Teknis Pertanahan</strong> untuk kegiatan (** pilih sesuai jenis PTP):</p>
      <div style="margin-left:14px;margin-bottom:10px;">
        [ ${d.activeSchemeId && ['PTP.01', 'PTP.02', 'PTP.03'].includes(d.activeSchemeId) ? '☑' : '☐'} ] 1. Penerbitan Kesesuaian Kegiatan Pemanfaatan Ruang (PKKPR Berusaha / Nonberusaha / PSN);<br/>
        [ ${d.activeSchemeId === 'PTP.04' || String(d.jenisPermohonan).includes('Timbul') ? '☑' : '☐'} ] 2. Penegasan Status dan Rekomendasi Penguasaan Tanah Timbul; atau<br/>
        [ ${d.activeSchemeId === 'PTP.05' ? '☑' : '☐'} ] 3. Penyelenggaraan Kebijakan Penggunaan dan Pemanfaatan Tanah.
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:38%;">Rencana Kegiatan / Penggunaan Tanah</td><td style="width:3%;">:</td><td><strong>${d.rencanaKegiatan || '............................................................'}</strong></td></tr>
        <tr><td>Kode dan Nama KBLI ***)</td><td>:</td><td>${d.noDokPendukung || '- (khusus Pelaku Usaha)'}</td></tr>
        <tr><td>Letak Bidang Tanah</td><td>:</td><td>${d.lokasiTanah || '..................'}, Kel. ${d.kelurahan || '..................'}, Kec. ${d.kecamatan || '..................'}, Kota Bitung</td></tr>
        <tr><td>Luas Tanah yang Dimohon</td><td>:</td><td>± <strong>${d.luas || '..........'} m&sup2;</strong> (dilampiri Peta/Sketsa + Tabel Koordinat Sudut Bidang)</td></tr>
      </table>
      <p style="text-align:justify;">
        Demikian permohonan ini kami sampaikan, kami <strong>bertanggung jawab atas kebenaran persyaratan yang dilampirkan di atas</strong>, bersedia mendampingi petugas pada saat peninjauan lapangan (Pasal 18 Permen 12/2021), dan kami <strong>menyatakan akan mematuhi semua ketentuan dan persyaratan yang ditetapkan dalam Pertimbangan Teknis Pertanahan</strong> (termasuk pelaporan berkala kemajuan perolehan &amp; penggunaan tanah setiap 3 bulan bagi pemegang PKKPR Berusaha).
      </p>
      <table style="width:100%;margin-top:18px;">
        <tr>
          <td style="width:55%;font-size:8.5pt;vertical-align:bottom;">*) diisi bagi Pelaku Usaha yang sudah memiliki NIB OSS<br/>**) pilih salah satu kegiatan PTP<br/>***) KBLI khusus pemohon Pelaku Usaha</td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemohon,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderKepmen1339(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN PENINGKATAN HAK MENJADI HAK MILIK (RUMAH TINGGAL / RUKO / RUKAN)
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:16px;">
        (Sesuai Pasal 149–153 Permen ATR/BPN No. 18 Tahun 2021 jo. Kepmen ATR/BPN No. 1339/SK-HK.02/X/2022)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama Lengkap (WNI)</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Pekerjaan</td><td>:</td><td>${d.nik || '........................'} / ${d.pekerjaan || '........................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku pemegang hak atas bidang tanah <strong>${d.jenisHak || 'HGB / Hak Pakai'} Nomor ${d.noHak || '..........'}</strong> seluas <strong>${d.luas || '..........'} m&sup2;</strong> di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya adalah <strong>Warga Negara Indonesia (WNI)</strong> yang memenuhi syarat sebagai subjek Hak Milik;</li>
        <li style="margin-bottom:6px;">Bidang tanah tersebut nyata-nyata dipergunakan untuk <strong>rumah tinggal / rumah toko (ruko) / rumah kantor (rukan)</strong> dengan luas tidak melebihi batas ketentuan (rumah tinggal s.d. 600 m&sup2; / ruko-rukan s.d. 120 m&sup2; sesuai ketentuan Kepmen 1339/2022);</li>
        <li style="margin-bottom:6px;">Bidang tanah dikuasai secara fisik, tidak dalam keadaan sengketa/perkara, dan apabila dibebani Hak Tanggungan telah memperoleh persetujuan tertulis dari Kreditor;</li>
        <li style="margin-bottom:6px;">Apabila di kemudian hari pernyataan ini terbukti tidak benar, saya bertanggung jawab penuh secara perdata dan pidana serta bersedia Hak Milik yang diterbitkan dibatalkan oleh pejabat yang berwenang.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderSertipikatHilang59(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">SURAT PERNYATAAN SERTIPIKAT HILANG DI BAWAH SUMPAH</div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:16px;">
        (Sesuai Pasal 59 Peraturan Pemerintah Nomor 24 Tahun 1997 tentang Pendaftaran Tanah jo. Permen ATR/BPN 3/2023)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Pemegang Hak</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Umur / Agama</td><td>:</td><td>${d.nik || '........................'} / ${d.umur || '......'} Th / ${d.agama || '............'}</td></tr>
        <tr><td>Pekerjaan &amp; Alamat</td><td>:</td><td>${d.pekerjaan || '..................'} — ${d.alamat || '....................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Dengan ini menyatakan dengan sebenarnya bahwa Sertipikat Asli <strong>${d.jenisHak || 'HM/HGB/HP/HMSRS'} Nomor ${d.noHak || '..........'}</strong> (NIB: ${d.nib || '-'}) seluas <strong>${d.luas || '..........'} m&sup2;</strong> terletak di Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung telah <strong>HILANG / TERCECER</strong> dan telah dilaporkan kepada Kepolisian berdasarkan Surat Tanda Laporan Kehilangan Nomor <strong>${d.noDokPendukung || '....................................'}</strong>.
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Sertipikat tersebut benar-benar hilang bukan karena dialihkan/dijual, digadaikan, atau dijadikan jaminan utang kepada pihak mana pun;</li>
        <li style="margin-bottom:6px;">Bidang tanah tersebut tetap saya kuasai secara fisik, tanpa perubahan batas/fisik, dan tidak sedang dalam sengketa atau perkara di pengadilan;</li>
        <li style="margin-bottom:6px;">Saya bersedia <strong>mengangkat sumpah di hadapan Kepala Kantor Pertanahan Kota Bitung</strong> atau pejabat yang ditunjuk serta menanggung biaya <strong>pengumuman selama 30 (tiga puluh) hari kalender</strong> di media massa/website Kementerian sebelum Sertipikat Elektronik (Sertipikat-el) pengganti diterbitkan;</li>
        <li style="margin-bottom:6px;">Apabila di kemudian hari Sertipikat lama ditemukan kembali, saya wajib segera menyerahkannya ke Kantor Pertanahan Kota Bitung, dan bertanggung jawab penuh secara pidana maupun perdata jika pernyataan ini tidak benar.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanMerger(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">SURAT PERNYATAAN PENGGABUNGAN (MERGER) BIDANG TANAH</div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:16px;">(Sesuai Pasal 50 PP Nomor 24 Tahun 1997 jo. Pasal 42 Permen ATR/BPN Nomor 16 Tahun 2021)</div>
      <p>Yang bertanda tangan di bawah ini: <strong>${d.nama || '....................................'}</strong> (NIK: ${d.nik || '........................'}), Alamat: ${d.alamat || '....................................'}, dengan ini menyatakan mengajukan penggabungan atas bidang-bidang tanah yang <strong>berbatasan langsung dan terdaftar atas nama pemegang hak yang sama</strong> di Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung:</p>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-4" style="width:100%;border-collapse:collapse;font-size:9.5pt;">
          <thead><tr style="background:#f2f2f2;"><th style="padding:5px;width:8%;">No</th><th style="padding:5px;width:38%;">Jenis &amp; Nomor Hak</th><th style="padding:5px;width:32%;">NIB / Surat Ukur</th><th style="padding:5px;width:22%;">Luas (m&sup2;)</th></tr></thead>
          <tbody>
            <tr><td style="padding:5px;text-align:center;">1.</td><td style="padding:5px;">${d.jenisHak || 'HM/HGB/HP'} No. ${d.noHak || '............'}</td><td style="padding:5px;">${d.nib || '............'}</td><td style="padding:5px;">${d.luas || '............'}</td></tr>
            <tr><td style="padding:5px;text-align:center;">2.</td><td style="padding:5px;">............................................</td><td style="padding:5px;">........................</td><td style="padding:5px;">............</td></tr>
            <tr><td style="padding:5px;text-align:center;">3.</td><td style="padding:5px;">............................................</td><td style="padding:5px;">........................</td><td style="padding:5px;">............</td></tr>
          </tbody>
        </table>
      </div>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:5px;">Seluruh bidang tanah yang digabung berbatasan langsung, memiliki jenis hak, pemegang hak, dan sisa jangka waktu yang sama, serta tidak dibebani Hak Tanggungan/sita/blokir yang berbeda;</li>
        <li style="margin-bottom:5px;">Alasan penggabungan adalah untuk kepentingan pemanfaatan/pengelolaan tanah yang terpadu dan sesuai tata ruang;</li>
        <li style="margin-bottom:5px;">Saya menerima luas dan batas hasil pengukuran ulang/penggabungan oleh petugas Kantor Pertanahan Kota Bitung.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Pemohon,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderPernyataanGantiNama(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">SURAT PERNYATAAN PERUBAHAN NAMA PEMEGANG HAK</div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:16px;">(Sesuai PP Nomor 24 Tahun 1997 jo. Permen ATR/BPN Nomor 3 Tahun 2023 — Terbit Sertipikat-el)</div>
      <p>Yang bertanda tangan di bawah ini: <strong>${d.nama || '....................................'}</strong> (NIK: ${d.nik || '........................'}), Alamat: ${d.alamat || '....................................'}, menyatakan bahwa pemegang hak pada Sertipikat <strong>${d.jenisHak || 'HM/HGB/HP'} Nomor ${d.noHak || '..........'}</strong> di Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung:</p>
      <table style="width:96%;border-collapse:collapse;margin:8px 0 12px 14px;">
        <tr><td style="width:36%;">Nama Lama (pada Sertipikat)</td><td style="width:3%;">:</td><td>${d.pihak1Nama || '............................................................'}</td></tr>
        <tr><td>Nama Baru (Sesuai KTP / Akta)</td><td>:</td><td><strong>${d.namaBadanHukum || d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Dasar Hukum Perubahan Nama</td><td>:</td><td>Penetapan PN / Akta Perubahan BH + SK AHU / Hukum Adat Nomor: ${d.noDokPendukung || '........................'}</td></tr>
      </table>
      <p style="text-align:justify;">adalah <strong>benar satu orang / satu badan hukum yang sama</strong>. Saya bertanggung jawab penuh secara perdata dan pidana atas kebenaran pernyataan ini dan bersedia menerima penerbitan Sertipikat Elektronik (Sertipikat-el) hasil perubahan nama.</p>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:50%;text-align:center;font-size:9.5pt;">Mengetahui (khusus perubahan nama hukum adat),<br/>Kepala Desa / Lurah &amp; Camat<br/><br/><br/>( ........................................ )</td>
          <td style="width:50%;text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Yang Membuat Pernyataan,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td>
        </tr>
      </table>
    </div>
  `;
}

function renderFormulirPengaduan4(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">FORMULIR PENGADUAN LAYANAN / KASUS PERTANAHAN</div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:14px;">(Sesuai Pasal 2 &amp; Pasal 4 Permen ATR/BPN Nomor 4 Tahun 2022 tentang Pengelolaan Pengaduan Kementerian ATR/BPN)</div>
      <p>Kepada Yth. <strong>Penanggung Jawab Pengelolaan Pengaduan — Kepala Kantor Pertanahan Kota Bitung</strong></p>
      <p><strong>A. IDENTITAS PENGADU / KUASA (Pasal 4 ayat (2) huruf a-b)</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Orang / Institusi</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong>${d.namaBadanHukum ? ' / ' + d.namaBadanHukum : ''}</td></tr>
        <tr><td>NIK</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Alamat Lengkap</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>No. Telepon / WhatsApp</td><td>:</td><td>${d.telepon || '............................................................'}</td></tr>
      </table>
      <p><strong>B. KATEGORI &amp; OBJEK PENGADUAN</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Kategori Pengaduan</td><td style="width:3%;">:</td><td><strong>${d.activeSchemeLabel || 'Pengaduan Layanan / Kasus Pertanahan'}</strong></td></tr>
        <tr><td>Objek Hak / Letak Tanah</td><td>:</td><td>${d.jenisHak || 'HM/HGB/HP/Tanah'} No. ${d.noHak || '..........'}, Kel. ${d.kelurahan || '................'}, Kec. ${d.kecamatan || '................'}, Kota Bitung</td></tr>
        <tr><td>Hubungan Hukum Pengadu</td><td>:</td><td>${d.dasarPerolehan || 'Pemegang Hak / Ahli Waris / Pihak Berkepentingan (lampirkan bukti)'}</td></tr>
      </table>
      <p><strong>C. URAIAN SINGKAT KRONOLOGIS PENGADUAN / KASUS (Pasal 4 ayat (2) huruf c &amp; ayat (3))</strong></p>
      <div style="border:1px solid #000;min-height:85pt;padding:8px;margin-bottom:10px;font-size:9.5pt;">
        <em>(Tuliskan kronologis kejadian/permasalahan, nomor berkas terkait, serta tuntutan/harapan tindak lanjut secara jelas dan lengkap. Untuk Kasus Pertanahan wajib melampirkan bukti penguasaan/kepemilikan tanah &amp; data pendukung objek sengketa/konflik.)</em>
      </div>
      <div style="font-size:8.5pt;border:1px dashed #555;padding:6px;margin-bottom:10px;">
        <strong>Kanal Pengaduan Resmi Kementerian ATR/BPN (Pasal 4 ayat (1)):</strong> Loket Tatap Muka · WA Hotline <strong>0811-1068-0000</strong> · Email <strong>surat@atrbpn.go.id</strong> · SP4N-LAPOR! (<strong>lapor.go.id</strong>) · Whistleblowing System (WBS).
      </div>
      <table style="width:100%;margin-top:14px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Pengadu / Kuasa,<br/><br/><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderNazhirSementaraTora(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran 10 Petunjuk Pelaksanaan Redistribusi Tanah TA 2025/2026</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">SURAT PENUNJUKAN DAN PERNYATAAN NAZHIR SEMENTARA TANAH WAKAF (TORA)</div>
      <p>Kami yang bertanda tangan di bawah ini:</p>
      <p style="margin-bottom:4px;"><strong>1. PIHAK PERTAMA (Kepala Desa/Lurah / Tokoh Masyarakat / Wakif):</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;">
        <tr><td style="width:30%;">Nama / Jabatan</td><td style="width:3%;">:</td><td>${d.pihak1Nama || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>Kel. ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}, Kota Bitung</td></tr>
      </table>
      <p style="margin-bottom:4px;"><strong>2. PIHAK KEDUA (Calon Nazhir Sementara):</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:30%;">Nama</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Agama</td><td>:</td><td>${d.nik || '........................'} / ${d.agama || 'Islam'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Menyatakan bahwa sebidang tanah objek Redistribusi Tanah (TORA) yang dipergunakan sebagai tempat peribadatan / fasilitas umum / fasilitas sosial di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, luas ± <strong>${d.luas || '..........'} m&sup2;</strong> (Batas: U: ${d.batasU || '...'}, T: ${d.batasT || '...'}, S: ${d.batasS || '...'}, B: ${d.batasB || '...'}), sebagai tanah wakaf yang belum memiliki Nazhir tetap dikukuhkan. Dengan ini PIHAK PERTAMA menunjuk PIHAK KEDUA sebagai <strong>Nazhir Sementara</strong> untuk pengurusan sertipikasi tanah wakaf TORA, dan PIHAK KEDUA menyatakan bidang tanah tidak dalam konflik/sengketa/perkara, tidak dalam sita, dan tidak sedang dijaminkan.
      </p>
      <table style="width:100%;margin-top:22px;text-align:center;">
        <tr>
          <td style="width:50%;">PIHAK PERTAMA,<br/><br/><br/><br/><strong>(${d.pihak1Nama || '....................................'})</strong></td>
          <td style="width:50%;">Bitung, ${d.tanggal || '............................ 2026'}<br/>PIHAK KEDUA (Nazhir Sementara),<br/><div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;margin:4px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '....................................'})</strong></td>
        </tr>
      </table>
    </div>
  `;
}

function renderPermohonanLsdLamp6(d: TemplateData): string {
  const isBerusaha = Boolean(d.dynState?.cond_lsd_berusaha);
  const berusahaRows = isBerusaha
    ? `
        <tr>
          <td>Nomor Induk Berusaha (NIB OSS) **)</td>
          <td>:</td>
          <td><strong>${valOrDots(d.raw?.nib || d.raw?.npwp)}</strong></td>
        </tr>
        <tr>
          <td>Kode dan Nama KBLI **)</td>
          <td>:</td>
          <td><strong>${valOrDots(d.raw?.penggunaan || d.raw?.noDokPendukung)}</strong></td>
        </tr>`
    : '';
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran VI Permen ATR/BPN Nomor 2 Tahun 2024 jo. Perpres Nomor 4 Tahun 2026</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">PERMOHONAN REKOMENDASI PERUBAHAN PENGGUNAAN TANAH<br/>PADA LAHAN SAWAH YANG DILINDUNGI (LSD)</div>
      <p>Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>c.q. Direktur Jenderal Pengendalian dan Penertiban Tanah dan Ruang<br/>di Tempat</p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:38%;">Nama</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Nomor Induk Kependudukan (NIK)</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>${berusahaRows}
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>Bertindak untuk dan atas nama</td><td>:</td><td>${d.namaBadanHukum || 'Diri Sendiri / Instansi'}</td></tr>
      </table>
      <p style="text-align:justify;">Dengan ini mengajukan permohonan <strong>Rekomendasi Perubahan Penggunaan Tanah pada Lahan Sawah yang Dilindungi (LSD)</strong> dengan keterangan sebagai berikut:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 10px 12px;">
        <tr><td style="width:40%;">1. Letak Tanah — Jalan, Nomor, RT/RW</td><td style="width:3%;">:</td><td>${d.lokasiTanah || '........................................................'}</td></tr>
        <tr><td>&nbsp;&nbsp;&nbsp;&nbsp;Desa/Kelurahan &amp; Kecamatan</td><td>:</td><td>Kel. ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}</td></tr>
        <tr><td>&nbsp;&nbsp;&nbsp;&nbsp;Kabupaten/Kota &amp; Provinsi</td><td>:</td><td>Kota Bitung, Provinsi Sulawesi Utara</td></tr>
        <tr><td>2. Luas Tanah yang Dimohon</td><td>:</td><td>± <strong>${d.luas || '..........'} m&sup2;</strong></td></tr>
        <tr><td>3. Status / Penguasaan Tanah</td><td>:</td><td>${d.jenisHak || 'HM/HGB/HP/Tanah Negara'} No. ${d.noHak || '..........'} (${d.dasarPerolehan || 'Alas hak terlampir'})</td></tr>
        <tr><td>4. Penggunaan Tanah Saat Ini</td><td>:</td><td>${d.rencanaKegiatan || 'Lahan Sawah / ....................................'}</td></tr>
        <tr><td>5. Rencana Kegiatan / Pemanfaatan</td><td>:</td><td><strong>${d.rencanaKegiatan || '........................................................'}</strong></td></tr>
      </table>
      <p style="margin-bottom:4px;">Sebagai kelengkapan permohonan sesuai Pasal 13 Permen ATR/BPN Nomor 2 Tahun 2024 jo. Perpres Nomor 4 Tahun 2026, bersama ini kami lampirkan:</p>
      <ol style="padding-left:22px;margin:0 0 10px 0;font-size:9.5pt;">
        <li>Surat pernyataan komitmen pembangunan dalam jangka waktu paling lama 3 (tiga) tahun;</li>
        <li>Peta atau sketsa lokasi yang dimohon (beserta koordinat/poligon);</li>
        <li>Bukti pemilikan tanah dan/atau penguasaan tanah;</li>
        <li>Keterangan rencana penggunaan tanah dan pemanfaatan tanah;</li>
        <li>Salinan KTP, NPWP, Akta Pendirian &amp; Pengesahan Badan Hukum (bila BH), KKPR/bukti permohonan KKPR (bila ada), serta dokumen alokasi APBN/APBD &amp; Penetapan Lokasi (khusus Instansi Pemerintah)${isBerusaha ? ', serta <strong>NIB OSS dan Kode/Nama KBLI (Kegiatan Berusaha — Pasal 13 ayat (5) Permen 2/2024)</strong>' : ' atau NIB &amp; KBLI (khusus kegiatan berusaha)'}.</li>
      </ol>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:55%;font-size:8.5pt;vertical-align:bottom;">${isBerusaha ? '**) Wajib diisi untuk permohonan berkaitan dengan Kegiatan Berusaha sesuai Pasal 13 ayat (5) Permen ATR/BPN No. 2 Tahun 2024 jo. Perpres No. 4 Tahun 2026.' : 'Catatan: Centang syarat khusus Kegiatan Berusaha bila permohonan terkait usaha (OSS/KBLI).'}</td>
          <td style="text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Pemohon,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td>
        </tr>
      </table>
    </div>
  `;
}

function renderBphtbTerutangTora(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Juklak Kegiatan Redistribusi Tanah TA 2025/2026 (Direktorat Landreform)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">SURAT PERNYATAAN BPHTB TERUTANG<br/>(PENERIMA HAK REDISTRIBUSI TANAH / TORA)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama Penerima Hak</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Pekerjaan</td><td>:</td><td>${d.nik || '........................'} / ${d.pekerjaan || '........................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku subjek penerima Hak Milik melalui kegiatan Redistribusi Tanah (TORA) atas bidang tanah seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> (NIB: ${d.nib || '................'}) terletak di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya pada saat pendaftaran hak ini <strong>belum mampu membayar lunas Bea Perolehan Hak atas Tanah dan Bangunan (BPHTB)</strong> yang terutang sesuai ketentuan peraturan perundang-undangan;</li>
        <li style="margin-bottom:6px;">Saya <strong>bersedia dan sanggup melunasi BPHTB terutang</strong> kepada Pemerintah Daerah Kota Bitung pada saat melaksanakan perbuatan hukum peralihan/pembebanan hak atau sesuai ketentuan peraturan perpajakan daerah, serta menerima pencatatan status BPHTB Terutang pada Buku Tanah dan Sertipikat Elektronik (Sertipikat-el);</li>
        <li style="margin-bottom:6px;">Saya mematuhi ketentuan <strong>larangan pengalihan Hak Atas Tanah hasil Redistribusi Tanah</strong> sebagaimana tercantum dalam Surat Keputusan Redistribusi Tanah dan kolom Batasan pada Buku Tanah/Sertipikat.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Yang Membuat Pernyataan,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderPernyataanPerairan198(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 198 ayat (2) Permen ATR/BPN Nomor 18 Tahun 2021 jo. SE Menteri ATR/BPN Nomor HT.03/757/VI/2022</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">SURAT PERNYATAAN PENGUASAAN DAN PEMANFAATAN WILAYAH PERAIRAN<br/>SECARA TURUN-TEMURUN (&ge; 20 TAHUN) &amp; KESESUAIAN KKPRL</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Lengkap</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Umur</td><td>:</td><td>${d.nik || '........................'} / ${d.umur || '......'} Tahun</td></tr>
        <tr><td>Pekerjaan &amp; Alamat</td><td>:</td><td>${d.pekerjaan || '..................'} — ${d.alamat || '....................................'}</td></tr>
        <tr><td>No. &amp; Tgl KKPRL / Izin Ruang Laut (KKP)</td><td>:</td><td><strong>${d.noKkprl || '............................................................'}</strong></td></tr>
        <tr><td>Kesesuaian Zonasi Wilayah Perairan</td><td>:</td><td>${d.penggunaan || 'Permukiman / Pemanfaatan Ruang Laut sesuai RZWP3K / RTRL'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan Hak Atas Tanah pada Wilayah Perairan seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> terletak di ${d.lokasiTanah || 'Pesisir / Perairan ..................'}, Kel./Desa <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya dan para pendahulu saya <strong>telah tinggal, menetap, menguasai, dan memanfaatkan bidang pada Wilayah Perairan tersebut secara turun-temurun selama 20 (dua puluh) tahun atau lebih secara berturut-turut</strong> (sejak tahun <strong>${d.tahunKuasai || '........'}</strong>);</li>
        <li style="margin-bottom:6px;">Penguasaan dan pemanfaatan tersebut dilakukan dengan iktikad baik, telah sesuai dengan <strong>Kesesuaian Kegiatan Pemanfaatan Ruang Laut (KKPRL) / Izin Pemanfaatan Ruang Laut dari Kementerian Kelautan dan Perikanan</strong> Nomor <strong>${d.noKkprl || '................................'}</strong> (apabila dipersyaratkan sesuai SE Menteri ATR/BPN Nomor HT.03/757/VI/2022), sesuai zonasi wilayah perairan (RZWP3K/RTRL), tidak berada pada zona inti konservasi laut, tidak mengganggu alur pelayaran umum / kepentingan umum, serta tidak dalam sengketa/perkara;</li>
        <li style="margin-bottom:6px;">Saya bertanggung jawab penuh secara perdata maupun pidana apabila pernyataan ini terbukti tidak benar.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Yang Membuat Pernyataan,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderPersetujuanToraBbtLamp3(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran 3 Juklak Penetapan TORA Tahun 2026 (Dibuat Individual per Bidang — Dilarang Kolektif)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">SURAT PERNYATAAN PERSETUJUAN CALON SUBJEK REFORMA AGRARIA<br/>(PEMBERIAN HAK BERJANGKA WAKTU DI ATAS HPL BADAN BANK TANAH)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama Lengkap</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Pekerjaan</td><td>:</td><td>${d.nik || '........................'} / ${d.pekerjaan || '........................'}</td></tr>
        <tr><td>Alamat Domisili</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku calon Subjek Reforma Agraria (TORA) Tahun 2026 atas <strong>1 (satu) bidang tanah individual</strong> seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> (NIB: ${d.nib || '................'}) terletak di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, dengan ini menyatakan dengan penuh kesadaran bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya telah menerima sosialisasi utuh dan <strong>SETUJU sebagai calon Subjek Reforma Agraria melalui mekanisme pemberian Hak Atas Tanah berjangka waktu (Hak Pakai / HGB) di atas Hak Pengelolaan (HPL) Badan Bank Tanah</strong>;</li>
        <li style="margin-bottom:6px;">Saya bersedia menandatangani Perjanjian Pemanfaatan Tanah dengan Badan Bank Tanah serta mematuhi larangan pengalihan, pemisahan, pemecahan, dan penggabungan tanpa persetujuan pemegang HPL dan larangan pengalihan kurang dari 10 (sepuluh) tahun;</li>
        <li style="margin-bottom:6px;">Saya sanggup mengusahakan secara aktif, memelihara tanah dan kesuburannya, serta tunduk pada ketentuan peraturan perundang-undangan Reforma Agraria.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Calon Subjek Reforma Agraria (Individual),<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderPelepasanPengadaanLxiii(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Angka LXIII Lampiran, Pasal 130 ayat (3), &amp; Pasal 132 ayat (1) huruf b Permen ATR/BPN Nomor 19 Tahun 2021 jo. PP Nomor 39 Tahun 2023</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">SURAT PERNYATAAN PELEPASAN / PENYERAHAN HAK ATAS TANAH<br/>DAN TANGGUNG JAWAB MUTLAK (OBJEK PENGADAAN TANAH KEPENTINGAN UMUM)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama Pihak yang Berhak</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Umur</td><td>:</td><td>${d.nik || '........................'} / ${d.umur || '......'} Tahun</td></tr>
        <tr><td>Pekerjaan &amp; Alamat</td><td>:</td><td>${d.pekerjaan || '..................'} — ${d.alamat || '....................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku pemilik / pihak yang menguasai / pemegang hak <strong>${d.jenisHak || 'HM/HGB/HP'} Nomor ${d.noHak || '..........'}</strong> atas Objek Pengadaan Tanah berupa sebidang tanah seluas <strong>${d.luas || '..........'} m&sup2;</strong> (NIB/NIS: ${d.nib || '................'}) beserta bangunan/tanaman/benda berkaitan dengan tanah, terletak di Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, Provinsi Sulawesi Utara, dengan ini menyatakan:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Bahwa saya telah <strong>melepaskan / menyerahkan Hak Atas Tanah dan/atau bangunan, tanaman, serta benda-benda lain yang berkaitan dengan tanah tersebut kepada Negara</strong> dalam rangka Pengadaan Tanah bagi Pembangunan untuk Kepentingan Umum bersamaan dengan penerimaan Ganti Kerugian;</li>
        <li style="margin-bottom:6px;">Bahwa sejak pelepasan hak ini dilaksanakan di hadapan Kepala Kantor Pertanahan Kota Bitung / pejabat yang ditunjuk, hubungan hukum saya dengan objek tanah menjadi hapus, sertipikat/alat bukti asli diserahkan untuk dicatat hapusnya hak, dan tanah menjadi Tanah Negara (Pasal 134 Permen 19/2021);</li>
        <li style="margin-bottom:6px;"><strong>Pernyataan Tanggung Jawab Mutlak (Pasal 132 ayat (1) huruf b):</strong> Saya bertanggung jawab mutlak secara perdata maupun pidana atas kebenaran dan keabsahan seluruh bukti penguasaan/kepemilikan Objek Pengadaan Tanah yang diserahkan.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:50%;text-align:center;">Dihadapan,<br/>Kepala Kantor Pertanahan Kota Bitung / Pejabat Ditunjuk<br/><br/><br/>( ........................................ )</td>
          <td style="width:50%;text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Pihak yang Berhak,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td>
        </tr>
      </table>
    </div>
  `;
}

function renderKeberatanZnt2026(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 56–60 Permen ATR/BPN Nomor 3 Tahun 2026 tentang Penilaian Tanah jo. Bab VI.3 Juknis ZNT TA 2026</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">SURAT PERMOHONAN PENGADUAN KEBERATAN INFORMASI NILAI TANAH (PETA ZNT)</div>
      <p>Kepada Yth.<br/><strong>Kepala Kantor Pertanahan Kota Bitung</strong><br/>di – <strong>Bitung</strong></p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:38%;">Nama Pengadu / Institusi</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong>${d.namaBadanHukum ? ' (' + d.namaBadanHukum + ')' : ''}</td></tr>
        <tr><td>NIK / Identitas &amp; No. HP</td><td>:</td><td>${d.nik || '........................'} / ${d.telepon || '........................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>No. Berkas Layanan Informasi Nilai Tanah</td><td>:</td><td><strong>${d.noDokPendukung || '............................................................'}</strong></td></tr>
      </table>
      <p style="text-align:justify;">
        Dengan ini mengajukan <strong>Pengaduan Keberatan atas Informasi Nilai Tanah (Peta ZNT Kota Bitung — atribut NILAIZN)</strong> terhadap bidang tanah <strong>${d.jenisHak || 'HM/HGB/HP'} Nomor ${d.noHak || '..........'}</strong> (NIB: ${d.nib || '-'}) seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung.
      </p>
      <p style="margin-bottom:4px;">Sebagai kelengkapan wajib sesuai <strong>Pasal 58 ayat (1) Permen ATR/BPN Nomor 3 Tahun 2026</strong>, bersama ini kami lampirkan:</p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:10px;font-size:9.5pt;">
        <li>Surat permohonan tertulis kepada Kepala Kantor Pertanahan Kota Bitung;</li>
        <li>Salinan identitas diri pengadu / akta pendirian badan hukum / badan usaha / lembaga tidak berbadan hukum / yang dikuasakannya;</li>
        <li>Salinan sertipikat hak atas tanah atau bukti penguasaan lainnya;</li>
        <li>Nomor berkas layanan informasi Nilai Tanah;</li>
        <li>Kutipan Nilai Tanah / Kutipan ZNT objek yang diajukan keberatan;</li>
        <li>Bukti transaksi jual beli; dan/atau</li>
        <li>Bukti lainnya yang menerangkan Nilai Tanah wajar di lapangan (beserta pemetaan sederhana lokasi bidang).</li>
      </ol>
      <div style="font-size:8.5pt;border:1px dashed #555;padding:6px;margin-bottom:10px;">
        <strong>Catatan Prosedur (Pasal 59–60 Permen ATR/BPN 3/2026):</strong> Pengaduan Informasi Nilai Tanah ditangani secara periodik setiap 3 bulan sekali (Jan–Mar, Apr–Jun, Jul–Sep, Okt–Des; berkas masuk setelah tgl 15 akhir periode diproses periode berikutnya) melalui tahapan: Pengkajian Pengaduan → Gelar Awal di Kantah → Usulan Penyelesaian ke Kepala Kanwil BPN Prov. Sulut → Rekomendasi Perbaikan Peta Nilai Tanah → SK Perubahan Pemanfaatan Peta Nilai Tanah.
      </div>
      <table style="width:100%;margin-top:16px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Pengadu / Pemohon,<br/><br/><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderFormulirPpid32(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran III Permen ATR/BPN No. 32 Tahun 2021 (PPID) jo. Permen ATR/BPN No. 3 Tahun 2025</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">FORMULIR PERMOHONAN INFORMASI PUBLIK / INFORMASI TATA RUANG</div>
      <p>Kepada Yth.<br/><strong>Pejabat Pengelola Informasi dan Dokumentasi (PPID) — Kantor Pertanahan Kota Bitung</strong><br/>di Bitung</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Pemohon / Badan Hukum</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong>${d.namaBadanHukum ? ' (' + d.namaBadanHukum + ')' : ''}</td></tr>
        <tr><td>NIK / No. Pengesahan BH</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Pekerjaan &amp; Alamat</td><td>:</td><td>${d.pekerjaan || '..................'} — ${d.alamat || '....................................'}</td></tr>
        <tr><td>No. Telepon / WhatsApp</td><td>:</td><td>${d.telepon || '............................................................'}</td></tr>
        <tr><td>Rincian Informasi yang Dibutuhkan</td><td>:</td><td><strong>${d.activeSchemeLabel || d.jenisPermohonan}</strong> (Lokasi/Objek: Kel. ${d.kelurahan || '..........'}, Kec. ${d.kecamatan || '..........'}, No. Hak/Objek: ${d.noHak || '-'})</td></tr>
        <tr><td>Tujuan Penggunaan Informasi</td><td>:</td><td>${d.rencanaKegiatan || '............................................................'}</td></tr>
        <tr><td>Cara Memperoleh / Salinan</td><td>:</td><td>[ ☑ ] Softcopy / Elektronik &nbsp;&nbsp; [ ☐ ] Hardcopy / Cetak</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.5pt;">
        <strong>Pernyataan Pemohon (Pasal 22 ayat (5) Permen ATR/BPN 32/2021):</strong> Saya menyatakan bahwa informasi yang dimohonkan akan digunakan sesuai tujuan di atas, melampirkan bukti identitas diri / pengesahan badan hukum (serta bukti penguasaan/kepemilikan tanah apabila terkait bidang tanah), dan <strong>bersedia diminta pertanggungjawaban secara hukum apabila informasi tersebut disalahgunakan</strong>.
      </p>
      <div style="font-size:8.5pt;border:1px dashed #555;padding:6px;margin-bottom:10px;">
        <strong>Hak Pemohon Informasi (Lampiran III Permen 32/2021 &amp; Permen 3/2025):</strong><br/>
        • Jawaban tertulis PPID maks. <strong>10 Hari Kerja</strong> (dapat diperpanjang <strong>1 × 7 Hari Kerja</strong>); khusus Penyediaan Informasi Bidang Tata Ruang SLA <strong>12 Hari Kerja</strong>.<br/>
        • Keberatan kepada Atasan PPID maks. <strong>30 Hari Kerja</strong> (tanggapan tertulis maks. 30 HK); permohonan penyelesaian sengketa ke Komisi Informasi maks. <strong>14 Hari Kerja</strong>.
      </div>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:50%;text-align:center;">Petugas Pelayanan Informasi / PPID,<br/><br/><br/>( ........................................ )</td>
          <td style="width:50%;text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Pemohon Informasi,<br/><br/><br/><strong>(${d.nama || '........................................'})</strong></td>
        </tr>
      </table>
    </div>
  `;
}

function renderDaftarPengeluaranRiilTak(d: TemplateData): string {
  const ts = d.takSnapshot || {};
  const modeLabelMap: Record<string, string> = {
    dalam_kota_le8: 'Dalam Kota Bitung (≤ 8 Jam)',
    dalam_kota_gt8: 'Dalam Kota Bitung (> 8 Jam)',
    luar_kota_mdo_btg: 'Luar Kota Manado ↔ Bitung',
    medan_khusus: 'Pulau Lembeh / Medan Laut-Khusus (At Cost)',
  };
  const jalur = modeLabelMap[ts.mode] || 'Dalam Kota Bitung / Medan Peninjauan';
  const petugas = ts.petugas || '2';
  const hari = ts.hari || '1';
  const malam = ts.malam || '0';
  const fmt = (n: unknown) =>
    typeof n === 'number' && n > 0
      ? 'Rp ' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
      : 'Rp ........................';
  const totalTxt = typeof ts.total === 'number' && ts.total > 0 ? fmt(ts.total) : 'Rp ........................';

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Acuan Lampiran IX PMK 113/PMK.05/2012 jo. Pasal 36D PMK 119/2023 · Pasal 21 PP 128/2015</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">DAFTAR PENGELUARAN RIIL BIAYA LAPANGAN (TAK)</div>
      <div style="text-align:center;font-size:9pt;font-style:italic;margin-bottom:12px;">(Transportasi, Akomodasi, dan Konsumsi — <strong>Bukan PNBP</strong> · Pembanding SBM TA 2026: PMK 32/2025)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:10pt;">
        <tr><td style="width:34%;">Nama Pelaksana Tugas / Petugas</td><td style="width:3%;">:</td><td>....................................................................</td></tr>
        <tr><td>NIP / Jabatan</td><td>:</td><td>....................................................................</td></tr>
        <tr><td>No. Surat Tugas / Berkas Layanan</td><td>:</td><td>${d.noDokPendukung || '............................................'} (${d.jenisPermohonan})</td></tr>
        <tr><td>Pemohon / Wajib Bayar</td><td>:</td><td><strong>${d.nama || '............................................'}</strong></td></tr>
        <tr><td>Lokasi Bidang &amp; Koordinat Geotagging</td><td>:</td><td>Kel. ${d.kelurahan || '..................'}, Kec. ${d.kecamatan || '..................'}, Kota Bitung (Lat/Lon: ........................)</td></tr>
        <tr><td>Jalur · Petugas · Durasi</td><td>:</td><td>${jalur} · ${petugas} orang · ${hari} hari (${malam} malam inap)</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.5pt;margin-bottom:6px;">
        Menyatakan dengan sesungguhnya bahwa biaya Transportasi, Akomodasi, dan Konsumsi (TAK) di bawah ini adalah pengeluaran riil lapangan di luar tarif PNBP (Pasal 21 PP 128/2015) yang <em>tidak disediakan langsung dalam bentuk natura oleh pemohon</em> dan/atau tidak dapat diperoleh bukti pengeluaran formalnya (sesuai prinsip Pasal 34 ayat (3) PMK 113/2012 jo. Pasal 36D PMK 119/2023):
      </p>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-4" style="width:100%;border-collapse:collapse;font-size:9.5pt;">
          <thead>
            <tr style="background:#f0f0f0;">
              <th style="width:7%;text-align:center;">No.</th>
              <th style="width:41%;text-align:left;">Uraian Komponen TAK</th>
              <th style="width:24%;text-align:right;">Acuan / Biaya Riil</th>
              <th style="width:28%;text-align:left;">Bukti / Keterangan</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="text-align:center;">1.</td><td>Transportasi (PP / Sewa / Perahu Laut)</td><td style="text-align:right;">${fmt(ts.transpor)}</td><td>Kuitansi / Nota / Tanpa Nota*</td></tr>
            <tr><td style="text-align:center;">2.</td><td>Uang Harian Lapangan (makan, transpor lokal, saku)</td><td style="text-align:right;">${fmt(ts.uangHarian)}</td><td>PMK 32/2025 (bila &gt;8 jam / luar kota)</td></tr>
            <tr><td style="text-align:center;">3.</td><td>Akomodasi / Penginapan (Riil hotel / 30% tanpa hotel)</td><td style="text-align:right;">${fmt(ts.penginapan)}</td><td>Bill hotel / Lumpsum 30%</td></tr>
            <tr><td style="text-align:center;">4.</td><td>Konsumsi Rapat / Sidang Panitia (jika ada)</td><td style="text-align:right;">${fmt(ts.konsumsiRapat)}</td><td>Nota makan/kudapan</td></tr>
            <tr style="font-weight:bold;background:#fafafa;"><td colspan="2" style="text-align:right;">TOTAL PEMBANDING / BIAYA RIIL</td><td style="text-align:right;">${totalTxt}</td><td>Nominal diminta: ${fmt(ts.diminta)}</td></tr>
          </tbody>
        </table>
      </div>
      <p style="text-align:justify;font-size:9pt;margin-bottom:10px;">
        <strong>Pernyataan Akuntabilitas (merujuk Pasal 36 PMK 113/2012):</strong> Kami tidak melakukan pemalsuan dokumen, penggelembungan harga (<em>mark up</em>), maupun pembebanan ganda atas biaya yang sudah dibiayai DIPA/APBN atau disediakan langsung oleh pemohon. Apabila terdapat indikasi pungutan tidak wajar di luar ketentuan, pemohon berhak melaporkan melalui WA Pengaduan ATR/BPN <strong>0811-1068-0000</strong>, SP4N-LAPOR! (<strong>lapor.go.id</strong>), atau WBS.
      </p>
      <table style="width:100%;margin-top:16px;text-align:center;font-size:9.5pt;">
        <tr>
          <td style="width:50%;">Mengetahui / Pemohon,<br/><br/><br/><br/><strong>(${d.nama || '........................................'})</strong></td>
          <td style="width:50%;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Pelaksana Tugas Lapangan,<br/><br/><br/><strong>(........................................)</strong><br/>NIP. ..................................</td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanTutupBerkasUkur(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Surat Dirjen SPPR No. B/UK.01.01/40-300.14/III/2026 tanggal 3 Maret 2026 (Layanan Pengukuran Terjadwal)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">SURAT PERNYATAAN PENUTUPAN BERKAS PERMOHONAN<br/>DAN TIDAK MENUNTUT PENGEMBALIAN PNBP</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama Pemohon</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / No. KTP</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>No. Telepon (WA) / E-mail</td><td>:</td><td>${d.telepon || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan pengukuran bidang tanah pada Kantor Pertanahan Kota Bitung (Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, luas ± <strong>${d.luas || '..........'} m&sup2;</strong>, NIB/Alas Hak: ${d.nib || d.noHak || '................'}), dengan ini menyatakan bahwa saya <strong>setuju berkas permohonan ditutup dan tidak menuntut pengembalian biaya PNBP</strong> yang telah disetor, apabila:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;font-size:10pt;">
        <li style="margin-bottom:5px;"><strong>Pengukuran tidak dapat dilaksanakan</strong> karena: (a) batas fisik tidak jelas / patok hilang; (b) pemohon dan/atau saksi batas tidak hadir pada waktu yang telah dipilih; (c) lokasi sulit/tidak dapat dijangkau atau terkendala cuaca/keamanan; (d) terdapat sengketa atau tumpang tindih hak/klaim; dan/atau (e) tanah dalam sita atau perkara pengadilan, serta status hukum tanah belum jelas (antara lain tanah ulayat/adat, kawasan hutan, atau kawasan lain yang diatur peraturan perundang-undangan);</li>
        <li style="margin-bottom:5px;">Setelah dilakukan pengolahan, <strong>Peta Bidang Tanah (PBT) tidak dapat terbit</strong> karena bidang tanah berada dalam kawasan hutan atau aset negara sesuai ketentuan peraturan perundang-undangan; dan/atau</li>
        <li style="margin-bottom:5px;"><strong>Peta Bidang Tanah dinyatakan batal dengan sendirinya</strong> apabila di kemudian hari diketahui bahwa tanah yang dimohonkan tumpang tindih dengan bidang lain yang telah terdaftar, tanah negara, atau aset Pemerintah, BUMN, maupun BUMD sesuai ketentuan peraturan perundang-undangan.</li>
      </ol>
      <p style="text-align:justify;">Demikian Surat Pernyataan ini saya buat dengan sebenarnya, tanpa paksaan dari pihak mana pun, untuk dipergunakan sebagai kelengkapan Layanan Pengukuran Terjadwal.</p>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Pemohon,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderPernyataanKurangBayarBphtb(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">SEB Menteri ATR/BPN No. 16/SE-HR.01/VIII/2026 &amp; Mendagri No. 900.1.13.1/5782/SJ (Angka 9 &amp; 10)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">SURAT PERNYATAAN KESEDIAAN MEMBAYAR<br/>KEKURANGAN BAYAR BEA PEROLEHAN HAK ATAS TANAH DAN BANGUNAN (BPHTB)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama Wajib Pajak / Pemohon</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / No. KTP</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>No. Telepon / WhatsApp</td><td>:</td><td>${d.telepon || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan layanan <strong>${d.jenisPermohonan}</strong> atas bidang tanah <strong>${d.jenisHak || 'HM/HGB/HP/HMSRS'} Nomor ${d.noHak || '..........'}</strong> (NIB: ${d.nib || '-'}), luas ± <strong>${d.luas || '..........'} m&sup2;</strong>, terletak di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, Kota Bitung, dengan hasil penelitian SSPD BPHTB / BPHTB Nihil yang belum terverifikasi, saya menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya <strong>bersedia membayar lunas setiap kekurangan bayar BPHTB</strong> apabila berdasarkan hasil penelitian/verifikasi Pemerintah Kota Bitung diterbitkan Surat Tagihan Pajak Daerah (STPD) atau Surat Ketetapan Pajak Daerah Kurang Bayar (SKPDKB) sesuai ketentuan peraturan perundang-undangan;</li>
        <li style="margin-bottom:6px;">Saya memahami bahwa selama status verifikasi BPHTB belum selesai, Kantor Pertanahan Kota Bitung melakukan <strong>pembekuan sementara terhadap permohonan layanan pertanahan selanjutnya</strong> atas bidang tanah dimaksud (dan dilakukan pemantauan bersama apabila belum selesai dalam 90 hari kalender sejak pencatatan);</li>
        <li style="margin-bottom:6px;">Khusus kategori <strong>BPHTB Nihil</strong>, saya telah mengajukan permohonan surat keterangan bukan objek BPHTB kepada Kepala Daerah dan melampirkan tanda terima permohonannya;</li>
        <li style="margin-bottom:6px;">Proses penagihan kurang bayar BPHTB sepenuhnya menjadi kewenangan Pemerintah Daerah, dan saya membebaskan Kantor Pertanahan Kota Bitung dari segala tuntutan akibat keterlambatan/ketidakbenaran pelaporan nilai transaksi.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">Bitung, ${d.tanggal || '............................ 2026'}<br/>Wajib Pajak / Pemohon,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

// --- UPGRADE v3.0.0: 14 NEW SPECIALIZED COMPANION TEMPLATES ---

function renderDaftarPerolehan18(d: TemplateData): string {
  const lokasiParts = [d.kelurahan, d.kecamatan, d.kabKota, d.provinsi].filter(Boolean);
  const lokasiText = lokasiParts.length
    ? lokasiParts.join(', ')
    : 'Kel. ................, Kec. ................, Kota Bitung, Provinsi Sulawesi Utara';
  const rowsHtml = [1, 2, 3, 4, 5, 6]
    .map((num) => {
      if (num === 1) {
        return `
          <tr>
            <td style="text-align:center;">1</td>
            <td>${valOrDots(d.raw?.pihakLain || d.raw?.nama, '............')}</td>
            <td>${valOrDots(d.raw?.jenisHak, 'TN / Adat / Hak')}</td>
            <td>${valOrDots(d.raw?.kel, '..........')}</td>
            <td>${valOrDots(d.raw?.kec, '..........')}</td>
            <td>${d.kabKota || 'Kota Bitung'}</td>
            <td>${d.provinsi || 'Sulawesi Utara'}</td>
            <td style="text-align:right;">${valOrDots(d.raw?.luas, '......')}</td>
            <td style="text-align:right;">${valOrDots(d.raw?.luas, '......')}</td>
            <td style="text-align:right;">......</td>
            <td>${valOrDots(d.raw?.dasarPerolehan || d.raw?.noDokPendukung, '..................')}</td>
          </tr>`;
      }
      return `
          <tr style="height:24px;">
            <td style="text-align:center;">${num}</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
          </tr>`;
    })
    .join('');

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran I.A Peraturan Menteri ATR/Kepala BPN Nomor 18 Tahun 2021 (Pasal 18 ayat (1))</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">DAFTAR PEROLEHAN TANAH</div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">(Lampiran I.A Permen ATR/Kepala BPN Nomor 18 Tahun 2021 — Perolehan &gt; 5 Bidang)</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.5pt;">
        <tr><td style="width:22%;">Nama Pemohon / Badan Hukum</td><td style="width:2%;">:</td><td><strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong></td></tr>
        <tr><td>NPWP / NIK</td><td>:</td><td>${valOrDots(d.raw?.npwp || d.raw?.nik)}</td></tr>
        <tr><td>Lokasi Permohonan</td><td>:</td><td>${lokasiText}</td></tr>
      </table>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-11" style="width:100%;border-collapse:collapse;font-size:8.5pt;">
          <thead>
            <tr style="background:#f0f0f0;text-align:center;">
              <th style="width:4%;">1.<br/>No.</th>
              <th style="width:13%;">2. Nama Pemilik / Yang Melepaskan Hak</th>
              <th style="width:11%;">3. Status Tanah (TN / Adat / Hak / Lainnya)</th>
              <th style="width:8%;">4. Desa / Kel.</th>
              <th style="width:7.5%;">5. Kec.</th>
              <th style="width:8%;">6. Kab. / Kota</th>
              <th style="width:7.5%;">7. Provinsi</th>
              <th style="width:7.5%;">8. Luas Alas Hak (m&sup2;/ha)</th>
              <th style="width:7.5%;">9. Luas Pelepasan (m&sup2;/ha)</th>
              <th style="width:8.5%;">10. Luas Ukur Kadastral (m&sup2;/ha)</th>
              <th style="width:17.5%;">11. Dasar Perolehan Tanah / Pelepasan Hak (Tgl, No., Pejabat)</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr style="font-weight:bold;background:#fafafa;">
              <td colspan="7" style="text-align:right;">JUMLAH TOTAL LUAS PEROLEHAN</td>
              <td style="text-align:right;">${d.luas || '......'}</td>
              <td style="text-align:right;">......</td>
              <td style="text-align:right;">......</td>
              <td>Total ...... bidang</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div style="font-size:8.5pt;border:1px dashed #666;padding:6px 8px;margin-bottom:12px;">
        <strong>Catatan Lampiran I.A:</strong>
        <ul style="margin:3px 0 0 16px;padding:0;">
          <li>Lampiran ini wajib disertai <strong>Peta Perolehan Tanah berskala</strong> yang menunjukkan letak seluruh bidang tanah yang dimohon.</li>
          <li>Total luas perolehan dijumlahkan pada baris <strong>JUMLAH</strong> di bagian bawah tabel (tambahkan lembar lanjutan bila bidang lebih dari 6).</li>
        </ul>
      </div>
      <table style="width:100%;margin-top:14px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemohon / Kuasa,<br/><br/><br/><br/>
            <strong>(${valOrDots(d.raw?.namaBH || d.raw?.nama, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPelepasanHakIxf(d: TemplateData): string {
  const lokasiFull = [
    d.lokasiTanah || '........................',
    d.kelurahan ? `Kel. ${d.kelurahan}` : 'Kel. ............',
    d.kecamatan ? `Kec. ${d.kecamatan}` : 'Kec. ............',
    d.kabKota || 'Kota Bitung',
    d.provinsi || 'Provinsi Sulawesi Utara',
  ].join(', ');

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran IX.F Permen ATR/BPN Nomor 18 Tahun 2021 jo. Pasal 20 ayat (1) huruf b Permen 5/2025 jo. 9/2025</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERNYATAAN PELEPASAN HAK ATAS TANAH / HAK PENGELOLAAN *)
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Format Resmi Lampiran IX.F Permen ATR/Kepala BPN Nomor 18 Tahun 2021)
      </div>
      <p style="text-align:justify;">
        Yang bertanda tangan di bawah ini <strong>${valOrDots(d.raw?.nama)}</strong>, bertempat tinggal di ${valOrDots(d.raw?.alamat)}, dalam hal ini bertindak untuk dan atas nama <strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong>, dengan ini menyatakan melepaskan Hak Pengelolaan / Hak Milik / Hak Guna Usaha / Hak Guna Bangunan / Hak Pakai *) kepada Negara dengan keterangan sebagai berikut:
      </p>
      <p style="margin:8px 0 4px 0;"><strong>A. MENGENAI DIRI PEMOHON</strong></p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 12px;">
        <tr><td style="width:36%;">1. Nama Lengkap / Badan Hukum</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong></td></tr>
        <tr><td>2. NIK / Akta Pendirian</td><td>:</td><td>${valOrDots(d.raw?.nik || d.raw?.noDokPendukung)}</td></tr>
        <tr><td>3. Pekerjaan / Jabatan</td><td>:</td><td>${valOrDots(d.raw?.jabatan || d.raw?.pekerjaan)}</td></tr>
        <tr><td>4. Alamat / Domisili</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
      </table>
      <p style="margin:8px 0 4px 0;"><strong>B. MENGENAI TANAHNYA</strong></p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 12px;">
        <tr><td style="width:36%;">1. Letak Tanah</td><td style="width:3%;">:</td><td>${lokasiFull}</td></tr>
        <tr><td>2. Luas / Nomor Hak / NIB</td><td>:</td><td>± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong> / No. Hak: <strong>${valOrDots(d.raw?.noHak, '............')}</strong> / NIB: ${valOrDots(d.raw?.nib, '............')}</td></tr>
        <tr><td>3. Status Tanah</td><td>:</td><td>${valOrDots(d.raw?.jenisHak, 'Hak Milik / HGB / HGU / Hak Pakai / HPL')}</td></tr>
        <tr><td>4. Penggunaan Sekarang</td><td>:</td><td>${valOrDots(d.raw?.penggunaan)}</td></tr>
        <tr><td>5. Rencana Penggunaan</td><td>:</td><td>${valOrDots(d.raw?.penggunaan)}</td></tr>
      </table>
      <p style="margin:8px 0 4px 0;"><strong>C. ALASAN PEMOHON MELEPASKAN HAK</strong></p>
      <ol style="text-align:justify;padding-left:24px;margin:0 0 10px 0;">
        <li style="margin-bottom:4px;">Untuk diproses perubahan / pemberian hak baru sesuai ketentuan peraturan perundang-undangan (antara lain Pasal 183 ayat (4) Permen ATR/BPN 18/2021 atau Pasal 20 ayat (1) huruf b Permen ATR/BPN 5/2025 jo. Permen ATR/BPN 9/2025);</li>
        <li style="margin-bottom:4px;">........................................................................................................................;</li>
        <li style="margin-bottom:4px;">........................................................................................................................</li>
      </ol>
      <p style="text-align:justify;">
        Demikian surat pernyataan pelepasan hak ini dibuat dengan sebenarnya di atas meterai cukup untuk dipergunakan sebagaimana mestinya. Apabila sertipikat asli tidak dapat diserahkan, pemohon bersedia mengikuti pengumuman 30 (tiga puluh) hari kalender sesuai ketentuan.
      </p>
      <p style="font-size:8.5pt;font-style:italic;margin-top:4px;">*) Coret yang tidak perlu.</p>
      <table style="width:100%;margin-top:18px;text-align:center;">
        <tr>
          <td style="width:50%;vertical-align:top;">
            Mengetahui,<br/>
            Pejabat yang Berwenang /<br/>Kepala Kantor Pertanahan Kota Bitung,<br/><br/><br/><br/>
            <strong>(........................................)</strong><br/>
            NIP. ..................................
          </td>
          <td style="width:50%;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemohon / Yang Melepaskan Hak,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderUbahPoligonPtp20(d: TemplateData): string {
  const lokasiDimohon = [
    d.lokasiTanah || '........................',
    d.kelurahan ? `Kel. ${d.kelurahan}` : 'Kel. ............',
    d.kecamatan ? `Kec. ${d.kecamatan}` : 'Kec. ............',
  ].join(', ');

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran 20 Juknis Layanan Pertimbangan Teknis Pertanahan (PTP) TA 2025/2026</div>
      <div style="border:1px dashed #888;padding:6px;text-align:center;font-size:8.5pt;color:#444;margin-bottom:10px;">
        <strong>KOP SURAT PERUSAHAAN / PEMOHON</strong> (apabila Pemohon Badan Hukum)
      </div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERMOHONAN PERUBAHAN DATA POLIGON PERMOHONAN PTP
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">
        (Format Resmi Lampiran 20 Juknis Layanan Pertimbangan Teknis Pertanahan TA 2025/2026)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr>
          <td style="width:55%;vertical-align:top;">
            Hal : <strong>Permohonan Perubahan Data Poligon Permohonan PTP</strong>
          </td>
          <td style="width:45%;text-align:right;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}
          </td>
        </tr>
      </table>
      <p style="margin-bottom:10px;">
        Yth. <strong>Kepala Kantor Pertanahan Kota Bitung</strong><br/>
        di Tempat
      </p>
      <p style="text-align:justify;">
        Sehubungan dengan telah dilaksanakannya peninjauan lapangan pada hari ............ tanggal ............ bulan ............ tahun ............ terhadap permohonan Pertimbangan Teknis Pertanahan (PTP) dalam rangka penerbitan PKKPR Kegiatan Berusaha dengan keterangan di bawah ini:
      </p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 10px 12px;">
        <tr><td style="width:42%;">1. Nomor Berkas</td><td style="width:3%;">:</td><td>${valOrDots(d.raw?.noDokPendukung)}</td></tr>
        <tr><td>2. Lokasi Proyek ID (OSS / GISTARU)</td><td>:</td><td>........................................</td></tr>
        <tr><td>3. Lokasi yang Dimohon (Jalan/RT/RW, Desa/Kel., Kec.)</td><td>:</td><td>${lokasiDimohon}</td></tr>
        <tr><td>4. Luas Tanah yang Dimohon (OSS-RBA &amp; GISTARU-KKPR)</td><td>:</td><td>± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong></td></tr>
        <tr><td>5. KBLI (Kode dan Nama KBLI)</td><td>:</td><td>${valOrDots(d.raw?.penggunaan)}</td></tr>
      </table>
      <p style="margin-bottom:4px;">Maka saya yang bertanda tangan di bawah ini:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 10px 12px;">
        <tr><td style="width:42%;">1. Nama</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>2. Nomor Induk Kependudukan (NIK)</td><td>:</td><td>${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>3. Bertindak untuk dan atas nama</td><td>:</td><td>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</td></tr>
        <tr><td>4. Nomor Induk Berusaha (NIB)</td><td>:</td><td>${valOrDots(d.raw?.nib || d.raw?.npwp)}</td></tr>
        <tr><td>5. Alamat</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
      </table>
      <p style="text-align:justify;">
        menyampaikan permohonan perubahan data poligon permohonan PTP agar disesuaikan dengan ........................................ (contoh: Peta Bidang Tanah Terdaftar Nomor <strong>${valOrDots(d.raw?.noHak, '............')}</strong> / hasil pengukuran lapang). Dalam hal terjadi penambahan luas poligon akibat selisih luas permohonan, maka kami <strong>bersedia melakukan pembayaran atas kekurangan Penerimaan Negara Bukan Pajak (PNBP)</strong>.
      </p>
      <div style="font-size:8.5pt;border:1px dashed #666;padding:6px 8px;margin:10px 0;">
        <strong>Catatan:</strong> Tanggal surat permohonan disesuaikan dengan tanggal peninjauan lapangan dan akan ditindaklanjuti dengan <em>Berita Acara Perubahan Data Poligon Permohonan PTP (Lampiran 21)</em>.
      </div>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Pemohon,<br/><br/><br/><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong><br/>
            <span style="font-size:9pt;">${d.jabatan || 'Pemohon / Jabatan'}</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderKesediaanRrrSempadan(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Juklak Kegiatan Redistribusi Tanah Tahun 2026 (hal. 61 &amp; 68–69)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERNYATAAN KESEDIAAN MEMATUHI KETENTUAN RRR<br/>
        (RIGHT, RESTRICTION, AND RESPONSIBILITY) KAWASAN LINDUNG SEMPADAN
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">
        (Juklak Kegiatan Redistribusi Tanah Tahun 2026 — Kawasan Sempadan Pantai / Sungai / Danau-Waduk)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;">
        <tr><td style="width:32%;">Nama</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>NIK / Umur</td><td>:</td><td>${valOrDots(d.raw?.nik, '........................')} / ${valOrDots(d.raw?.umur, '......')} Tahun</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${valOrDots(d.raw?.pekerjaan)}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
      </table>
      <p style="text-align:justify;margin-bottom:6px;">
        Selaku calon penerima Hak Pakai Perorangan Berjangka Waktu melalui kegiatan Redistribusi Tanah (TORA) atas bidang tanah pada kawasan lindung sempadan yang terletak di ${valOrDots(d.raw?.letak, '........................')}, Kel. <strong>${valOrDots(d.raw?.kel, '....................')}</strong>, Kec. <strong>${valOrDots(d.raw?.kec, '....................')}</strong>, Kota Bitung, luas ± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong>, penggunaan saat ini: ${valOrDots(d.raw?.penggunaan, '..................')}, dengan ini menyatakan dengan sesungguhnya bersedia mematuhi seluruh ketentuan pembatasan dan kewajiban (<em>Right, Restriction, and Responsibility</em> / RRR) sebagai berikut:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin:0 0 10px 0;font-size:9.8pt;">
        <li style="margin-bottom:4px;">Dilarang mendirikan bangunan yang mengurangi fungsi konservasi tanggul, fungsi konservasi sempadan, atau fungsi konservasi lainnya;</li>
        <li style="margin-bottom:4px;">Penggunaan dan pemanfaatan tanah di kawasan lindung tidak boleh mengganggu fungsi alam, tidak mengubah bentang alam dan ekosistem alami;</li>
        <li style="margin-bottom:4px;">Dilarang merusak sumber daya alam dan kelestarian kemampuan lingkungan hidup;</li>
        <li style="margin-bottom:4px;">Wajib memelihara tanah, termasuk menambah kesuburannya dan mencegah kerusakannya serta menjaga kelestarian lingkungan hidup;</li>
        <li style="margin-bottom:4px;">Wajib menjaga fungsi konservasi sempadan badan air atau fungsi konservasi lainnya;</li>
        <li style="margin-bottom:4px;">Penggunaan dan pemanfaatan tanah di kawasan lindung harus sesuai dengan fungsi kawasan dalam Rencana Tata Ruang Wilayah (RTRW/RDTR);</li>
        <li style="margin-bottom:4px;">Mematuhi ketentuan lain sesuai peraturan perundang-undangan serta menyadari bahwa Hak Pakai Perorangan Berjangka Waktu yang diberikan <strong>DAPAT DIBATALKAN</strong> apabila pemegang hak melanggar ketentuan dan/atau larangan RRR tersebut di atas.</li>
      </ol>
      <p style="text-align:justify;">Demikian Surat Pernyataan ini saya buat dengan sebenarnya tanpa paksaan dari pihak mana pun untuk dipergunakan sebagai kelengkapan berkas Redistribusi Tanah.</p>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPersetujuanKrediturHt(d: TemplateData): string {
  const sid = String(d.activeServiceId || '');
  const isPeralihan = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].includes(sid);
  const isPecahGabung = ['s9', 's10', 's11'].includes(sid);

  const modeSubtitle = isPeralihan
    ? '(Pasal 104A Permen ATR/BPN Nomor 16 Tahun 2021 — Peralihan Hak atas Objek yang Dibebani Hak Tanggungan)'
    : isPecahGabung
    ? '(Pasal 48–50 PP Nomor 24 Tahun 1997 — Pemecahan / Pemisahan / Penggabungan Bidang Tanah Terbebani HT)'
    : '(Permen ATR/BPN Nomor 18 Tahun 2021 & Perkaban Nomor 1 Tahun 2010 — Peningkatan / Perpanjangan / Pembaruan Hak Terbebani HT)';

  const modeStatement = isPeralihan
    ? `menyatakan <strong>MENYETUJUI</strong> pelaksanaan <strong>${d.jenisPermohonan}</strong> atas objek jaminan tersebut di atas sebelum pembuatan Akta PPAT, dengan ketentuan bahwa sesuai <strong>Pasal 104A ayat (3) Permen ATR/BPN Nomor 16 Tahun 2021</strong>, Hak Tanggungan tersebut <strong>tetap melekat dan mengikuti objek Hak Atas Tanah / HMSRS yang dialihkan</strong> serta diketahui dan disetujui oleh Penerima Peralihan Hak.`
    : isPecahGabung
    ? `menyatakan <strong>MENYETUJUI</strong> pelaksanaan <strong>${d.jenisPermohonan}</strong> atas bidang tanah jaminan tersebut di atas sesuai Pasal 48–50 PP Nomor 24 Tahun 1997, dengan ketentuan pembebanan Hak Tanggungan tetap berlaku dan tercatat pada bidang-bidang hasil pemecahan/pemisahan/penggabungan sesuai kesepakatan kredit.`
    : `menyatakan <strong>MENYETUJUI</strong> permohonan <strong>${d.jenisPermohonan}</strong> atas bidang tanah jaminan tersebut di atas, agar Hak Tanggungan <strong>tetap dipertahankan dan melekat</strong> pada hak atas tanah hasil peningkatan/perpanjangan/pembaruan hak, serta menyetujui pencatatan perubahan luas apabila dilakukan pengukuran ulang oleh Kantor Pertanahan.`;

  const rightSignTitle = isPeralihan
    ? 'Diketahui oleh,<br/>Penerima Peralihan Hak / Debitur,'
    : 'Diketahui oleh,<br/>Debitur / Pemegang Hak,';

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Draft Persetujuan Tertulis Pemegang HT — Pasal 104A Permen 16/2021 · Pasal 48–50 PP 24/1997</div>
      <div style="border:1px dashed #888;padding:6px;text-align:center;font-size:8.5pt;color:#444;margin-bottom:10px;">
        <strong>KOP SURAT BANK / KREDITUR PEMEGANG HAK TANGGUNGAN</strong>
      </div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERSETUJUAN TERTULIS PEMEGANG HAK TANGGUNGAN (KREDITUR)
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">${modeSubtitle}</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Kreditur / Bank Pemegang HT</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.pihakLain, '............................................................')}</strong></td></tr>
        <tr><td>Jabatan / Pejabat Berwenang</td><td>:</td><td>............................................................</td></tr>
        <tr><td>Alamat Kantor Kreditur</td><td>:</td><td>............................................................</td></tr>
      </table>
      <p style="margin-bottom:4px;">Selaku Pemegang Hak Tanggungan berdasarkan:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 10px 12px;">
        <tr><td style="width:36%;">Nomor Sertipikat Hak Tanggungan (SHT)</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.noDokPendukung)}</strong></td></tr>
        <tr><td>Nama Debitur / Pemegang Hak</td><td>:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>Jenis &amp; Nomor Hak Objek HT</td><td>:</td><td><strong>${valOrDots(d.raw?.jenisHak, 'HM/HGB/HP/HMSRS')} No. ${valOrDots(d.raw?.noHak, '..........')}</strong> (NIB: ${valOrDots(d.raw?.nib, '-')})</td></tr>
        <tr><td>Luas &amp; Lokasi Bidang Tanah</td><td>:</td><td>± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong> — ${valOrDots(d.raw?.letak, '..................')}, Kel. ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
      </table>
      <p style="text-align:justify;">Dengan ini ${modeStatement}</p>
      <p style="text-align:justify;">Demikian Surat Persetujuan Tertulis ini dibuat dengan sebenarnya untuk dipergunakan sebagai kelengkapan persyaratan pada Kantor Pertanahan Kota Bitung.</p>
      <table style="width:100%;margin-top:20px;text-align:center;">
        <tr>
          <td style="width:50%;vertical-align:top;">
            ${rightSignTitle}<br/><br/><br/><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong>
          </td>
          <td style="width:50%;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemegang Hak Tanggungan / Kreditur,<br/>
            <span style="font-size:8.5pt;font-style:italic;">(Cap Bank / Kreditur &amp; Tanda Tangan)</span><br/><br/><br/>
            <strong>(${valOrDots(d.raw?.pihakLain, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPersetujuanRoyaParsial(d: TemplateData): string {
  const rowsHtml = [1, 2, 3, 4]
    .map((n) => {
      if (n === 1) {
        return `
          <tr>
            <td style="text-align:center;">1</td>
            <td>${valOrDots(d.raw?.jenisHak, 'HM/HGB/HMSRS')} No. ${valOrDots(d.raw?.noHak, '..........')}</td>
            <td>${valOrDots(d.raw?.nib, '..................')}</td>
            <td style="text-align:right;">${valOrDots(d.raw?.luas, '......')}</td>
            <td>Dihapus dari HT (Roya Parsial)</td>
          </tr>`;
      }
      return `
          <tr style="height:24px;">
            <td style="text-align:center;">${n}</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
          </tr>`;
    })
    .join('');

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 2 ayat (2) UU No. 4 Tahun 1996 (UUHT) jo. Juknis PMNA/KBPN No. 3/1997 Buku III</div>
      <div style="border:1px dashed #888;padding:6px;text-align:center;font-size:8.5pt;color:#444;margin-bottom:10px;">
        <strong>KOP SURAT BANK / KREDITUR PEMEGANG HAK TANGGUNGAN</strong>
      </div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERSETUJUAN ROYA PARSIAL<br/>(PENGHAPUSAN SEBAGIAN OBJEK HAK TANGGUNGAN)
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">
        (Pasal 2 ayat (2) UU No. 4 Tahun 1996 tentang Hak Tanggungan jo. Juknis PMNA 3/1997 Buku III)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Kreditur / Bank Pemegang HT</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.pihakLain)}</strong></td></tr>
        <tr><td>Nama Debitur / Pemegang Hak</td><td>:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>Nomor &amp; Peringkat SHT</td><td>:</td><td><strong>${valOrDots(d.raw?.noDokPendukung)}</strong></td></tr>
        <tr><td>Sertipikat Induk / Objek Utama</td><td>:</td><td>${valOrDots(d.raw?.jenisHak, 'HM/HGB/HP')} No. ${valOrDots(d.raw?.noHak, '..........')} (Kel. ${valOrDots(d.raw?.kel, '........')}, Kec. ${valOrDots(d.raw?.kec, '........')})</td></tr>
      </table>
      <p style="margin-bottom:6px;"><strong>Daftar Bidang / Unit yang Dihapus dari Pembebanan Hak Tanggungan:</strong></p>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-5" style="width:100%;border-collapse:collapse;font-size:9pt;">
          <thead>
            <tr style="background:#f0f0f0;text-align:center;">
              <th style="width:7%;">No.</th>
              <th style="width:28%;">Jenis &amp; Nomor Hak</th>
              <th style="width:20%;">Nomor SU / NIB</th>
              <th style="width:14%;">Luas (m&sup2;)</th>
              <th style="width:31%;">Keterangan Status Penghapusan HT</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <ol style="text-align:justify;padding-left:22px;margin:0 0 12px 0;font-size:9.8pt;">
        <li style="margin-bottom:5px;">Menyatakan bahwa berdasarkan pelunasan sebagian utang yang dijamin, Kreditur menyetujui penghapusan (<strong>Roya Parsial</strong>) Hak Tanggungan atas bidang/unit sebagaimana tercantum dalam tabel di atas, sedangkan sisa objek lainnya tetap terikat sebagai jaminan Hak Tanggungan.</li>
        <li style="margin-bottom:5px;">Tarif PNBP pencatatan Roya Parsial mengacu PP No. 128 Tahun 2015 (<strong>Rp50.000 per Sertipikat Hak Tanggungan</strong>).</li>
      </ol>
      <table style="width:100%;margin-top:18px;">
        <tr>
          <td style="width:50%;"></td>
          <td style="width:50%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemegang Hak Tanggungan / Kreditur,<br/>
            <span style="font-size:8.5pt;font-style:italic;">(Cap &amp; TTD Pejabat Berwenang)</span><br/><br/><br/>
            <strong>(${valOrDots(d.raw?.pihakLain, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderAktaPembagianWaris111(d: TemplateData): string {
  const s1 = d.saksi1 || parseWitness('');
  const s2 = d.saksi2 || parseWitness('');
  const rowsHtml = [1, 2, 3, 4]
    .map((n) => {
      if (n === 1) {
        return `
          <tr>
            <td style="text-align:center;">1</td>
            <td><strong>${valOrDots(d.raw?.nama, '........................')}</strong></td>
            <td>${valOrDots(d.raw?.nik, '..................')}</td>
            <td>Ahli Waris / Penerima</td>
            <td style="text-align:center;">1. ..........</td>
          </tr>`;
      }
      return `
          <tr style="height:26px;">
            <td style="text-align:center;">${n}</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td style="text-align:center;">${n}. ..........</td>
          </tr>`;
    })
    .join('');

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 111 ayat (2)–(5) Permen ATR/Kepala BPN Nomor 16 Tahun 2021</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        AKTA PEMBAGIAN WARIS DI BAWAH TANGAN
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Pasal 111 ayat (2)–(5) Permen ATR/Kepala BPN Nomor 16 Tahun 2021)
      </div>
      <p style="text-align:justify;">
        Pada hari ini ................ tanggal <strong>${d.tanggal || '............................ 2026'}</strong>, kami para ahli waris yang sah dari almarhum/almarhumah <strong>${valOrDots(d.raw?.pihakLain, '....................................')}</strong> (Pewaris), sepakat melakukan pembagian harta warisan berupa sebidang tanah Sertipikat <strong>${valOrDots(d.raw?.jenisHak, 'HM/HGB/HP')} Nomor ${valOrDots(d.raw?.noHak, '..........')}</strong>, NIB <strong>${valOrDots(d.raw?.nib, '............')}</strong>, seluas ± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong>, terletak di ${valOrDots(d.raw?.letak, '........................')}, Kel. <strong>${valOrDots(d.raw?.kel, '....................')}</strong>, Kec. <strong>${valOrDots(d.raw?.kec, '....................')}</strong>, Kota Bitung.
      </p>
      <p style="margin-bottom:5px;"><strong>Daftar Para Ahli Waris yang Menyepakati Pembagian:</strong></p>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-5" style="width:100%;border-collapse:collapse;font-size:9pt;">
          <thead>
            <tr style="background:#f0f0f0;text-align:center;">
              <th style="width:7%;">No.</th>
              <th style="width:30%;">Nama Ahli Waris</th>
              <th style="width:23%;">NIK</th>
              <th style="width:22%;">Hubungan dengan Pewaris</th>
              <th style="width:18%;">Tanda Tangan</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <ol style="text-align:justify;padding-left:22px;margin:0 0 12px 0;">
        <li style="margin-bottom:5px;">Seluruh ahli waris sepakat bahwa bidang tanah tersebut di atas jatuh dan diserahkan sepenuhnya kepada 1 (satu) penerima warisan tertentu atas nama <strong>${valOrDots(d.raw?.nama)}</strong> (NIK: ${valOrDots(d.raw?.nik)}) untuk didaftarkan peralihan haknya pada Kantor Pertanahan Kota Bitung.</li>
        <li style="margin-bottom:5px;">Kesepakatan ini dibuat dengan sadar tanpa paksaan pihak mana pun dan kami bertanggung jawab penuh secara perdata dan pidana.</li>
      </ol>
      <table style="width:100%;margin-top:16px;text-align:center;font-size:9.5pt;">
        <tr>
          <td style="width:34%;vertical-align:top;">
            Saksi 1,<br/><br/><br/><br/>
            <strong>(${esc(s1.nama)})</strong><br/>
            <span style="font-size:8.5pt;">${esc(s1.pekerjaan)}</span>
          </td>
          <td style="width:33%;vertical-align:top;">
            Saksi 2,<br/><br/><br/><br/>
            <strong>(${esc(s2.nama)})</strong><br/>
            <span style="font-size:8.5pt;">${esc(s2.pekerjaan)}</span>
          </td>
          <td style="width:33%;vertical-align:top;">
            Penerima Warisan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;margin:5px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '............................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanAhliWaris111(d: TemplateData): string {
  const s1 = d.saksi1 || parseWitness('');
  const s2 = d.saksi2 || parseWitness('');
  const rowsHtml = [1, 2, 3, 4]
    .map((n) => {
      if (n === 1) {
        return `
          <tr>
            <td style="text-align:center;">1</td>
            <td><strong>${valOrDots(d.raw?.nama, '....................')}</strong></td>
            <td>${valOrDots(d.raw?.nik, '..................')}</td>
            <td>Ahli Waris</td>
            <td>${valOrDots(d.raw?.alamat, '..................')}</td>
            <td style="text-align:center;">1. ......</td>
          </tr>`;
      }
      return `
          <tr style="height:24px;">
            <td style="text-align:center;">${n}</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td>&nbsp;</td>
            <td style="text-align:center;">${n}. ......</td>
          </tr>`;
    })
    .join('');

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 111 ayat (1) huruf c angka 4 Permen ATR/BPN 16/2021 jo. Pasal 150 &amp; 154–155 Permen 18/2021</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERNYATAAN AHLI WARIS
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">
        (Dibuat di Bawah Tangan dengan 2 Saksi, Diketahui Lurah/Kepala Desa &amp; Dikuatkan Camat Tempat Tinggal Pewaris)
      </div>
      <p style="text-align:justify;">
        Kami yang bertanda tangan di bawah ini adalah para ahli waris yang sah dari almarhum/almarhumah <strong>${valOrDots(d.raw?.pihakLain, '....................................')}</strong> yang telah meninggal dunia pada tanggal ................ sebagaimana Surat Keterangan Kematian Nomor <strong>${valOrDots(d.raw?.noDokPendukung, '........................')}</strong>, bertempat tinggal terakhir di ${valOrDots(d.raw?.alamat)}.
      </p>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-6" style="width:100%;border-collapse:collapse;font-size:8.5pt;">
          <thead>
            <tr style="background:#f0f0f0;text-align:center;">
              <th style="width:6%;">No.</th>
              <th style="width:21%;">Nama Ahli Waris</th>
              <th style="width:22%;">Tempat/Tgl Lahir &amp; NIK</th>
              <th style="width:14%;">Status Hubungan</th>
              <th style="width:24%;">Alamat</th>
              <th style="width:13%;">TTD</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <ol style="text-align:justify;padding-left:22px;margin:0 0 10px 0;font-size:9.5pt;">
        <li style="margin-bottom:4px;">Bahwa selain nama-nama tersebut di atas tidak ada lagi ahli waris lain dari almarhum/almarhumah.</li>
        <li style="margin-bottom:4px;">Surat pernyataan ini dibuat untuk keperluan pendaftaran peralihan hak karena pewarisan / peningkatan hak sekaligus balik nama ahli waris atas bidang tanah <strong>${valOrDots(d.raw?.jenisHak, 'HGB/HP/HM')} Nomor ${valOrDots(d.raw?.noHak, '..........')}</strong> seluas ± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong> di ${valOrDots(d.raw?.letak, '..................')}, Kel. ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung.</li>
        <li style="margin-bottom:4px;">Apabila di kemudian hari pernyataan ini tidak benar, kami bertanggung jawab penuh secara hukum tanpa melibatkan aparat Kelurahan/Kecamatan maupun Kantor Pertanahan.</li>
      </ol>
      <table style="width:100%;margin-top:12px;text-align:center;font-size:9pt;">
        <tr>
          <td style="width:33%;vertical-align:top;">
            Saksi 1,<br/><br/><br/>
            <strong>(${esc(s1.nama)})</strong>
          </td>
          <td style="width:33%;vertical-align:top;">
            Saksi 2,<br/><br/><br/>
            <strong>(${esc(s2.nama)})</strong>
          </td>
          <td style="width:34%;vertical-align:top;">
            Bitung, ${d.tanggal || '.................... 2026'}<br/>
            Para Ahli Waris,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:3px 8px;font-size:7.5pt;margin:4px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '........................')})</strong>
          </td>
        </tr>
      </table>
      <table style="width:100%;margin-top:16px;text-align:center;font-size:9pt;">
        <tr>
          <td style="width:50%;vertical-align:top;">
            Mengetahui,<br/>
            Kepala Desa / Lurah ${valOrDots(d.raw?.kel, '................')},<br/><br/><br/>
            <strong>(....................................)</strong><br/>
            NIP. ..................................
          </td>
          <td style="width:50%;vertical-align:top;">
            Menguatkan,<br/>
            Camat ${valOrDots(d.raw?.kec, '................')},<br/><br/><br/>
            <strong>(....................................)</strong><br/>
            NIP. ..................................
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPemberitahuanPersetujuanHpl(d: TemplateData): string {
  const sid = String(d.activeServiceId || '');
  const isLelang = sid === 's7';
  const isPerpanjangan = ['s29', 's30', 's31', 's32', 's33', 's34'].includes(sid);
  const isWakaf = sid === 's13b';

  const title = isLelang
    ? 'SURAT PEMBERITAHUAN PELAKSANAAN LELANG KEPADA PEMEGANG HPL'
    : isPerpanjangan
    ? 'SURAT PERMOHONAN REKOMENDASI PERPANJANGAN / PEMBARUAN HAK DI ATAS HPL'
    : isWakaf
    ? 'SURAT PERMOHONAN IZIN TERTULIS / PELEPASAN PEMEGANG HPL ATAU HAK MILIK UNTUK WAKAF'
    : 'SURAT PERMOHONAN PERSETUJUAN / REKOMENDASI PEMEGANG HAK PENGELOLAAN (HPL)';

  const subtitle = isLelang
    ? '(Pasal 49 ayat (2) Permen ATR/BPN Nomor 18 Tahun 2021 — Peralihan karena Lelang Cukup Pemberitahuan)'
    : isPerpanjangan
    ? '(Pasal 125 ayat (2) huruf c & Pasal 49 Permen ATR/BPN Nomor 18 Tahun 2021)'
    : isWakaf
    ? '(Pasal 3 ayat (3) & Pasal 9 Permen ATR/BPN Nomor 2 Tahun 2017 — Wakaf di Atas HPL / HM)'
    : '(Pasal 49 ayat (1) & (3) Permen ATR/BPN Nomor 18 Tahun 2021 — Rekomendasi Tanpa Tarif/UWT/Biaya Lainnya)';

  const bodyHtml = isLelang
    ? `<p style="text-align:justify;">Bersama ini kami menyampaikan <strong>Pemberitahuan Pelaksanaan Lelang</strong> atas bidang Hak Atas Tanah di atas Hak Pengelolaan (HPL) tersebut di atas sebagai pemenuhan ketentuan <strong>Pasal 49 ayat (2) Permen ATR/BPN Nomor 18 Tahun 2021</strong>, bahwa peralihan hak atas tanah di atas HPL karena lelang cukup diberitahukan kepada Pemegang HPL dan tidak memerlukan persetujuan.</p>`
    : isPerpanjangan
    ? `<p style="text-align:justify;">Sehubungan dengan akan/telah berakhirnya jangka waktu hak atas bidang tanah tersebut di atas, kami mohon kiranya Pemegang HPL berkenan menerbitkan <strong>Surat Rekomendasi Perpanjangan / Pembaruan Hak</strong>. Khusus untuk Hak Pakai di atas HPL, mohon dicantumkan keterangan bahwa pemanfaatan tanah dan/atau bangunan telah terlaksana seluruhnya sesuai <strong>Pasal 125 ayat (2) huruf c Permen ATR/BPN Nomor 18 Tahun 2021</strong>.</p>`
    : isWakaf
    ? `<p style="text-align:justify;">Sehubungan dengan rencana perwakafan bidang tanah di atas HPL / Hak Milik tersebut untuk kepentingan ibadah/sosial selama-lamanya, kami mohon kiranya Pemegang HPL / Pemegang Hak Milik berkenan menerbitkan <strong>Surat Izin Tertulis / Pelepasan Hak</strong> sesuai <strong>Pasal 3 ayat (3) dan Pasal 9 Permen ATR/BPN Nomor 2 Tahun 2017</strong>.</p>`
    : `<p style="text-align:justify;">Sehubungan dengan permohonan layanan <strong>${d.jenisPermohonan}</strong> atas bidang tanah di atas Hak Pengelolaan (HPL) tersebut di atas, kami mohon kiranya Pemegang HPL berkenan menerbitkan <strong>Surat Rekomendasi / Persetujuan Tertulis</strong> sesuai <strong>Pasal 49 ayat (1) dan ayat (3) Permen ATR/BPN Nomor 18 Tahun 2021</strong> (penerbitan rekomendasi/persetujuan tidak dikenakan tarif/UWT/biaya lainnya).</p>`;

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 49 &amp; Pasal 125 Permen ATR/BPN 18/2021 jo. Pasal 3(3) &amp; Pasal 9 Permen 2/2017</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">${title}</div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">${subtitle}</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr>
          <td style="width:58%;vertical-align:top;">
            Kepada Yth.<br/>
            <strong>Pemegang ${isWakaf ? 'HPL / Hak Milik' : 'Hak Pengelolaan (HPL)'}: ${valOrDots(d.raw?.pihakLain, '....................................')}</strong><br/>
            di Tempat
          </td>
          <td style="width:42%;text-align:right;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}
          </td>
        </tr>
      </table>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Pemohon / Badan Hukum</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong>${d.namaBH && d.nama ? ` (u.p. ${d.nama})` : ''}</td></tr>
        <tr><td>NIK / NPWP</td><td>:</td><td>${valOrDots(d.raw?.nik || d.raw?.npwp)}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
        <tr><td>Objek Sertipikat Hak Atas Tanah</td><td>:</td><td><strong>${valOrDots(d.raw?.jenisHak, 'HGB/HP/HGU')} No. ${valOrDots(d.raw?.noHak, '..........')}</strong> — Luas ± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong></td></tr>
        <tr><td>Lokasi Bidang Tanah</td><td>:</td><td>${valOrDots(d.raw?.letak, '..................')}, Kel. ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
        <tr><td>Nomor Perjanjian Pemanfaatan Tanah (PPT)</td><td>:</td><td>${valOrDots(d.raw?.noDokPendukung)}</td></tr>
      </table>
      ${bodyHtml}
      <p style="text-align:justify;">Demikian surat ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.</p>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Hormat kami,<br/>Pemohon,<br/><br/><br/><br/>
            <strong>(${valOrDots(d.raw?.namaBH || d.raw?.nama, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderKesediaanSerah20PersenHgu(d: TemplateData): string {
  const isPlasmaMode = Boolean(d.dynState?.cond_hgu_plasma_20persen);
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">
        ${
          isPlasmaMode
            ? 'SE Menteri ATR/BPN Nomor 11/SE-HK.02.02/VIII/2020 jo. Permen ATR/BPN Nomor 18 Tahun 2021'
            : 'Pasal 165 Permen ATR/Kepala BPN Nomor 18 Tahun 2021'
        }
      </div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        ${
          isPlasmaMode
            ? 'SURAT PERNYATAAN KEWAJIBAN FASILITASI PEMBANGUNAN KEBUN MASYARAKAT SEKITAR (PLASMA) MINIMAL 20% &amp; KEMITRAAN'
            : 'SURAT PERNYATAAN KESEDIAAN MENYERAHKAN PALING SEDIKIT 20% LUAS HGU KEPADA NEGARA'
        }
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        ${
          isPlasmaMode
            ? '(Varian Klausul SE Menteri ATR/BPN No. 11/SE-HK.02.02/VIII/2020 — Fasilitasi Kebun Plasma Minimal 20%)'
            : '(Varian Klausul Pasal 165 Permen ATR/Kepala BPN No. 18/2021 — Perubahan HGU akibat Revisi Rencana Tata Ruang)'
        }
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Lengkap</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>Jabatan</td><td>:</td><td>${valOrDots(d.raw?.jabatan, 'Direktur / Pemegang Hak')}</td></tr>
        <tr><td>Nama Badan Hukum / Perusahaan</td><td>:</td><td><strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong></td></tr>
        <tr><td>NPWP</td><td>:</td><td>${valOrDots(d.raw?.npwp)}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
      </table>
      <p style="margin-bottom:4px;">Sehubungan dengan permohonan hak atas bidang tanah HGU:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 10px 12px;">
        <tr><td style="width:34%;">Nomor HGU / NIB</td><td style="width:3%;">:</td><td><strong>HGU Nomor ${valOrDots(d.raw?.noHak, '..........')}</strong> / NIB: ${valOrDots(d.raw?.nib, '............')}</td></tr>
        <tr><td>Luas Bidang HGU</td><td>:</td><td>± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong></td></tr>
        <tr><td>Lokasi Bidang Tanah</td><td>:</td><td>${valOrDots(d.raw?.letak, '..................')}, Kel./Desa ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
      </table>
      <p style="margin-bottom:4px;">Dengan ini menyatakan dengan sesungguhnya bahwa:</p>
      ${
        isPlasmaMode
          ? `
        <ol style="text-align:justify;padding-left:22px;margin:0 0 12px 0;">
          <li style="margin-bottom:6px;">Bahwa pemegang/pemohon HGU sanggup dan wajib melaksanakan <strong>fasilitasi pembangunan kebun masyarakat sekitar (Plasma) paling sedikit 20% (dua puluh persen)</strong> dari total luas areal kebun yang diusahakan sesuai ketentuan <strong>SE Menteri ATR/BPN Nomor 11/SE-HK.02.02/VIII/2020</strong> dan peraturan perundang-undangan sektor perkebunan.</li>
          <li style="margin-bottom:6px;">Bahwa rencana dan/atau <strong>Perjanjian Kerja Sama (PKS) Kemitraan</strong> dengan Koperasi/Kelompok Tani masyarakat sekitar (berdasarkan daftar CPCL yang ditetapkan Bupati/Wali Kota) beserta bukti progres realisasinya telah/akan dilaksanakan dan dilaporkan secara berkala kepada instansi teknis dan Kantor Pertanahan setempat.</li>
          <li style="margin-bottom:6px;">Pemohon bertanggung jawab penuh secara perdata dan pidana atas kebenaran pernyataan ini serta bersedia menerima sanksi sesuai ketentuan peraturan perundang-undangan apabila melalaikan kewajiban fasilitasi 20% tersebut.</li>
        </ol>
      `
          : `
        <ol style="text-align:justify;padding-left:22px;margin:0 0 12px 0;">
          <li style="margin-bottom:6px;">Bahwa perubahan Hak Guna Usaha Nomor <strong>${valOrDots(d.raw?.noHak, '..........')}</strong> menjadi Hak Guna Bangunan / Hak Pakai disebabkan oleh adanya <strong>Revisi Rencana Tata Ruang Wilayah (RTRW/RDTR)</strong> setempat.</li>
          <li style="margin-bottom:6px;">Bahwa pemohon <strong>bersedia menyerahkan paling sedikit 20% (dua puluh persen) dari luas bidang tanah HGU yang diubah haknya kepada Negara</strong> sesuai Pasal 165 Permen ATR/BPN No. 18 Tahun 2021 (bagi aset BUMN/BUMD mengikuti ketentuan peraturan perundang-undangan pengelolaan aset BUMN/BUMD).</li>
          <li style="margin-bottom:6px;">Pemohon bertanggung jawab penuh secara perdata dan pidana atas kebenaran pernyataan ini.</li>
        </ol>
      `
      }
      <div style="border:1px dashed #666;background:#f8fafc;padding:6px 8px;font-size:8.5pt;margin-bottom:10px;">
        <strong>Catatan Varian Klausul:</strong> Centang opsi <em>Varian Klausul 20% Plasma (SE 11/2020)</em> pada Langkah 3 untuk beralih antara (a) Penyerahan min. 20% HGU akibat Revisi RTR (Pasal 165 Permen 18/2021) dan (b) Kewajiban Fasilitasi Kebun Masyarakat Sekitar (Plasma) min. 20% &amp; Kemitraan (SE 11/SE-HK.02.02/VIII/2020).
      </div>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:50%;"></td>
          <td style="width:50%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>Direksi / Pemegang Hak,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong><br/>
            <span style="font-size:9pt;">${d.namaBH || ''}</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderSuratKeteranganMbrLurah(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">SEB Menteri ATR/BPN No. 13/SE-HR.01/VII/2026 · Menteri PKP No. 01/SE/M/2026 · Kepala BPS No. 2/2026</div>
      <div style="text-align:center;border-bottom:2.5px double #111;padding-bottom:6px;margin-bottom:10px;">
        <div style="font-weight:bold;font-size:11pt;text-transform:uppercase;">PEMERINTAH Kota Bitung</div>
        <div style="font-weight:bold;font-size:10.5pt;text-transform:uppercase;">KECAMATAN ${valOrDots(d.raw?.kec, '........................')}</div>
        <div style="font-weight:bold;font-size:11.5pt;text-transform:uppercase;">KELURAHAN / DESA ${valOrDots(d.raw?.kel, '........................')}</div>
      </div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:2px;">
        SURAT KETERANGAN MASYARAKAT BERPENGHASILAN RENDAH (MBR)
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:12px;">
        Nomor: ........ / ........ / 2026
      </div>
      <p style="text-align:justify;">
        Yang bertanda tangan di bawah ini Kepala Desa / Lurah <strong>${valOrDots(d.raw?.kel, '........................')}</strong>, Kecamatan <strong>${valOrDots(d.raw?.kec, '........................')}</strong>, Kota Bitung, dengan ini menerangkan bahwa:
      </p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 10px 12px;">
        <tr><td style="width:32%;">Nama Lengkap</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>NIK / No. KTP</td><td>:</td><td>${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>Umur</td><td>:</td><td>${valOrDots(d.raw?.umur, '......')} Tahun</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${valOrDots(d.raw?.pekerjaan)}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
      </table>
      <p style="text-align:justify;margin-bottom:6px;">
        adalah benar warga kami yang termasuk dalam kategori <strong>Masyarakat Berpenghasilan Rendah (MBR)</strong> sesuai pelaksanaan <em>SEB Menteri ATR/BPN No. 13/SE-HR.01/VII/2026 (Bagian V.A.2.c), Menteri PKP No. 01/SE/M/2026, dan Kepala BPS No. 2 Tahun 2026</em>, dengan klasifikasi sebagai berikut <em>(beri tanda ✓ pada kotak yang sesuai)</em>:
      </p>
      <div style="border:1px solid #444;padding:8px 10px;margin-bottom:12px;font-size:9.5pt;text-align:justify;">
        <p style="margin:0 0 8px 0;">
          <strong>[ &nbsp; ] Pekerja Sektor Formal</strong> — memiliki keterangan penghasilan dan memenuhi batas penghasilan MBR Zona 2 Sulawesi / Kota Bitung: maks. <strong>Rp9.000.000/bulan</strong> (tidak kawin) atau <strong>Rp11.000.000/bulan</strong> (kawin) sesuai Permen PKP No. 5/2025 jo. Permen PKP No. 11/2025 jo. Permen PKP No. 1/2026.
        </p>
        <p style="margin:0;">
          <strong>[ &nbsp; ] Pekerja Sektor Nonformal</strong> — tidak memiliki keterangan penghasilan tetap, tercatat memenuhi kriteria MBR berdasarkan <strong>Data Tunggal Sosial dan Ekonomi Nasional (DTSEN)</strong> sesuai Inpres Nomor 4 Tahun 2025.
        </p>
      </div>
      <p style="text-align:justify;">
        Demikian Surat Keterangan ini dibuat dengan sebenarnya untuk dipergunakan sebagai kelengkapan persyaratan <strong>Program Pendaftaran Tanah Lintas Sektor bagi MBR</strong> pada Kantor Pertanahan Kota Bitung.
      </p>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:50%;"></td>
          <td style="width:50%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Kepala Desa / Lurah ${valOrDots(d.raw?.kel, '................')},<br/>
            <span style="font-size:8.5pt;font-style:italic;">(Cap Dinas &amp; Tanda Tangan)</span><br/><br/><br/>
            <strong>(........................................)</strong><br/>
            NIP. ..................................
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPermohonanUbahBatalPbt(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 35B ayat (1) huruf b Permen ATR/Kepala BPN Nomor 16 Tahun 2021</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERMOHONAN PERUBAHAN / PEMBATALAN PETA BIDANG TANAH (PBT)
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Pasal 35B ayat (1) huruf b Permen ATR/Kepala BPN Nomor 16 Tahun 2021)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr>
          <td style="width:58%;vertical-align:top;">
            Hal : <strong>Permohonan Perubahan / Pembatalan PBT NIB ${valOrDots(d.raw?.nib, '............')}</strong><br/><br/>
            Yth. <strong>Kepala Kantor Pertanahan Kota Bitung</strong><br/>di Tempat
          </td>
          <td style="width:42%;text-align:right;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}
          </td>
        </tr>
      </table>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 12px;">
        <tr><td style="width:34%;">Nama Pemohon</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>NIK / No. KTP</td><td>:</td><td>${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${valOrDots(d.raw?.pekerjaan)}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
        <tr><td>No. Telepon / WhatsApp</td><td>:</td><td>${valOrDots(d.raw?.hp)}</td></tr>
      </table>
      <p style="margin-bottom:4px;">Dengan ini mengajukan permohonan <strong>Perubahan / Pembatalan *) Peta Bidang Tanah (PBT)</strong> dengan data objek sebagai berikut:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 12px;">
        <tr><td style="width:34%;">NIB (Nomor Identifikasi Bidang)</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nib)}</strong></td></tr>
        <tr><td>Nomor &amp; Tanggal PBT</td><td>:</td><td>${valOrDots(d.raw?.noDokPendukung)}</td></tr>
        <tr><td>Luas Bidang Tanah</td><td>:</td><td>± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong></td></tr>
        <tr><td>Lokasi Bidang Tanah</td><td>:</td><td>${valOrDots(d.raw?.letak, '..................')}, Kel. ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
      </table>
      <p style="margin-bottom:4px;"><strong>Alasan Permohonan Perubahan / Pembatalan PBT</strong> <em>(centang yang sesuai)</em>:</p>
      <div style="border:1px solid #555;padding:8px 10px;margin-bottom:10px;font-size:9.5pt;">
        <p style="margin:0 0 5px 0;">[ &nbsp; ] Perubahan batas / luas berdasarkan permohonan pemilik tanah yang disetujui pihak berbatasan;</p>
        <p style="margin:0 0 5px 0;">[ &nbsp; ] Keberatan dari pihak yang berbatasan mengenai letak / tanda batas bidang tanah;</p>
        <p style="margin:0;">[ &nbsp; ] Penyesuaian hasil reviu kajian teknis / rekomendasi Panitia Pemeriksaan Tanah.</p>
      </div>
      <p style="text-align:justify;">Demikian permohonan ini kami sampaikan dengan sebenarnya disertai bukti pendukung untuk diproses sesuai ketentuan Pasal 35B Permen ATR/BPN Nomor 16 Tahun 2021.</p>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:55%;font-size:8.5pt;vertical-align:bottom;">*) Coret yang tidak perlu.</td>
          <td style="text-align:center;">
            Pemohon,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPermohonanIzinMenteriWna(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 186 ayat (2) Permen ATR/Kepala BPN Nomor 18 Tahun 2021</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERMOHONAN IZIN MENTERI ATR/KEPALA BPN<br/>ATAS PEMILIKAN HUNIAN RUMAH TAPAK OLEH ORANG ASING (WNA)
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">
        (Pasal 186 ayat (2) Permen ATR/Kepala BPN Nomor 18 Tahun 2021 — Melebihi 1 Bidang dan/atau &gt; 2.000 m&sup2;)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr>
          <td style="width:60%;vertical-align:top;">
            Hal : <strong>Permohonan Izin Kepemilikan Rumah Tempat Tinggal/Hunian bagi Orang Asing (&gt; 1 Bidang / &gt; 2.000 m&sup2;)</strong>
          </td>
          <td style="width:40%;text-align:right;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}
          </td>
        </tr>
      </table>
      <p style="margin-bottom:10px;">
        Yth. <strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>
        di Jakarta<br/>
        melalui <strong>Kepala Kantor Pertanahan Kota Bitung</strong>
      </p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 12px;">
        <tr><td style="width:36%;">Nama Lengkap (WNA)</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>Nomor Paspor / KITAS / KITAP</td><td>:</td><td>${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${valOrDots(d.raw?.pekerjaan)}</td></tr>
        <tr><td>Alamat Domisili</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
        <tr><td>No. Telepon / WhatsApp</td><td>:</td><td>${valOrDots(d.raw?.hp)}</td></tr>
      </table>
      <p style="margin-bottom:4px;">Data Bidang Tanah Rumah Tapak yang Dimohon:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 12px;">
        <tr><td style="width:36%;">Nomor Hak / Alas Hak</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.jenisHak, 'Hak Pakai')} No. ${valOrDots(d.raw?.noHak, '..........')}</strong></td></tr>
        <tr><td>Luas Tanah</td><td>:</td><td>± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong></td></tr>
        <tr><td>Letak Bidang Tanah</td><td>:</td><td>${valOrDots(d.raw?.letak, '..................')}, Kel. ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
      </table>
      <ol style="text-align:justify;padding-left:22px;margin:0 0 12px 0;">
        <li style="margin-bottom:5px;">Bahwa pemohon bermaksud memiliki rumah tempat tinggal/hunian berupa rumah tapak di atas tanah Hak Pakai dengan luas melebihi 2.000 m&sup2; dan/atau lebih dari 1 (satu) bidang per orang/keluarga.</li>
        <li style="margin-bottom:5px;">Bahwa penguasaan/pemilikan hunian tersebut diharapkan memberikan <strong>dampak positif terhadap ekonomi dan sosial</strong> di wilayah Kota Bitung sesuai ketentuan Pasal 186 ayat (2) Permen ATR/BPN No. 18 Tahun 2021.</li>
        <li style="margin-bottom:5px;">Bersama permohonan ini kami melampirkan fotokopi dokumen keimigrasian (Paspor/Visa/KITAS/KITAP), bukti pemenuhan batasan harga minimal hunian rumah mewah WNA, dan data bidang tanah.</li>
      </ol>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Hormat saya,<br/>Pemohon,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPermohonanIzinWakafPasal5(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 5 Permen ATR/Kepala BPN Nomor 2 Tahun 2017</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERMOHONAN IZIN TERTULIS UNTUK MEWAKAFKAN TANAH
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Pasal 5 Permen ATR/Kepala BPN Nomor 2 Tahun 2017 — Sertipikat HGU/HGB/HP Memuat Catatan Wajib Izin)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr>
          <td style="width:58%;vertical-align:top;">
            Hal : <strong>Permohonan Izin Tertulis Peralihan / Perwakafan Hak Atas Tanah ${valOrDots(d.raw?.noHak, '..........')}</strong>
          </td>
          <td style="width:42%;text-align:right;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}
          </td>
        </tr>
      </table>
      <p style="margin-bottom:10px;">
        Yth. <strong>Pejabat yang Berwenang</strong><br/>
        (Kepala Kantor Pertanahan Kota Bitung / Kepala Kanwil BPN / Menteri ATR/BPN)<br/>
        di Tempat
      </p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 12px;">
        <tr><td style="width:36%;">Nama Wakif / Pemohon</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>NIK / No. KTP</td><td>:</td><td>${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
        <tr><td>Nama Nazhir / Lembaga Wakaf</td><td>:</td><td><strong>${valOrDots(d.raw?.pihakLain, '....................................')}</strong></td></tr>
      </table>
      <p style="margin-bottom:4px;">Data Bidang Tanah yang Akan Diwakafkan:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 12px;">
        <tr><td style="width:36%;">Jenis &amp; Nomor Hak / NIB</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.jenisHak, 'HGU/HGB/HP')} No. ${valOrDots(d.raw?.noHak, '..........')}</strong> / NIB: ${valOrDots(d.raw?.nib, '-')}</td></tr>
        <tr><td>Luas Bidang Tanah</td><td>:</td><td>± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong></td></tr>
        <tr><td>Lokasi Bidang Tanah</td><td>:</td><td>${valOrDots(d.raw?.letak, '..................')}, Kel. ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
      </table>
      <ol style="text-align:justify;padding-left:22px;margin:0 0 12px 0;">
        <li style="margin-bottom:5px;">Bahwa pada Sertipikat <strong>${valOrDots(d.raw?.jenisHak, 'HGU/HGB/HP')} Nomor ${valOrDots(d.raw?.noHak, '..........')}</strong> tercantum catatan pembatasan bahwa hak atas tanah hanya dapat dialihkan setelah memperoleh izin dari pejabat yang berwenang.</li>
        <li style="margin-bottom:5px;">Bahwa pemegang hak bermaksud mewakafkan bidang tanah tersebut untuk kepentingan ibadah/sosial melalui Akta Ikrar Wakaf (AIW) kepada Nazhir tersebut di atas.</li>
        <li style="margin-bottom:5px;">Mohon kiranya diterbitkan <strong>Surat Izin Tertulis untuk dapat diwakafkan</strong> sesuai Pasal 5 Permen ATR/BPN No. 2 Tahun 2017.</li>
      </ol>
      <table style="width:100%;margin-top:18px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            Pemohon / Wakif,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

// --- UPGRADE GELOMBANG 2 (v2.13.0-wave2-addon): 4 NEW COMPANION TEMPLATES ---

function renderPernyataanCsrTjsl(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 74 UU No. 40 Tahun 2007 jo. Pasal 73 ayat (1) huruf h &amp; Lampiran VIII Permen ATR/BPN No. 18 Tahun 2021</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERNYATAAN KESANGGUPAN / LAPORAN PELAKSANAAN<br/>TANGGUNG JAWAB SOSIAL DAN LINGKUNGAN (TJSL / CSR)
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Pasal 74 UU No. 40 Tahun 2007 jo. Pasal 73 ayat (1) huruf h &amp; Lampiran VIII Permen ATR/BPN No. 18 Tahun 2021)
      </div>
      <p style="text-align:justify;">
        Yang bertanda tangan di bawah ini <strong>${valOrDots(d.raw?.nama)}</strong>, jabatan <strong>${valOrDots(d.raw?.jabatan, 'Direktur / Kuasa')}</strong>, NIK <strong>${valOrDots(d.raw?.nik)}</strong>, bertindak untuk dan atas nama Badan Hukum <strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong>, berkedudukan di ${valOrDots(d.raw?.alamat)}, dalam rangka permohonan <strong>${d.jenisPermohonan}</strong> atas bidang tanah seluas ± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong> yang terletak di ${valOrDots(d.raw?.letak, '........................')}, Desa/Kelurahan <strong>${valOrDots(d.raw?.kel, '....................')}</strong>, Kecamatan <strong>${valOrDots(d.raw?.kec, '....................')}</strong>, Kota Bitung, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin:8px 0 12px 0;">
        <li style="margin-bottom:6px;">Badan Hukum kami menjalankan kegiatan usaha di bidang dan/atau berkaitan dengan sumber daya alam (SDA);</li>
        <li style="margin-bottom:6px;"><strong>[Untuk Pemberian Hak Baru]</strong> Kami bersedia dan sanggup menganggarkan serta melaksanakan program Tanggung Jawab Sosial dan Lingkungan (TJSL/CSR) secara berkelanjutan dan mencantumkan kesanggupan tersebut dalam Akta Notariil / SPPFBT;</li>
        <li style="margin-bottom:6px;"><strong>[Untuk Perpanjangan/Pembaruan Hak]</strong> Kami telah melaksanakan program TJSL/CSR selama masa berlaku hak sebelumnya dengan ringkasan kegiatan dan bukti pelaksanaan sebagaimana terlampir (dokumentasi, laporan keuangan, atau berita acara penyerahan program);</li>
        <li style="margin-bottom:6px;">Apabila pernyataan ini tidak benar atau kewajiban TJSL/CSR tidak dipenuhi sesuai ketentuan peraturan perundang-undangan, kami bersedia menerima sanksi sesuai ketentuan hukum yang berlaku.</li>
      </ol>
      <p style="text-align:justify;">
        Demikian Surat Pernyataan ini dibuat dengan sebenarnya di atas meterai cukup untuk dipergunakan sebagai kelengkapan permohonan pada Kantor Pertanahan Kota Bitung.
      </p>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:48%;"></td>
          <td style="width:52%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            Direksi / Kuasa ${valOrDots(d.raw?.namaBH || d.raw?.nama, '............................')},<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000 &amp; Cap Perusahaan</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong><br/>
            <span style="font-size:9pt;">${valOrDots(d.raw?.jabatan, 'Direktur / Kuasa')}</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanPulauKecil17(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 9 ayat (2) Permen ATR/Kepala BPN Nomor 17 Tahun 2016</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERNYATAAN KEPATUHAN BATAS PENGUASAAN PULAU KECIL<br/>DAN KAWASAN LINDUNG
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Pasal 9 ayat (2) Permen ATR/Kepala BPN Nomor 17 Tahun 2016 tentang Penataan Pertanahan di Wilayah Pesisir dan Pulau-Pulau Kecil)
      </div>
      <p style="text-align:justify;">
        Yang bertanda tangan di bawah ini <strong>${valOrDots(d.raw?.nama)}</strong>, NIK <strong>${valOrDots(d.raw?.nik)}</strong>, pekerjaan ${valOrDots(d.raw?.pekerjaan)}, alamat ${valOrDots(d.raw?.alamat)}, bertindak untuk diri sendiri / atas nama <strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong>, mengajukan permohonan hak atas bidang tanah yang terletak di wilayah pesisir / pulau kecil (seperti Pulau Lembeh) pada ${valOrDots(d.raw?.letak, '........................')}, Desa/Kelurahan <strong>${valOrDots(d.raw?.kel, '....................')}</strong>, Kecamatan <strong>${valOrDots(d.raw?.kec, '....................')}</strong>, Kota Bitung, seluas ± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong>, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin:8px 0 12px 0;">
        <li style="margin-bottom:6px;">Penguasaan tanah yang dimohon beserta bidang tanah lain milik saya/Badan Hukum di pulau kecil yang bersangkutan (luas pulau &le; 2.000 km&sup2;) <strong>tidak melampaui batas maksimal 70% (tujuh puluh persen)</strong> dari luas pulau atau sesuai arahan RTRW/RZWP3K;</li>
        <li style="margin-bottom:6px;">Saya/Badan Hukum mendukung dan menghormati kewajiban penyediaan sisa <strong>paling sedikit 30% (tiga puluh persen)</strong> luas pulau kecil yang dikuasai langsung oleh Negara untuk kawasan lindung, area publik, atau kepentingan masyarakat;</li>
        <li style="margin-bottom:6px;">Pemanfaatan tanah yang dimohon tidak menghalangi akses publik ke pantai, mematuhi ketentuan sempadan pantai minimal 100 (seratus) meter dari titik pasang tertinggi ke arah darat (kecuali sesuai pengecualian RTRW), serta bukan termasuk larangan pada Pasal 8 Permen ATR/BPN 17/2016 (bangunan terapung, instalasi kabel/pipa bawah laut, atau di luar batas laut provinsi);</li>
        <li style="margin-bottom:6px;">Apabila di kemudian hari diperlukan untuk kepentingan nasional (pertahanan, kedaulatan, atau kepentingan umum), saya/Badan Hukum bersedia mematuhi ketentuan peraturan perundang-undangan yang berlaku.</li>
      </ol>
      <p style="text-align:justify;">
        Demikian Surat Pernyataan ini dibuat dengan sebenarnya di atas meterai cukup dan dapat dipertanggungjawabkan secara perdata maupun pidana.
      </p>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:52%;"></td>
          <td style="width:48%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPermohonanUbahKomoditasHgu(d: TemplateData): string {
  const tahun = String(d.raw?.tanggal || '').slice(0, 4) || '2026';
  const lokasiHgu = `${valOrDots(d.raw?.noHak, '..........')} — ${valOrDots(d.raw?.letak, '..................')}, Kel. ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung`;

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Kelengkapan Pasal 73 ayat (1) huruf c angka 2 Permen ATR/Kepala BPN Nomor 18 Tahun 2021</div>
      <div style="border:1px dashed #888;padding:6px;text-align:center;font-size:8.5pt;color:#444;margin-bottom:10px;">
        <strong>KOP SURAT PERUSAHAAN / PEMEGANG HGU</strong>
      </div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        DRAFT SURAT PERMOHONAN PERSETUJUAN PERUBAHAN KOMODITAS USAHA HGU
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">
        (Kelengkapan Pasal 73 ayat (1) huruf c angka 2 Permen ATR/Kepala BPN Nomor 18 Tahun 2021)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr>
          <td style="width:62%;vertical-align:top;">
            <table style="width:100%;border-collapse:collapse;">
              <tr><td style="width:24%;">Nomor</td><td style="width:4%;">:</td><td>........ / ........ / ${esc(tahun)}</td></tr>
              <tr><td>Lampiran</td><td>:</td><td>1 (satu) berkas</td></tr>
              <tr><td style="vertical-align:top;">Perihal</td><td style="vertical-align:top;">:</td><td><strong>Permohonan Persetujuan Perubahan Komoditas Usaha pada HGU Nomor ${valOrDots(d.raw?.noHak, '..........')}</strong></td></tr>
            </table>
          </td>
          <td style="width:38%;text-align:right;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}
          </td>
        </tr>
      </table>
      <p style="margin-bottom:10px;">
        Yth. <strong>Kepala Dinas Pertanian / Perkebunan / Instansi Teknis Terkait</strong><br/>
        Kota Bitung / Provinsi Sulawesi Utara<br/>
        di Tempat
      </p>
      <p style="text-align:justify;">Dengan hormat, bersama ini kami mengajukan permohonan persetujuan perubahan komoditas usaha pada bidang Hak Guna Usaha (HGU) dengan keterangan sebagai berikut:</p>
      <table style="width:96%;border-collapse:collapse;margin:6px 0 12px 12px;">
        <tr><td style="width:38%;">1. Nama Perusahaan / Pemegang Hak</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong></td></tr>
        <tr><td>2. NIB / Akta Pendirian</td><td>:</td><td>${valOrDots(d.raw?.nib || d.raw?.noDokPendukung)}</td></tr>
        <tr><td>3. Nomor &amp; Letak Sertipikat HGU</td><td>:</td><td><strong>HGU No. ${lokasiHgu}</strong></td></tr>
        <tr><td>4. Luas HGU</td><td>:</td><td>± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong></td></tr>
        <tr><td>5. Komoditas Awal (sesuai SK/Perizinan)</td><td>:</td><td>........................................</td></tr>
        <tr><td>6. Komoditas Baru yang Dimohon</td><td>:</td><td><strong>${valOrDots(d.raw?.penggunaan)}</strong></td></tr>
        <tr><td>7. Alasan Teknis / Ekonomis Perubahan</td><td>:</td><td>........................................</td></tr>
      </table>
      <p style="text-align:justify;">
        Persetujuan perubahan komoditas ini akan kami lampirkan sebagai kelengkapan permohonan Perpanjangan / Pembaruan Hak Guna Usaha pada Kantor Pertanahan Kota Bitung / Kantor Wilayah BPN Provinsi Sulawesi Utara. Atas perhatian dan persetujuannya, kami ucapkan terima kasih.
      </p>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:48%;"></td>
          <td style="width:52%;text-align:center;">
            Hormat kami,<br/>
            Pemohon / Direksi ${valOrDots(d.raw?.namaBH || d.raw?.nama, '............................')},<br/>
            <span style="font-size:8.5pt;font-style:italic;">(Cap Perusahaan &amp; Tanda Tangan)</span><br/><br/><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong><br/>
            <span style="font-size:9pt;">${valOrDots(d.raw?.jabatan, 'Direktur / Kuasa')}</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanHgbMbrBh(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">PP No. 64 Tahun 2016 jo. Pasal 12 ayat (1) huruf c Permen ATR/BPN No. 9 Tahun 2025</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERNYATAAN PERUNTUKAN PEMBANGUNAN RUMAH<br/>BAGI MASYARAKAT BERPENGHASILAN RENDAH (MBR)
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (PP No. 64 Tahun 2016 jo. Pasal 12 ayat (1) huruf c Permen ATR/BPN No. 9 Tahun 2025)
      </div>
      <p style="text-align:justify;">
        Yang bertanda tangan di bawah ini <strong>${valOrDots(d.raw?.nama)}</strong>, jabatan <strong>${valOrDots(d.raw?.jabatan, 'Direktur / Kuasa')}</strong>, NIK <strong>${valOrDots(d.raw?.nik)}</strong>, bertindak untuk dan atas nama Badan Hukum <strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong>, berkedudukan di ${valOrDots(d.raw?.alamat)}, dalam rangka permohonan Pemberian Hak Guna Bangunan (HGB) atas bidang tanah seluas ± <strong>${valOrDots(d.raw?.luas, '..........')} m&sup2;</strong> yang terletak di ${valOrDots(d.raw?.letak, '........................')}, Desa/Kelurahan <strong>${valOrDots(d.raw?.kel, '....................')}</strong>, Kecamatan <strong>${valOrDots(d.raw?.kec, '....................')}</strong>, Kota Bitung, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin:8px 0 12px 0;">
        <li style="margin-bottom:6px;">Bidang tanah yang dimohon seluruhnya diperuntukkan bagi pembangunan <strong>Perumahan Masyarakat Berpenghasilan Rendah (MBR)</strong> sebagaimana dimaksud dalam PP No. 64 Tahun 2016;</li>
        <li style="margin-bottom:6px;">Lokasi bidang tanah merupakan 1 (satu) hamparan lokasi sesuai proposal pembangunan perumahan MBR dan pengesahan <em>site plan</em> yang diajukan/diterbitkan instansi berwenang;</li>
        <li style="margin-bottom:6px;">Kami sanggup mematuhi ketentuan batasan harga jual, luas lantai, serta kriteria penerima manfaat MBR sesuai Permen PKP No. 5 Tahun 2025 jo. Permen PKP No. 11 Tahun 2025 jo. Permen PKP No. 1 Tahun 2026;</li>
        <li style="margin-bottom:6px;">Pernyataan ini dibuat sebagai dasar penentuan <strong>kewenangan Kepala Kantor Pertanahan Kota Bitung tanpa batas luas</strong> sesuai Pasal 12 ayat (1) huruf c Permen ATR/BPN No. 9 Tahun 2025.</li>
      </ol>
      <p style="text-align:justify;">
        Demikian Surat Pernyataan ini dibuat dengan sebenarnya di atas meterai cukup. Apabila di kemudian hari peruntukannya menyimpang dari pembangunan rumah MBR, kami bersedia menerima sanksi dan pembatalan sesuai ketentuan peraturan perundang-undangan.
      </p>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:46%;"></td>
          <td style="width:54%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            Direksi / Pengembang ${valOrDots(d.raw?.namaBH || d.raw?.nama, '............................')},<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000 &amp; Cap Perusahaan</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong><br/>
            <span style="font-size:9pt;">${valOrDots(d.raw?.jabatan, 'Direktur / Kuasa')}</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

// --- UPGRADE JUKNIS & SE AKTIF (v3.0.0-juknis-se-upgrade: +11 F4 Renderers -> 72 Total) ---

function renderPermohonanKkprNonberusaha(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran I Petunjuk Teknis No. 13/Juknis-PF.01/XII/2023 (hal. 116–117)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERMOHONAN KKPR UNTUK KEGIATAN NONBERUSAHA
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Kewenangan Daerah / Pusat — Petunjuk Teknis No. 13/Juknis-PF.01/XII/2023)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr>
          <td style="width:52%;vertical-align:top;">
            Nomor : ${valOrDots(d.raw?.noDokPendukung, '....................................')}<br/>
            Perihal : <strong>Permohonan KKPR Kegiatan Nonberusaha</strong>
          </td>
          <td style="width:48%;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yth. <strong>Kepala Daerah Cq. Kepala OPD yang membidangi urusan penanaman modal dan investasi</strong><br/>
            di – Tempat<br/>
            <span style="font-size:8.5pt;"><em>Tembusan: Kepala OPD Tata Ruang</em></span>
          </td>
        </tr>
      </table>
      <p style="text-align:justify;">Yang bertanda tangan di bawah ini mengajukan permohonan Kesesuaian Kegiatan Pemanfaatan Ruang (KKPR) untuk Kegiatan Nonberusaha dengan data sebagai berikut:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Pemohon</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong></td></tr>
        <tr><td>Bukti Identitas Pemohon (NIK/KTP)</td><td>:</td><td>${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>NPWP</td><td>:</td><td>${valOrDots(d.raw?.npwp)}</td></tr>
        <tr><td>Nomor Telepon</td><td>:</td><td>${valOrDots(d.raw?.hp)}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
        <tr><td>Alamat E-mail</td><td>:</td><td>${valOrDots(d.raw?.email, '....................................')}</td></tr>
        <tr><td>Rencana Kegiatan</td><td>:</td><td>${valOrDots(d.raw?.penggunaan, 'Rumah Tinggal / Sosial / Ibadah / Infrastruktur')}</td></tr>
        <tr><td>Lokasi &amp; Luas Lahan Dimohon</td><td>:</td><td>${valOrDots(d.raw?.letak, '..................')}, Kel./Desa ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung (± ${valOrDots(d.raw?.luas, '........')} m&sup2;)</td></tr>
      </table>
      <p style="margin-bottom:4px;"><strong>Kelengkapan Dokumen Usulan yang Dilampirkan:</strong></p>
      <ol style="padding-left:20px;margin:0 0 10px 0;font-size:9.5pt;">
        <li>[ &nbsp; ] Koordinat lokasi (SHP / polygon)${d.koordinat ? ` — Titik tengah: ${d.koordinat}` : ''}</li>
        <li>[ &nbsp; ] Kebutuhan luas lahan kegiatan pemanfaatan ruang (m&sup2; atau ha): ± ${valOrDots(d.raw?.luas, '............')}</li>
        <li>[ &nbsp; ] Informasi penguasaan tanah (${valOrDots(d.raw?.dasarPerolehan, 'HM/HGB/Alas Hak')})</li>
        <li>[ &nbsp; ] Informasi jenis kegiatan (${valOrDots(d.raw?.penggunaan, '................................')})</li>
        <li>[ &nbsp; ] Rencana jumlah lantai bangunan: ........ lantai</li>
        <li>[ &nbsp; ] Rencana luas lantai bangunan: .............. m&sup2;</li>
        <li>[ &nbsp; ] Rencana teknis bangunan dan/atau rencana induk kawasan (RIK)</li>
        <li>[ &nbsp; ] Tautan unduh dokumen persyaratan: https://....................................................</li>
        ${(() => {
          const isKuasa = Boolean(d.dynState?.pakaiKuasa || d.raw?.kuasaNama?.trim());
          const kNama = cleanKuasaNama(d.raw?.kuasaNama, d.raw?.pihakLain);
          const noSk = (d.raw?.noSuratKuasa || '').trim();
          const tglSk = formatIndoDate(d.raw?.tglSuratKuasa || d.raw?.tanggal);
          return isKuasa
            ? `<li>[ &#10003; ] Surat Kuasa Khusus bermeterai cukup (${noSk ? `Nomor: <strong>${esc(noSk)}</strong>, ` : ''}tanggal ${esc(tglSk)}${kNama ? ` — Penerima Kuasa: <strong>${esc(kNama)}</strong>` : ''}).</li>`
            : `<li>[ &nbsp; ] Surat Kuasa bermeterai cukup (apabila dikuasakan).</li>`;
        })()}
      </ol>
      <p style="text-align:justify;">
        <strong>Dengan ini menyatakan bahwa seluruh persyaratan data dan dokumen yang kami berikan adalah benar.</strong>
      </p>
      <table style="width:100%;margin-top:18px;">
        <tr>
          <td style="width:52%;"></td>
          <td style="width:48%;text-align:center;">
            Hormat kami,<br/>
            ${valOrDots(d.raw?.jabatan, 'Pemohon')},<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong><br/>
            <span style="font-size:9pt;">${d.namaBH || ''}</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPermohonanPerpanjanganPemutakhiranKkpr(d: TemplateData): string {
  const jenisLabel =
    d.activeSchemeId === 'kkpr_pemutakhiran'
      ? 'Pemutakhiran KKPR'
      : d.activeSchemeId === 'kkpr_perpanjangan'
      ? 'Perpanjangan KKPR'
      : 'Perpanjangan KKPR / Pemutakhiran KKPR';
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran II SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (hal. 28–33)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERMOHONAN PERPANJANGAN / PEMUTAKHIRAN KKPR
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Secara Non-Elektronik — Kegiatan Berusaha / Nonberusaha / PSN)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:38%;">Jenis Permohonan</td><td style="width:3%;">:</td><td><strong>${jenisLabel}</strong></td></tr>
        <tr><td>Kategori Kegiatan</td><td>:</td><td>[ &nbsp; ] Berusaha &nbsp;&nbsp; [ &nbsp; ] Nonberusaha &nbsp;&nbsp; [ &nbsp; ] PSN</td></tr>
        <tr><td>Nomor &amp; Tanggal KKPR Sebelumnya</td><td>:</td><td>${valOrDots(d.raw?.noDokPendukung, '............................................................')}</td></tr>
        <tr><td>Alasan Permohonan (Kriteria SE 3/2025)</td><td>:</td><td>${valOrDots(d.raw?.dasarPerolehan, 'Perolehan tanah telah mencapai syarat / penyesuaian data & poligon')}</td></tr>
        <tr><td>Nama Pemegang KKPR</td><td>:</td><td><strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong></td></tr>
        <tr><td>NPWP / NIK &amp; Alamat</td><td>:</td><td>${valOrDots(d.raw?.npwp || d.raw?.nik)} — ${valOrDots(d.raw?.alamat)}</td></tr>
        <tr><td>Lokasi Kegiatan</td><td>:</td><td>Kel./Desa ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
        <tr><td>Total Luas Sudah Diperoleh / Dimohonkan</td><td>:</td><td>± <strong>${valOrDots(d.raw?.luas, '............')} m&sup2;</strong></td></tr>
      </table>
      <p style="margin-bottom:4px;"><strong>Daftar Dokumen Lampiran Wajib (SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025):</strong></p>
      <ol style="padding-left:20px;margin:0 0 10px 0;font-size:9.5pt;">
        <li>[ &nbsp; ] Dokumen KKPR yang dimohonkan perpanjangan/pemutakhiran;</li>
        <li>[ &nbsp; ] Bukti pemilikan/penguasaan tanah dilampiri peta (sesuai format Tabel Lampiran VI — [KKPR-03C]);</li>
        <li>[ &nbsp; ] Koordinat lokasi tanah yang sudah dimiliki/dikuasai dalam format <code>.shp</code>;</li>
        <li>[ &nbsp; ] Dokumen rencana pengadaan tanah (untuk kegiatan Nonberusaha/PSN jika tersedia);</li>
        <li>[ &nbsp; ] Surat Pernyataan Tanggung Jawab Mutlak (SPTJM) kebenaran data dan informasi bermeterai ([KKPR-03B]);</li>
        ${(() => {
          const isKuasa = Boolean(d.dynState?.pakaiKuasa || d.raw?.kuasaNama?.trim());
          const kNama = cleanKuasaNama(d.raw?.kuasaNama, d.raw?.pihakLain);
          const noSk = (d.raw?.noSuratKuasa || '').trim();
          const tglSk = formatIndoDate(d.raw?.tglSuratKuasa || d.raw?.tanggal);
          return isKuasa
            ? `<li>[ &#10003; ] Surat Kuasa Khusus bermeterai cukup (${noSk ? `Nomor: <strong>${esc(noSk)}</strong>, ` : ''}tanggal ${esc(tglSk)}${kNama ? ` — Penerima Kuasa: <strong>${esc(kNama)}</strong>` : ''}).</li>`
            : `<li>[ &nbsp; ] Surat Kuasa bermeterai cukup (apabila dikuasakan).</li>`;
        })()}
      </ol>
      <p style="text-align:justify;font-size:9.5pt;">
        Demikian permohonan ini kami sampaikan untuk dapat diproses sesuai ketentuan SE Menteri ATR/BPN Nomor 3/SE-PF.01/I/2025 (perbaikan berkas atas Surat Tanggapan 1A hanya diperkenankan maksimal 1 kali).
      </p>
      <table style="width:100%;margin-top:18px;">
        <tr>
          <td style="width:52%;"></td>
          <td style="width:48%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemegang KKPR / Kuasa,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000 &amp; Cap</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong><br/>
            <span style="font-size:9pt;">${valOrDots(d.raw?.jabatan, d.namaBH || 'Pemegang KKPR')}</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderSptjmKkpr32025(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran II SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (hal. 28–33)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERNYATAAN TANGGUNG JAWAB MUTLAK (SPTJM)
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        Kebenaran Data &amp; Informasi Usulan Perpanjangan / Pemutakhiran KKPR
      </div>
      <p>Saya yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Pemohon / Pimpinan Badan Hukum</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>Jabatan / Badan Hukum</td><td>:</td><td>${valOrDots(d.raw?.jabatan, 'Pimpinan / Pemegang KKPR')} — <strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong></td></tr>
        <tr><td>NIK / NPWP</td><td>:</td><td>${valOrDots(d.raw?.nik || d.raw?.npwp)}</td></tr>
        <tr><td>Nomor KKPR yang Dimohonkan</td><td>:</td><td>${valOrDots(d.raw?.noDokPendukung, '....................................')}</td></tr>
        <tr><td>Lokasi Kegiatan</td><td>:</td><td>Kel./Desa ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
      </table>
      <p style="margin-bottom:4px;">Dengan ini menyatakan dengan sesungguhnya dan penuh tanggung jawab bahwa:</p>
      <ol style="text-align:justify;padding-left:22px;margin:0 0 12px 0;">
        <li style="margin-bottom:6px;">Seluruh data, koordinat lokasi (<code>.shp</code>), daftar bukti pemilikan/penguasaan tanah, dan dokumen pendukung usulan perpanjangan/pemutakhiran KKPR yang disampaikan adalah benar dan sesuai kondisi faktual di lapangan.</li>
        <li style="margin-bottom:6px;">Bertanggung jawab penuh secara hukum baik perdata maupun pidana apabila di kemudian hari ditemukan ketidaksesuaian data, tumpang tindih penguasaan, atau dokumen yang tidak sah, serta bersedia menerima pembatalan KKPR tanpa menuntut ganti kerugian kepada Pemerintah.</li>
      </ol>
      <p style="text-align:justify;">Demikian Surat Pernyataan Tanggung Jawab Mutlak ini dibuat dengan sebenarnya di atas meterai cukup untuk dipergunakan sebagaimana mestinya.</p>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:52%;"></td>
          <td style="width:48%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan<br/>(Pemegang KKPR),<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong><br/>
            <span style="font-size:9pt;">${d.namaBH || ''}</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderDaftarBuktiTanahKkprVi(d: TemplateData): string {
  const emptyRows = [2, 3, 4, 5]
    .map(
      (n) =>
        `<tr><td style="text-align:center;">${n}</td><td style="height:22px;"></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`
    )
    .join('');
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran VI SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (hal. 44–45)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:2px;">
        TABEL DAFTAR BUKTI PEMILIKAN / PENGUASAAN TANAH
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:10px;">
        (Lampiran VI SE Menteri ATR/BPN Nomor 3/SE-PF.01/I/2025 — Beserta Standar Atribut File SHP)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.5pt;">
        <tr><td style="width:26%;">Nama Pelaku Usaha / Pemegang KKPR</td><td style="width:2%;">:</td><td><strong>${valOrDots(d.raw?.namaBH || d.raw?.nama)}</strong></td></tr>
        <tr><td>Nomor &amp; Tanggal Penerbitan KKPR</td><td>:</td><td>${valOrDots(d.raw?.noDokPendukung, '............................................................')}</td></tr>
      </table>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-8" style="font-size:8.5pt;margin-bottom:10px;">
          <thead>
            <tr style="background:#f0f2f5;">
              <th style="width:5%;text-align:center;">1. No</th>
              <th style="width:15%;">2. Asal Pemilikan / Penguasaan</th>
              <th style="width:21%;">3. Bukti Pemilikan / Penguasaan<br/><span style="font-weight:normal;">(HAT / Non-HAT / AJB / PPJB)</span></th>
              <th style="width:12%;">4. NIB</th>
              <th style="width:13%;">5. Desa / Kelurahan</th>
              <th style="width:12%;">6. Kecamatan</th>
              <th style="width:9%;text-align:right;">7. Luas (Ha)</th>
              <th style="width:13%;">8. Keterangan</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:center;">1</td>
              <td>${valOrDots(d.raw?.dasarPerolehan, '............')}</td>
              <td>${d.noHak ? `${d.jenisHak ? d.jenisHak + ' ' : ''}${d.noHak}` : '....................'}</td>
              <td>${valOrDots(d.raw?.nib, '............')}</td>
              <td>${valOrDots(d.raw?.kel, '............')}</td>
              <td>${valOrDots(d.raw?.kec, '............')}</td>
              <td style="text-align:right;">${valOrDots(d.raw?.luas, '......')}</td>
              <td>${valOrDots(d.raw?.penggunaan, 'Sudah diperoleh')}</td>
            </tr>
            ${emptyRows}
          </tbody>
        </table>
      </div>
      <div style="border:1px solid #94a3b8;background:#f8fafc;padding:7px 9px;font-size:8pt;margin-bottom:10px;">
        <strong>Spesifikasi Standar 14 Kolom Atribut Shapefile (<code>.shp</code>) — Lampiran VI SE 3/2025:</strong><br/>
        <code>FID</code> | <code>No</code> | <code>Asal_Penguasaan</code> | <code>Pemilikan</code> | <code>Tanda_Bukti</code> | <code>NIB</code> | <code>Desa</code> | <code>Kecamatan</code> | <code>Luas</code> | <code>HAT</code> | <code>Non_HAT</code> | <code>AJB_PPJB_Lainnya</code> | <code>Nilai</code> | <code>Keterangan</code>
      </div>
      <table style="width:100%;margin-top:10px;">
        <tr>
          <td style="width:62%;"></td>
          <td style="width:38%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemegang KKPR / Kuasa,<br/><br/><br/>
            <strong>(${valOrDots(d.raw?.nama, '....................................')})</strong><br/>
            <span style="font-size:8.5pt;">${d.namaBH || ''}</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderSlaKjsb172022(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran I SE Dirjen SPPR No. 17/SE-PU.04.01/VIII/2022 (hal. 5)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SERVICE LEVEL AGREEMENT (SLA)<br/>SURVEYOR BERLISENSI DAN PEMOHON
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Pelayanan Permohonan Langsung Pengukuran Bidang Tanah melalui KJSB)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:36%;">Jenis Permohonan</td><td style="width:3%;">:</td><td><strong>Pengukuran bidang tanah</strong></td></tr>
        <tr><td>Nama KJSB &amp; Alamat KJSB</td><td>:</td><td>${valOrDots(d.raw?.pihakLain, 'KJSB ............................................................')}</td></tr>
        <tr><td>Nama Surveyor Berlisensi &amp; No. Lisensi</td><td>:</td><td>............................................ / No. Lisensi: ........................</td></tr>
        <tr><td>Nama Pemohon &amp; NIK</td><td>:</td><td><strong>${valOrDots(d.raw?.nama)}</strong> / NIK: ${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>Alamat Pemohon</td><td>:</td><td>${valOrDots(d.raw?.alamat)}</td></tr>
        <tr><td>Letak Tanah</td><td>:</td><td>${valOrDots(d.raw?.letak, '..................')}, Kel./Desa ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung (Luas ± ${valOrDots(d.raw?.luas, '........')} m&sup2;)</td></tr>
      </table>
      <p style="margin-bottom:6px;">Para pihak sepakat mengikatkan diri dalam perjanjian tingkat layanan (<em>Service Level Agreement</em>) pekerjaan pengukuran kadaster sebagai berikut:</p>
      <div class="doc-table-scroll">
        <table class="doc-border-table" style="font-size:9.5pt;margin-bottom:12px;">
          <tbody>
            <tr>
              <td style="width:32%;font-weight:bold;background:#f8fafc;">I. WAKTU</td>
              <td>Waktu Pekerjaan: <strong>............. Hari</strong> (disepakati Surveyor Berlisensi &amp; Pemohon terhitung sejak patok terpasang &amp; berkas lengkap).</td>
            </tr>
            <tr>
              <td style="font-weight:bold;background:#f8fafc;">II. BIAYA</td>
              <td>Biaya Pekerjaan: <strong>Rp ........................................</strong> (disepakati Surveyor Berlisensi &amp; Pemohon sesuai struktur jasa KJSB).</td>
            </tr>
            <tr>
              <td style="font-weight:bold;background:#f8fafc;">III. KETELITIAN HASIL AKHIR</td>
              <td>Ketelitian Titik Hasil Ukur: <strong>............. cm / m</strong> (disepakati Surveyor Berlisensi &amp; Pemohon sesuai ketentuan teknis kadaster ATR/BPN).</td>
            </tr>
            <tr>
              <td style="font-weight:bold;background:#f8fafc;">IV. CATATAN</td>
              <td style="height:44px;">Catatan tambahan sesuai kebutuhan pekerjaan (foto geo-tagging patok, siteplan, dan pengunggahan PBT ber-TTE Pemimpin KJSB ke KKP dengan QR Code).</td>
            </tr>
          </tbody>
        </table>
      </div>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:50%;text-align:center;">
            Surveyor Berlisensi,<br/><br/><br/><br/>
            ( ........................................ )<br/>
            <span style="font-size:8.5pt;">No. Lisensi: ..............................</span>
          </td>
          <td style="width:50%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemohon,<br/><br/><br/>
            <strong>( ${valOrDots(d.raw?.nama, '....................................')} )</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderSuratKetPsrNonHgu(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran I SE Dirjen SPPR No. 2/SE-300.UK.05/III/2023 (hal. 2–3)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        PERMOHONAN &amp; KONSEP SURAT KETERANGAN TIDAK BERADA DI LAHAN HGU
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">
        (Program Peremajaan Sawit Rakyat / PSR — SE Dirjen SPPR No. 2/SE-300.UK.05/III/2023)
      </div>

      <div style="font-weight:bold;font-size:9.5pt;background:#f1f5f9;padding:4px 8px;border-left:3px solid #183a63;margin-bottom:8px;">
        BAGIAN A — SURAT PERMOHONAN KELEMBAGAAN PEKEBUN
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.5pt;">
        <tr><td style="width:38%;">Nama Kelembagaan Pekebun</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.namaBH || d.raw?.nama, 'Koperasi / Poktan / Gapoktan ..................')}</strong></td></tr>
        <tr><td>No. &amp; Tgl Surat Permohonan Kelembagaan</td><td>:</td><td>${valOrDots(d.raw?.noDokPendukung, '....................................')}</td></tr>
        <tr><td>Tanggal &amp; Pukul Cek di bhumi.atrbpn.go.id</td><td>:</td><td>${d.tanggal || '................ 2026'} · Pukul ........ WITA/WIB</td></tr>
        <tr><td>Tahun Anggaran Program PSR</td><td>:</td><td><strong>2026</strong></td></tr>
        <tr><td>Lokasi Lahan &amp; File Poligon (.shp)</td><td>:</td><td>Kel./Desa ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung (Luas ± ${valOrDots(d.raw?.luas, '........')} m&sup2;)</td></tr>
      </table>

      <div style="font-weight:bold;font-size:9.5pt;background:#f1f5f9;padding:4px 8px;border-left:3px solid #183a63;margin:10px 0 8px 0;">
        BAGIAN B — KONSEP SURAT KETERANGAN KANTOR PERTANAHAN (LAMPIRAN I SE 2/2023)
      </div>
      <p style="text-align:justify;font-size:9.5pt;">
        Menindaklanjuti permohonan Kelembagaan Pekebun <strong>${valOrDots(d.raw?.namaBH || d.raw?.nama, '........................')}</strong>, dengan ini Kepala Kantor Pertanahan Kota Bitung menerangkan bahwa:
      </p>
      <ol style="text-align:justify;padding-left:20px;margin:0 0 10px 0;font-size:9.5pt;">
        <li style="margin-bottom:4px;">Hasil telaah file data titik koordinat lahan (<code>.shp</code>) terhadap laman <strong>bhumi.atrbpn.go.id</strong> menyatakan status lahan Kelembagaan Pekebun untuk Program PSR berada di luar Hak Guna Usaha (HGU).</li>
        <li style="margin-bottom:4px;">Hasil pengecekan semata-mata dipergunakan untuk Program Peremajaan Sawit Rakyat (PSR) Tahun Anggaran berjalan.</li>
        <li style="margin-bottom:4px;">Apabila terdapat perbedaan pada hasil pengecekan akan dilakukan klarifikasi bersama-sama.</li>
        <li style="margin-bottom:4px;">Hasil pengecekan <strong>bukan merupakan tanda bukti hak atas tanah</strong> dan tidak dapat dijadikan dasar perolehan maupun penguasaan hak atas tanah.</li>
      </ol>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:50%;text-align:center;vertical-align:top;">
            Pemohon (Bagian A),<br/>
            Ketua Kelembagaan Pekebun,<br/><br/><br/><br/>
            <strong>( ${valOrDots(d.raw?.nama, '....................................')} )</strong>
          </td>
          <td style="width:50%;text-align:center;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Konsep Penerbit (Bagian B),<br/>
            Kepala Kantor Pertanahan Kota Bitung,<br/><br/><br/>
            ( ........................................ )<br/>
            <span style="font-size:8.5pt;">NIP. ..................................</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderFormulirPendaftaranPtsl(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 95)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        FORMULIR PENDAFTARAN (PTSL)
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">
        Konversi / Penegasan Hak / Pengakuan Hak / Pemberian Hak
      </div>
      <p style="margin-bottom:6px;">Kepada Yth. <strong>Ketua Panitia Ajudikasi PTSL Kantor Pertanahan Kota Bitung</strong><br/>di – Tempat</p>
      <p style="margin-bottom:4px;">Yang bertanda tangan di bawah ini mengajukan pendaftaran bidang tanah melalui Pendaftaran Tanah Sistematis Lengkap (PTSL):</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Lengkap Pemohon</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>Tempat / Tanggal Lahir &amp; Umur</td><td>:</td><td>${d.tanggalLahir || '........................'} (${valOrDots(d.raw?.umur, '...... Tahun')})</td></tr>
        <tr><td>Nomor Identitas (KTP / SIM)</td><td>:</td><td>${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>Alamat &amp; Nomor Telepon</td><td>:</td><td>${valOrDots(d.raw?.alamat)} · Telp: ${valOrDots(d.raw?.hp, '................')}</td></tr>
        <tr><td>Identitas Kuasa &amp; No./Tgl Surat Kuasa</td><td>:</td><td>${
          Boolean(d.dynState?.pakaiKuasa || d.raw?.kuasaNama?.trim())
            ? formatKuasaInlineSummary(d.raw, true)
            : '- (diajukan langsung oleh pemohon)'
        }</td></tr>
        <tr><td>Jenis Permohonan PTSL</td><td>:</td><td>[ &nbsp; ] Konversi / Penegasan Hak &nbsp; [ &nbsp; ] Pengakuan Hak &nbsp; [ &nbsp; ] Pemberian Hak</td></tr>
        <tr><td>Letak Bidang Tanah</td><td>:</td><td>${valOrDots(d.raw?.letak, '..................')}, Kel./Desa ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
        <tr><td>Luas / Penggunaan Tanah</td><td>:</td><td>± ${valOrDots(d.raw?.luas, '........')} m&sup2; · Penggunaan: ${valOrDots(d.raw?.penggunaan, '........................')}</td></tr>
      </table>
      <p style="margin-bottom:4px;"><strong>Kelengkapan Persyaratan Terlampir (Juknis No. 3/Juknis-HK.02/III/2023 hal. 95):</strong></p>
      <ol style="padding-left:20px;margin:0 0 10px 0;font-size:9.5pt;">
        <li>[ &nbsp; ] Fotokopi KTP Pemohon</li>
        <li>[ &nbsp; ] Fotokopi Kartu Keluarga (KK)</li>
        <li>[ &nbsp; ] Alas hak (${valOrDots(d.raw?.dasarPerolehan, 'Akta/Surat Jual Beli, Surat Keterangan, atau alas hak lainnya')})</li>
        <li>[ &nbsp; ] SPPT PBB Tahun berjalan</li>
        <li>[ &nbsp; ] Bukti Pembayaran BPHTB atau Surat Pernyataan BPHTB Terutang</li>
        <li>[ &nbsp; ] Bukti Pembayaran PPh atau Surat Pernyataan PPh Terutang</li>
        <li>[ &nbsp; ] Surat Pernyataan Penguasaan Fisik Bidang Tanah (SPPFBT PTSL)</li>
        ${Boolean(d.dynState?.pakaiKuasa || d.raw?.kuasaNama?.trim()) ? '<li>[ &#10003; ] Surat Kuasa Khusus bermeterai cukup &amp; fotokopi KTP Penerima Kuasa</li>' : ''}
      </ol>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:54%;"></td>
          <td style="width:46%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            ${Boolean(d.dynState?.pakaiKuasa) && cleanKuasaNama(d.raw?.kuasaNama, d.raw?.pihakLain) ? 'Kuasa Pemohon,' : 'Pemohon / Kuasa,'}<br/><br/><br/><br/>
            <strong>( ${
              Boolean(d.dynState?.pakaiKuasa) && cleanKuasaNama(d.raw?.kuasaNama, d.raw?.pihakLain)
                ? esc(cleanKuasaNama(d.raw?.kuasaNama, d.raw?.pihakLain))
                : valOrDots(d.raw?.nama, '....................................')
            } )</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderBaTandabatasGemapatas(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran 5 Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 86)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        BERITA ACARA PEMASANGAN DAN PERSETUJUAN TANDA BATAS (GEMAPATAS)
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:14px;">
        Nomor: ${valOrDots(d.raw?.noDokPendukung, '........ / BA-GEMAPATAS / 2026')}
      </div>
      <p style="text-align:justify;">
        Pada hari ini, tanggal <strong>${d.tanggal || '............................ 2026'}</strong>, bertempat di Desa/Kelurahan <strong>${valOrDots(d.raw?.kel, '........................')}</strong>, Kecamatan <strong>${valOrDots(d.raw?.kec, '........................')}</strong>, Kota Bitung, Provinsi Sulawesi Utara, kami yang bertanda tangan di bawah ini menyatakan bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin:0 0 12px 0;">
        <li style="margin-bottom:6px;">Telah dilakukan pemasangan patok batas pada lokasi PTSL melalui <strong>Gerakan Bersama Pemasangan Tanda Batas (GEMAPATAS)</strong> termasuk pada bidang tanah milik/dikuasai <strong>${valOrDots(d.raw?.nama, '........................')}</strong> (letak: ${valOrDots(d.raw?.letak, '..................')}, luas ± ${valOrDots(d.raw?.luas, '........')} m&sup2;).</li>
        <li style="margin-bottom:6px;">Terhadap tanda batas yang dipasang tersebut sudah disetujui batas-batasnya oleh tetangga berbatasan (Utara: ${valOrDots(d.raw?.batasU, '..........')}; Timur: ${valOrDots(d.raw?.batasT, '..........')}; Selatan: ${valOrDots(d.raw?.batasS, '..........')}; Barat: ${valOrDots(d.raw?.batasB, '..........')}) dan tidak ada pihak yang berkeberatan.</li>
      </ol>
      <p style="text-align:justify;">Demikian Berita Acara Pemasangan dan Persetujuan Tanda Batas ini dibuat dengan sebenarnya untuk dipergunakan dalam pelaksanaan kegiatan PTSL.</p>
      <table style="width:100%;margin-top:16px;font-size:9.5pt;">
        <tr>
          <td style="width:50%;vertical-align:top;">
            <strong>Masyarakat Pengumpul Data Fisik:</strong><br/><br/>
            1. .................................... ( ...................... )<br/><br/>
            2. .................................... ( ...................... )<br/><br/>
            3. .................................... ( ...................... )
          </td>
          <td style="width:50%;text-align:center;vertical-align:top;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Kepala Desa / Lurah ${valOrDots(d.raw?.kel, '................')},<br/><br/><br/><br/>
            ( ........................................ )<br/>
            <span style="font-size:8.5pt;">NIP. ..................................</span>
          </td>
        </tr>
      </table>
      <div style="text-align:center;margin-top:20px;font-size:9.5pt;">
        Mengetahui,<br/>
        <strong>Wakil Ketua Bidang Fisik Panitia Ajudikasi PTSL</strong><br/>
        Kantor Pertanahan Kota Bitung<br/><br/><br/>
        ( ........................................ )<br/>
        <span style="font-size:8.5pt;">NIP. ..................................</span>
      </div>
    </div>
  `;
}

function renderSanggahanPengumumanPtsl(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 103)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">
        SURAT SANGGAHAN / KEBERATAN ATAS PENGUMUMAN<br/>DATA FISIK DAN DATA YURIDIS
      </div>
      <p style="margin-bottom:10px;">
        Kepada Yth.<br/>
        <strong>Kepala Kantor Pertanahan Kota Bitung Cq. Ketua Panitia Ajudikasi</strong><br/>
        di – Tempat
      </p>
      <p>Saya yang bertanda tangan di bawah ini (Penyanggah):</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Penyanggah</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong></td></tr>
        <tr><td>Tempat / Tanggal Lahir &amp; Umur</td><td>:</td><td>${d.tanggalLahir || '........................'} (${valOrDots(d.raw?.umur, '...... Tahun')})</td></tr>
        <tr><td>Nomor Identitas (KTP / SIM)</td><td>:</td><td>${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>Alamat &amp; No. Telepon</td><td>:</td><td>${valOrDots(d.raw?.alamat)} · Telp: ${valOrDots(d.raw?.hp, '................')}</td></tr>
        <tr><td>Identitas Kuasa &amp; No. Surat Kuasa</td><td>:</td><td>${
          Boolean(d.dynState?.pakaiKuasa || d.raw?.kuasaNama?.trim())
            ? formatKuasaInlineSummary(d.raw, true)
            : '- (diajukan langsung oleh penyanggah)'
        }</td></tr>
      </table>
      <p style="margin-bottom:4px;">Dengan ini mengajukan sanggahan / keberatan atas Pengumuman Data Fisik dan Data Yuridis sebagai berikut:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nomor &amp; Tanggal Pengumuman</td><td style="width:3%;">:</td><td>${valOrDots(d.raw?.noDokPendukung, '............................................................')}</td></tr>
        <tr><td>Nama Terdaftar pada Pengumuman</td><td>:</td><td><strong>${valOrDots(d.raw?.pihakLain, '............................................................')}</strong></td></tr>
        <tr><td>Objek Sanggahan</td><td>:</td><td>[ &nbsp; ] Letak / Batas Bidang Tanah &nbsp;&nbsp; [ &nbsp; ] Luas Bidang &nbsp;&nbsp; [ &nbsp; ] Pemilikan / Penguasaan Hak</td></tr>
        <tr><td>Letak Bidang Tanah</td><td>:</td><td>${valOrDots(d.raw?.letak, '..................')}, Kel./Desa ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung (NIB: ${valOrDots(d.raw?.nib, '............')})</td></tr>
      </table>
      <div style="border:1px solid #64748b;padding:8px 10px;min-height:68px;margin-bottom:10px;font-size:9.5pt;">
        <strong>Alasan Sanggahan &amp; Bukti Pendukung yang Dilampirkan:</strong><br/>
        ${d.dasarPerolehan ? `Dasar bukti penyanggah: ${d.dasarPerolehan}.` : '........................................................................................................................................'}
      </div>
      <p style="text-align:justify;">Demikian surat sanggahan/keberatan ini disampaikan agar dapat ditindaklanjuti sesuai ketentuan peraturan perundang-undangan sebelum penetapan hak/penerbitan sertipikat.</p>
      <table style="width:100%;margin-top:16px;">
        <tr>
          <td style="width:54%;"></td>
          <td style="width:46%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            ${Boolean(d.dynState?.pakaiKuasa) && cleanKuasaNama(d.raw?.kuasaNama, d.raw?.pihakLain) ? 'Kuasa Penyanggah,' : 'Penyanggah / Kuasa,'}<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>( ${
              Boolean(d.dynState?.pakaiKuasa) && cleanKuasaNama(d.raw?.kuasaNama, d.raw?.pihakLain)
                ? esc(cleanKuasaNama(d.raw?.kuasaNama, d.raw?.pihakLain))
                : valOrDots(d.raw?.nama, '....................................')
            } )</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanPenggunaanInfoEl(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Petunjuk Teknis No. 5/Juknis-100.HK.02/VIII/2021 (hal. 27)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        SURAT PERNYATAAN PENGGUNAAN INFORMASI PERTANAHAN / NILAI TANAH ELEKTRONIK
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:14px;">
        (Khusus Pemohon Bukan Pemegang Sertipikat — Juknis No. 5/Juknis-100.HK.02/VIII/2021)
      </div>
      <p>Saya yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Pemohon &amp; NIK</td><td style="width:3%;">:</td><td><strong>${valOrDots(d.raw?.nama)}</strong> / NIK: ${valOrDots(d.raw?.nik)}</td></tr>
        <tr><td>Alamat &amp; Nomor Telepon</td><td>:</td><td>${valOrDots(d.raw?.alamat)} · Telp: ${valOrDots(d.raw?.hp, '................')}</td></tr>
        <tr><td>Objek Informasi (NIB / Koordinat / Cek Plot)</td><td>:</td><td>${d.nib || d.koordinat || valOrDots(d.raw?.noHak, '............................................')}</td></tr>
        <tr><td>Lokasi Bidang</td><td>:</td><td>Kel./Desa ${valOrDots(d.raw?.kel, '............')}, Kec. ${valOrDots(d.raw?.kec, '............')}, Kota Bitung</td></tr>
        <tr><td>Tujuan Permohonan Informasi</td><td>:</td><td>${valOrDots(d.raw?.penggunaan, 'Keperluan verifikasi nilai tanah / informasi pertanahan')}</td></tr>
      </table>
      <p style="margin-bottom:4px;">Dengan ini menyatakan dengan sesungguhnya bahwa:</p>
      <ol style="text-align:justify;padding-left:22px;margin:0 0 12px 0;">
        <li style="margin-bottom:6px;">Informasi pertanahan / nilai tanah yang diperoleh melalui layanan elektronik Kementerian ATR/BPN <strong>hanya digunakan sesuai tujuan permohonan yang dinyatakan</strong> di atas.</li>
        <li style="margin-bottom:6px;">Saya <strong>dilarang menyebarluaskan, menggandakan kepada pihak yang tidak berhak, atau memanipulasi dokumen elektronik hasil layanan</strong> sesuai ketentuan <strong>Pasal 263 KUHP</strong> dan <strong>Undang-Undang Informasi dan Transaksi Elektronik (UU ITE)</strong>, serta bertanggung jawab penuh atas segala akibat hukum yang timbul.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:54%;"></td>
          <td style="width:46%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Pemohon,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>( ${valOrDots(d.raw?.nama, '....................................')} )</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderBaAlihMediaWarkah(d: TemplateData): string {
  const emptyRows = [2, 3, 4, 5]
    .map(
      (n) =>
        `<tr><td style="text-align:center;">${n}</td><td style="height:20px;"></td><td></td><td></td><td></td><td></td><td></td></tr>`
    )
    .join('');
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran III &amp; IV SE No. 5/SE-100.TU.02.01/VIII/2019 (hal. 10–11) — Internal Kantah</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:3px;">
        BERITA ACARA ALIH MEDIA WARKAH &amp; DAFTAR ARSIP ALIH MEDIA
      </div>
      <div style="text-align:center;font-size:9pt;margin-bottom:12px;">
        Kantor Pertanahan Kota Bitung (Standar Digitalisasi SE No. 5/SE-100.TU.02.01/VIII/2019)
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:9.5pt;">
        <tr><td style="width:34%;">Nomor Berita Acara &amp; Tanggal</td><td style="width:3%;">:</td><td>${valOrDots(d.raw?.noDokPendukung, '........ / BA-AMW / 2026')} · Tanggal: ${d.tanggal || '................ 2026'}</td></tr>
        <tr><td>Unit Kerja / Seksi Pelaksana</td><td>:</td><td>Seksi Penetapan Hak dan Pendaftaran / Subbagian Tata Usaha</td></tr>
        <tr><td>Standar Penamaan File Digital</td><td>:</td><td><code>BT / SU / GU / SK / DI208</code> sesuai SE No. 5/SE-100.TU.02.01/VIII/2019</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.5pt;">
        Telah dilaksanakan kegiatan alih media (digitalisasi) warkah pertanahan dari media analog ke format digital beserta validasi keutuhan halaman dan penamaan file arsip sesuai daftar berikut:
      </p>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-7" style="font-size:8.5pt;margin-bottom:12px;">
          <thead>
            <tr style="background:#f0f2f5;">
              <th style="width:5%;text-align:center;">1. No</th>
              <th style="width:14%;">2. Jenis Warkah<br/><span style="font-weight:normal;">(BT/SU/GU/SK/DI208)</span></th>
              <th style="width:17%;">3. Nomor Hak / No. DI 208</th>
              <th style="width:19%;">4. Desa/Kel. &amp; Kecamatan</th>
              <th style="width:10%;text-align:center;">5. Jml Hal.</th>
              <th style="width:20%;">6. Nama File Digital</th>
              <th style="width:15%;">7. Ket. Validasi</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:center;">1</td>
              <td>BT / SU</td>
              <td>${valOrDots(d.raw?.noHak, '................')}</td>
              <td>${valOrDots(d.raw?.kel, '........')}, ${valOrDots(d.raw?.kec, '........')}</td>
              <td style="text-align:center;">......</td>
              <td>BT_${valOrDots(d.raw?.nib, 'NIB')}.pdf</td>
              <td>Valid / Sesuai</td>
            </tr>
            ${emptyRows}
          </tbody>
        </table>
      </div>
      <table style="width:100%;margin-top:18px;">
        <tr>
          <td style="width:50%;text-align:center;">
            Mengetahui,<br/>
            Pejabat Pengawas / Kepala Seksi,<br/><br/><br/><br/>
            ( ........................................ )<br/>
            <span style="font-size:8.5pt;">NIP. ..................................</span>
          </td>
          <td style="width:50%;text-align:center;">
            Bitung, ${d.tanggal || '............................ 2026'}<br/>
            Petugas Pelaksana Alih Media,<br/><br/><br/><br/>
            ( ........................................ )<br/>
            <span style="font-size:8.5pt;">NIP. ..................................</span>
          </td>
        </tr>
      </table>
    </div>
  `;
}

const PATCH_RENDER_MAP: Record<string, (d: TemplateData) => string> = {
  pernyataan_pertanian_99: renderPernyataanPertanian99,
  pernyataan_perkara_126: renderPernyataanPerkara126,
  pernyataan_bo_hgu: renderPernyataanPemilikManfaat,
  pelepasan_sebagian_hpl: renderPelepasanSebagianHpl,
  draft_akta_sppfbt_bh: renderDraftAktaSppfbtBadanHukum,
  pernyataan_bukan_aset_bmn: renderPernyataanBukanAsetBmn,
  pernyataan_wakaf_nazhir: renderPernyataanBebasSengketaWakaf,
  persetujuan_ganti_nazhir: renderPersetujuanGantiNazhir,
  keaslian_19: renderPernyataanKeaslian19,
  pernyataan_htel_lamp1: renderPernyataanHtelLampiran1,
  pernyataan_reputasi_176: renderPernyataanReputasiBaik176,
  kesediaan_pelepasan_ptp: renderKesediaanPelepasanPtp,
  pernyataan_rekonstruksi_17: renderPernyataanRekonstruksi17,
  komitmen_lsd_3tahun: renderKomitmenLsd3Tahun,
  permohonan_pnbp_25: renderPermohonanPnbp25,
  tandabatas_mha_14: renderTandaBatasMha14,
  sppfbt_mha_14: renderSppfbtMha14,
  blokir13: renderBlokir13,
  rencana_ptp: renderFormulirPtp12,
  kepmen1339: renderKepmen1339,
  hilang: renderSertipikatHilang59,
  pernyataan_merger: renderPernyataanMerger,
  pernyataan_ganti_nama: renderPernyataanGantiNama,
  formulir_pengaduan_4: renderFormulirPengaduan4,
  nazhir_sementara_tora: renderNazhirSementaraTora,
  bphtb_terutang_tora: renderBphtbTerutangTora,
  permohonan_lsd_lamp6: renderPermohonanLsdLamp6,
  pernyataan_perairan_198: renderPernyataanPerairan198,
  persetujuan_tora_bbt_lamp3: renderPersetujuanToraBbtLamp3,
  pelepasan_pengadaan_lxiii: renderPelepasanPengadaanLxiii,
  keberatan_znt_2026: renderKeberatanZnt2026,
  formulir_ppid_32: renderFormulirPpid32,
  daftar_pengeluaran_riil_tak: renderDaftarPengeluaranRiilTak,
  pernyataan_tutup_berkas_ukur: renderPernyataanTutupBerkasUkur,
  pernyataan_kurang_bayar_bphtb: renderPernyataanKurangBayarBphtb,
  // Upgrade v3.0.0 (+14 templates)
  daftar_perolehan_18: renderDaftarPerolehan18,
  pelepasan_hak_ixf: renderPelepasanHakIxf,
  ubah_poligon_ptp_20: renderUbahPoligonPtp20,
  kesediaan_rrr_sempadan: renderKesediaanRrrSempadan,
  persetujuan_kreditur_ht: renderPersetujuanKrediturHt,
  persetujuan_roya_parsial: renderPersetujuanRoyaParsial,
  akta_pembagian_waris_111: renderAktaPembagianWaris111,
  pernyataan_ahli_waris_111: renderPernyataanAhliWaris111,
  pemberitahuan_persetujuan_hpl: renderPemberitahuanPersetujuanHpl,
  kesediaan_serah_20persen_hgu: renderKesediaanSerah20PersenHgu,
  surat_keterangan_mbr_lurah: renderSuratKeteranganMbrLurah,
  permohonan_ubah_batal_pbt: renderPermohonanUbahBatalPbt,
  permohonan_izin_menteri_wna: renderPermohonanIzinMenteriWna,
  permohonan_izin_wakaf_pasal5: renderPermohonanIzinWakafPasal5,
  // Upgrade Gelombang 2 v2.13.0-wave2-addon (+4 templates -> 61 total)
  pernyataan_csr_tjsl: renderPernyataanCsrTjsl,
  pernyataan_pulau_kecil_17: renderPernyataanPulauKecil17,
  permohonan_ubah_komoditas_hgu: renderPermohonanUbahKomoditasHgu,
  pernyataan_hgb_mbr_bh: renderPernyataanHgbMbrBh,
  // Upgrade Juknis & SE Aktif v3.0.0-juknis-se-upgrade (+11 templates -> 72 total)
  permohonan_kkpr_nonberusaha: renderPermohonanKkprNonberusaha,
  permohonan_perpanjangan_pemutakhiran_kkpr: renderPermohonanPerpanjanganPemutakhiranKkpr,
  sptjm_kkpr_3_2025: renderSptjmKkpr32025,
  daftar_bukti_tanah_kkpr_vi: renderDaftarBuktiTanahKkprVi,
  sla_kjsb_17_2022: renderSlaKjsb172022,
  surat_ket_psr_non_hgu: renderSuratKetPsrNonHgu,
  formulir_pendaftaran_ptsl: renderFormulirPendaftaranPtsl,
  ba_tandabatas_gemapatas: renderBaTandabatasGemapatas,
  sanggahan_pengumuman_ptsl: renderSanggahanPengumumanPtsl,
  pernyataan_penggunaan_info_el: renderPernyataanPenggunaanInfoEl,
  ba_alih_media_warkah: renderBaAlihMediaWarkah,
};

// --- PRIMARY DOCUMENT RENDERERS ---

export function renderSuratPermohonanHTML(state: AppState): string {
  const f = state.form;
  const loc = resolveLocationLabels(f);
  const cfg = resolveServiceConfig(state.activeServiceId, state.dynState, f, state.schemeSelection);
  const srv = cfg.service;
  const companions = resolveCompanionDocs(state.activeServiceId, state.dynState, state.schemeSelection);
  const tgl = formatIndoDate(f.tanggal);

  let lampiranList = cfg.requirements.map((r) => `<li>${esc(r)}</li>`).join('');
  companions.forEach((k) => {
    const meta = COMPANION_CATALOG[k];
    if (meta) {
      lampiranList += `<li><strong>${esc(meta.title)}</strong> (${esc(meta.reg)})</li>`;
    }
  });

  const tujuanBlock =
    cfg.tujuanSuratHtml ||
    'Kepada Yth.<br/><strong>Kepala Kantor Pertanahan Kota Bitung</strong><br/>di –<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<strong>Bitung</strong>';
  const schemeLabel = cfg.scheme ? `<br/><span style="font-size:9.5pt;">Skema: <em>${esc(cfg.scheme.label)}</em></span>` : '';

  const isKuasa = Boolean(state.dynState.pakaiKuasa);
  const kNamaRaw = cleanKuasaNama(f.kuasaNama, f.pihakLain);
  const kNamaDisplay = valOrDots(kNamaRaw, '........................................');
  const kTglSurat = formatIndoDate(f.tglSuratKuasa || f.tanggal) || '............................ 2026';
  const kNoSurat = (f.noSuratKuasa || '').trim();
  const kuasaBlockHtml = isKuasa
    ? `
      <p style="text-align:justify; margin-top:6pt; margin-bottom:4pt;">
        Dalam hal ini bertindak selaku <strong>Kuasa</strong> dari <strong>${f.namaBH ? `${esc(f.namaBH)} (diwakili ${valOrDots(f.nama)})` : valOrDots(f.nama)}</strong> berdasarkan Surat Kuasa Khusus${kNoSurat ? ` Nomor <strong>${esc(kNoSurat)}</strong>` : ''} tanggal <strong>${esc(kTglSurat)}</strong>:
      </p>
      <table style="margin-left:12pt; width:96%;">
        <tr><td style="width:140pt;">Nama Penerima Kuasa</td><td style="width:10pt;">:</td><td><strong>${kNamaDisplay}</strong></td></tr>
        <tr><td>NIK Penerima Kuasa</td><td>:</td><td>${valOrDots(f.kuasaNik, '........................................')}</td></tr>
        <tr><td>Pekerjaan / Hubungan</td><td>:</td><td>${valOrDots(f.kuasaPekerjaan, '........................')}${f.kuasaHubungan?.trim() ? ` (${esc(f.kuasaHubungan.trim())})` : ''}</td></tr>
        <tr><td>Alamat Penerima Kuasa</td><td>:</td><td>${valOrDots(f.kuasaAlamat, '........................................')}</td></tr>
        ${f.kuasaHp?.trim() ? `<tr><td>No. HP / WhatsApp Kuasa</td><td>:</td><td>${esc(f.kuasaHp.trim())}</td></tr>` : ''}
      </table>`
    : '';
  const signerRole = isKuasa ? 'Kuasa Pemohon,' : 'Pemohon,';
  const signerName = isKuasa && kNamaRaw ? esc(kNamaRaw) : valOrDots(f.nama, '................................');

  return localizeInstitutionalText(`
    <div class="paper-sheet size-${state.paperSize}">
      <div style="text-align:right; margin-bottom:10pt;">${esc(loc.shortCity)}, ${esc(tgl)}</div>
      <table style="margin-bottom:10pt;">
        <tr>
          <td style="width:54%;">
            Perihal : <strong>Permohonan ${esc(srv.name)}</strong>${schemeLabel}<br/>
            Lampiran : 1 (Satu) Berkas
          </td>
          <td style="width:46%;">${tujuanBlock}</td>
        </tr>
      </table>
      <p style="text-align:justify;">Dengan hormat,</p>
      <p style="text-align:justify;">Yang bertanda tangan di bawah ini:</p>
      <table style="margin-left:12pt; width:96%;">
        <tr><td style="width:140pt;">Nama</td><td style="width:10pt;">:</td><td><strong>${valOrDots(f.nama)}</strong></td></tr>
        <tr><td>NIK / Identitas</td><td>:</td><td>${valOrDots(f.nik)}</td></tr>
        <tr><td>Umur / Agama</td><td>:</td><td>${valOrDots(f.umur, '...... Tahun')} / ${valOrDots(f.agama, '............')}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${valOrDots(f.pekerjaan)}</td></tr>
        ${f.namaBH ? `<tr><td>Badan Hukum / Instansi</td><td>:</td><td><strong>${esc(f.namaBH)}</strong>${f.jabatan ? ' (' + esc(f.jabatan) + ')' : ''}</td></tr>` : ''}
        ${f.npwp ? `<tr><td>NPWP / AHU / NIP</td><td>:</td><td>${esc(f.npwp)}</td></tr>` : ''}
        <tr><td>Alamat</td><td>:</td><td>${valOrDots(f.alamat)}</td></tr>
        <tr><td>No. HP / WhatsApp</td><td>:</td><td>${valOrDots(f.hp)}</td></tr>
      </table>
      ${kuasaBlockHtml}
      <p style="text-align:justify; margin-top:8pt;">
        Dengan ini mengajukan permohonan <strong>${esc(srv.name)}</strong> (${esc(srv.dasar)}) atas sebidang tanah yang terletak di:
      </p>
      <table style="margin-left:12pt; width:96%;">
        <tr><td style="width:140pt;">Jalan / Lingkungan</td><td style="width:10pt;">:</td><td>${valOrDots(f.letak)}</td></tr>
        <tr><td>Kelurahan / Kecamatan</td><td>:</td><td>Kelurahan/Desa ${valOrDots(f.kel)} · Kecamatan ${valOrDots(f.kec)} · ${esc(loc.kabKotaLabel)}${loc.provinsi ? `, ${esc(loc.provinsi)}` : ''}</td></tr>
        ${getPermohonanCoordRowHTML(state)}
        <tr><td>No. Hak / Alas Hak</td><td>:</td><td>${f.jenisHak ? esc(f.jenisHak) + ' ' : ''}${valOrDots(f.noHak)} (NIB: ${valOrDots(f.nib, '-')})</td></tr>
        <tr><td>Luas Tanah</td><td>:</td><td>± ${valOrDots(f.luas)}</td></tr>
        <tr><td>Dasar Perolehan</td><td>:</td><td>${valOrDots(f.dasarPerolehan)}</td></tr>
      </table>
      <p style="margin-top:8pt;">Sebagai bahan pertimbangan, bersama ini saya lampirkan:</p>
      <ol class="doc-ol">${lampiranList}</ol>
      <p style="text-align:justify;">Demikian permohonan ini saya ajukan dengan sebenarnya. Atas perhatian dan pelayanannya diucapkan terima kasih.</p>
      <table style="margin-top:16pt;">
        <tr>
          <td style="width:55%;"></td>
          <td style="width:45%; text-align:center;">
            Hormat saya,<br/>
            ${signerRole}<br/>
            <div class="meterai-box">Meterai Rp10.000</div><br/>
            <strong>( ${signerName} )</strong>
          </td>
        </tr>
      </table>
    </div>
  `, loc, esc);
}

export function renderCeklisLoketHTML(state: AppState): string {
  const f = state.form;
  const loc = resolveLocationLabels(f);
  const cfg = resolveServiceConfig(state.activeServiceId, state.dynState, f, state.schemeSelection);
  const companions = resolveCompanionDocs(state.activeServiceId, state.dynState, state.schemeSelection);
  let rows = '';
  let no = 1;

  cfg.requirements.forEach((req, idx) => {
    const chk =
      state.manualChecks[`${state.activeServiceId}_req_${idx}`] ||
      state.manualChecks[`${state.activeServiceId}_r_${idx}`]
        ? '☑'
        : '☐';
    rows += `<tr><td style="text-align:center;">${no++}</td><td>${esc(req)}</td><td style="text-align:center;">${chk}</td><td></td></tr>`;
  });
  companions.forEach((k) => {
    const meta = COMPANION_CATALOG[k];
    if (!meta) return;
    rows += `<tr style="background:#f2fff5;"><td style="text-align:center;">${no++}</td><td><strong>${esc(meta.title)}</strong><br/><span style="font-size:8.5pt;">${esc(meta.reg)}</span></td><td style="text-align:center;"><strong>☑ OTOMATIS</strong></td><td>Dibuat Sistem</td></tr>`;
  });

  return localizeInstitutionalText(`
    <div class="paper-sheet size-${state.paperSize}">
      <div class="doc-title">LEMBAR CEKLIS KELENGKAPAN BERKAS LOKET</div>
      <div class="doc-subtitle">${esc(loc.kantahName)} · Sahabat Tanah</div>
      <table style="margin-bottom:8pt;">
        <tr><td style="width:130pt;">Jenis Layanan</td><td>: <strong>${esc(cfg.service.name)}</strong> (${esc(cfg.service.id.toUpperCase())})</td></tr>
        ${cfg.scheme ? `<tr><td>Skema / Jalur</td><td>: ${esc(cfg.scheme.label)}</td></tr>` : ''}
        <tr><td>Nama Pemohon</td><td>: ${valOrDots(f.nama)}</td></tr>
        <tr><td>Letak Bidang</td><td>: Kel./Desa ${valOrDots(f.kel)}, Kec. ${valOrDots(f.kec)}, ${esc(loc.kabKotaLabel)}${loc.provinsi ? `, ${esc(loc.provinsi)}` : ''}</td></tr>
        <tr><td>Standar Waktu (SLA)</td><td>: ${esc(cfg.sla)} · Dasar: ${esc(cfg.service.dasar)}</td></tr>
      </table>
      <div class="doc-table-scroll">
        <table class="doc-border-table doc-table-cols-4" style="font-size:9.5pt;">
          <thead>
            <tr style="background:#f0f0f0;">
              <th style="width:7%; text-align:center;">No</th>
              <th style="width:55%;">Uraian Persyaratan Berkas</th>
              <th style="width:18%; text-align:center;">Status</th>
              <th style="width:20%;">Catatan Loket</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <table style="margin-top:20pt;">
        <tr>
          <td style="width:50%; text-align:center;">Pemohon / Pembawa Berkas,<br/><br/><br/><br/>( ${valOrDots(f.nama, '..........................')} )</td>
          <td style="width:50%; text-align:center;">${esc(loc.shortCity)}, ${esc(formatIndoDate(f.tanggal))}<br/>Petugas Loket Penerimaan,<br/><br/><br/>( ........................................ )</td>
        </tr>
      </table>
    </div>
  `, loc, esc);
}

export interface RenderDocOptions {
  exportSketchPng?: string;
  pageBreakBeforeSketch?: boolean;
  wordMode?: boolean;
}

export function renderCompanionDocHTML(
  state: AppState,
  key: string,
  opts?: RenderDocOptions
): string {
  const loc = resolveLocationLabels(state.form);
  return localizeInstitutionalText(renderCompanionDocHTMLRaw(state, key, opts), loc, esc);
}

export const LANDSCAPE_COMPANION_KEYS = new Set<string>([
  'daftar_perolehan_18',
  'daftar_bukti_tanah_kkpr_vi',
]);

export function isLandscapeCompanion(key: string): boolean {
  return LANDSCAPE_COMPANION_KEYS.has(key);
}

function renderCompanionDocHTMLRaw(
  state: AppState,
  key: string,
  opts?: RenderDocOptions
): string {
  const f = state.form;
  const tgl = formatIndoDate(f.tanggal);
  const s1 = parseWitness(f.saksi1);
  const s2 = parseWitness(f.saksi2);
  const isLargeOrHgu =
    Boolean(state.dynState.luasBesar1000) || ['s19', 's20', 's31', 's32'].includes(state.activeServiceId);

  if (key === 'kuasa') {
    return renderSuratKuasaKhusus(state);
  }

  if (PATCH_RENDER_MAP[key]) {
    const d = buildTemplateData(state);
    const isLandscape = isLandscapeCompanion(key);
    return `<div class="paper-sheet size-${state.paperSize}${isLandscape ? ' is-landscape' : ''}" data-orientation="${isLandscape ? 'landscape' : 'portrait'}">${PATCH_RENDER_MAP[key](d)}</div>`;
  }

  if (key === 'tandabatas16') {
    return `
      <div class="paper-sheet size-${state.paperSize}">
        <div style="text-align:right; font-size:8.5pt; font-style:italic; margin-bottom:4pt;">
          Lampiran I Permen ATR/BPN No. 16 Tahun 2021 jo. Lampiran I Juknis Pengukuran Berbasis Mitigasi Risiko 2021
        </div>
        <div class="doc-title">SURAT PERNYATAAN PEMASANGAN TANDA BATAS<br/>DAN PERSETUJUAN PEMILIK YANG BERBATASAN</div>
        <p>Yang bertanda tangan di bawah ini:</p>
        <table style="margin-left:10pt; width:96%;">
          <tr><td style="width:110pt;">Nama</td><td style="width:10pt;">:</td><td><strong>${valOrDots(f.nama)}</strong></td></tr>
          <tr><td>Umur</td><td>:</td><td>${valOrDots(f.umur, '.......... Tahun')}</td></tr>
          <tr><td>NIK</td><td>:</td><td>${valOrDots(f.nik)}</td></tr>
          <tr><td>Pekerjaan</td><td>:</td><td>${valOrDots(f.pekerjaan)}</td></tr>
          <tr><td>Alamat</td><td>:</td><td>${valOrDots(f.alamat)}</td></tr>
        </table>
        <p style="text-align:justify; margin-top:6pt;">
          Adalah pemilik tanah <strong>${valOrDots(f.noHak, '........................')}</strong> seluas ± <strong>${valOrDots(f.luas, '.......... m²')}</strong> yang terletak di ${valOrDots(f.letak, '........................')}, Desa/Kelurahan <strong>${valOrDots(f.kel)}</strong>, Kecamatan <strong>${valOrDots(f.kec)}</strong>, Kabupaten/Kota <strong>Kota Bitung</strong> berdasarkan <strong>${valOrDots(f.dasarPerolehan, '........................')}</strong>.
        </p>
        <p style="margin-bottom:2pt;">Dengan ini menyatakan bahwa tanah tersebut:</p>
        <ol class="doc-ol">
          <li>Telah dipasang patok/tanda batas dan pemeliharaannya menjadi tanggung jawab saya;</li>
          <li>Terhadap patok yang dipasang tersebut tidak ada pihak yang berkeberatan;</li>
          <li>Apabila ternyata luas hasil ukur lebih kecil dari luas yang tertulis pada alas hak/akta peralihan hak/surat-surat lain dalam berkas permohonan sertipikat, kami menerima luas hasil ukuran petugas Kantor Pertanahan; dan</li>
          <li>Apabila luas hasil pengukuran ternyata lebih besar dari yang tertulis pada alas hak/akta peralihan hak/surat-surat lain dalam berkas permohonan sertipikat, saya tidak mengambil hak orang lain dan tidak ada perolehan lain selain bukti pemilikan tersebut di atas, apabila ada gugatan/keberatan dari pihak lain, saya akan bertanggung jawab.</li>
        </ol>
        <p style="text-align:justify;">
          Demikian Surat Pernyataan ini saya buat dengan sebenarnya dengan penuh tanggung jawab dan saya bersedia mengangkat sumpah bila diperlukan, apabila pernyataan ini tidak benar saya bersedia dituntut di hadapan pihak yang berwenang.
        </p>
        <table style="width:100%; margin-top:8pt; table-layout:fixed; border-collapse:collapse;">
          <tr>
            <td style="width:56%; padding-right:12pt; vertical-align:top;">
              <strong>Menyetujui pemilik yang berbatasan:</strong>
              <table style="width:100%; margin-top:4pt; table-layout:fixed; border-collapse:collapse; font-size:9pt;">
                <tr>
                  <td style="width:36%; padding:3pt 2pt 1pt 0; vertical-align:top;">1. Sebelah Utara</td>
                  <td style="width:4%; padding:3pt 0 1pt 0; vertical-align:top;">:</td>
                  <td style="width:60%; padding:3pt 0 1pt 0; vertical-align:top; word-break:break-word;">${valOrDots(f.batasU, '..................')}</td>
                </tr>
                <tr>
                  <td style="padding:1pt 2pt 5pt 10pt; font-size:8.5pt; color:#333; vertical-align:bottom;">Tanda Tangan</td>
                  <td style="padding:1pt 0 5pt 0; font-size:8.5pt; vertical-align:bottom;">:</td>
                  <td style="padding:1pt 0 5pt 0; vertical-align:bottom;"><div style="border-bottom:0.75pt solid #000; height:14pt; width:92%;"></div></td>
                </tr>
                <tr>
                  <td style="padding:3pt 2pt 1pt 0; vertical-align:top;">2. Sebelah Timur</td>
                  <td style="padding:3pt 0 1pt 0; vertical-align:top;">:</td>
                  <td style="padding:3pt 0 1pt 0; vertical-align:top; word-break:break-word;">${valOrDots(f.batasT, '..................')}</td>
                </tr>
                <tr>
                  <td style="padding:1pt 2pt 5pt 10pt; font-size:8.5pt; color:#333; vertical-align:bottom;">Tanda Tangan</td>
                  <td style="padding:1pt 0 5pt 0; font-size:8.5pt; vertical-align:bottom;">:</td>
                  <td style="padding:1pt 0 5pt 0; vertical-align:bottom;"><div style="border-bottom:0.75pt solid #000; height:14pt; width:92%;"></div></td>
                </tr>
                <tr>
                  <td style="padding:3pt 2pt 1pt 0; vertical-align:top;">3. Sebelah Selatan</td>
                  <td style="padding:3pt 0 1pt 0; vertical-align:top;">:</td>
                  <td style="padding:3pt 0 1pt 0; vertical-align:top; word-break:break-word;">${valOrDots(f.batasS, '..................')}</td>
                </tr>
                <tr>
                  <td style="padding:1pt 2pt 5pt 10pt; font-size:8.5pt; color:#333; vertical-align:bottom;">Tanda Tangan</td>
                  <td style="padding:1pt 0 5pt 0; font-size:8.5pt; vertical-align:bottom;">:</td>
                  <td style="padding:1pt 0 5pt 0; vertical-align:bottom;"><div style="border-bottom:0.75pt solid #000; height:14pt; width:92%;"></div></td>
                </tr>
                <tr>
                  <td style="padding:3pt 2pt 1pt 0; vertical-align:top;">4. Sebelah Barat</td>
                  <td style="padding:3pt 0 1pt 0; vertical-align:top;">:</td>
                  <td style="padding:3pt 0 1pt 0; vertical-align:top; word-break:break-word;">${valOrDots(f.batasB, '..................')}</td>
                </tr>
                <tr>
                  <td style="padding:1pt 2pt 4pt 10pt; font-size:8.5pt; color:#333; vertical-align:bottom;">Tanda Tangan</td>
                  <td style="padding:1pt 0 4pt 0; font-size:8.5pt; vertical-align:bottom;">:</td>
                  <td style="padding:1pt 0 4pt 0; vertical-align:bottom;"><div style="border-bottom:0.75pt solid #000; height:14pt; width:92%;"></div></td>
                </tr>
              </table>
              <div style="font-size:8pt; font-style:italic; margin-top:4pt; line-height:1.3;">
                *melampirkan fotokopi KTP para pihak yang bersebelahan/berbatasan atau diketahui oleh Kepala Desa/Lurah.
              </div>
            </td>
            <td style="width:44%; padding-left:6pt; vertical-align:top; text-align:center;">
              Bitung, ${esc(tgl)}<br/>
              Yang membuat pernyataan,<br/>
              <div class="meterai-box">Meterai Rp10.000</div><br/>
              <strong>( ${valOrDots(f.nama, '............................')} )</strong>
              <div style="margin-top:14pt;">
                Mengetahui<br/>
                <span style="font-size:8pt;font-style:italic;">(diisi bila KTP tetangga berbatasan tidak dilampirkan)</span><br/>
                Kepala Desa / Lurah ${valOrDots(f.kel, '................')}<br/><br/><br/>
                ( ........................................ )<br/>
                NIP. ..................................
              </div>
            </td>
          </tr>
        </table>
        ${
          isLargeOrHgu
            ? `<div style="border:1px solid #000; background:#fcf4d6; padding:5pt; font-size:8.5pt; margin-top:6pt;">
                <strong>Catatan Khusus Bidang Luas Besar / HGU (Juknis 2021):</strong> Untuk bidang tanah skala luas / HGU, persetujuan batas tetangga yang bersebelahan dapat diwakili oleh Kepala Desa/Lurah, Camat, atau Aparat Pemerintahan terkait sesuai ketentuan Juknis Pengukuran Berbasis Mitigasi Risiko 2021.
              </div>`
            : ''
        }
        ${(() => {
          const hasSketchMap = (state.sketch.points || []).length >= 3;
          const breakBeforeHtml =
            opts?.pageBreakBeforeSketch && hasSketchMap
              ? opts?.wordMode
                ? '<br clear="all" style="page-break-before:always; mso-break-type:page-break;" />'
                : '<div class="hard-page-break" style="page-break-before:always; break-before:page; height:0; margin:0; padding:0;"></div>'
              : '';
          return `
            ${breakBeforeHtml}
            <div class="sketsa-box${hasSketchMap ? ' has-sketch-map' : ''}" style="break-inside:avoid; page-break-inside:avoid;">
              <table class="sketsa-keep-table" style="width:100%; margin:0; border-collapse:collapse; break-inside:avoid; page-break-inside:avoid;">
                <tbody>
                  <tr style="break-inside:avoid; page-break-inside:avoid;">
                    <td style="padding:0; border:0; break-inside:avoid; page-break-inside:avoid;">
                      <table style="width:100%; margin:0 0 4pt 0; border-collapse:collapse;">
                        <tr>
                          <td style="padding:0; font-weight:700; vertical-align:middle;">SKETSA BIDANG TANAH</td>
                          <td style="width:32pt; padding:0; text-align:right; font-weight:700; font-size:10pt; line-height:1;">U<br/>↑</td>
                        </tr>
                      </table>
                      ${buildPrintableSketchSvg(state.sketch, opts?.exportSketchPng)}
                      <div style="font-size:8.5pt; border-top:1px dashed #666; padding-top:4pt; margin-top:4pt;">
                        <strong>Informasi Sketsa Wajib:</strong>
                        1. Harus ada alamat jelas;
                        2. Gambaran lokasi tetangga batas (Utara, Timur, Selatan, Barat);
                        3. Lokasi relatif dari tempat umum (Masjid, Gereja, SPBU, Sekolah, dll.) atau unsur geografis (jalan, sungai, jembatan).
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          `;
        })()}
      </div>
    `;
  }

  if (key === 'sppfbt16') {
    const isPtslMode = state.activeServiceId === 's74' || Boolean(state.dynState.cond_sppfbt_mode_ptsl);
    return `
      <div class="paper-sheet size-${state.paperSize}">
        <div style="text-align:right; font-size:8.5pt; font-style:italic; margin-bottom:4pt;">
          ${
            isPtslMode
              ? 'Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 96–97) jo. Lampiran III Permen ATR/BPN No. 16 Tahun 2021'
              : 'Lampiran III Permen ATR/BPN No. 16 Tahun 2021 (Pasal 76A ayat 4–7)'
          }
        </div>
        <div class="doc-title">SURAT PERNYATAAN PENGUASAAN FISIK BIDANG TANAH<br/>${
          isPtslMode
            ? '(MODE PTSL — JUKNIS 3/2023 HAL. 96–97)'
            : '(SPORADIK: MEMUAT KLAUSUL TIDAK SENGKETA)'
        }</div>
        <p>Saya yang bertanda tangan di bawah ini:</p>
        <table style="margin-left:10pt; width:96%;">
          <tr><td style="width:110pt;">Nama</td><td style="width:10pt;">:</td><td><strong>${valOrDots(f.nama)}</strong></td></tr>
          <tr><td>NIK</td><td>:</td><td>${valOrDots(f.nik)}</td></tr>
          <tr><td>Agama</td><td>:</td><td>${valOrDots(f.agama, '........................')}</td></tr>
          <tr><td>Umur</td><td>:</td><td>${valOrDots(f.umur, '.......... Tahun')}</td></tr>
          <tr><td>Pekerjaan</td><td>:</td><td>${valOrDots(f.pekerjaan)}</td></tr>
          <tr><td>Alamat</td><td>:</td><td>${valOrDots(f.alamat)}</td></tr>
        </table>
        <p style="margin-top:6pt; margin-bottom:2pt;">Dengan ini menyatakan dengan sesungguhnya serta dengan iktikad baik bahwa saya menguasai/memiliki sebidang tanah yang terletak di:</p>
        <table style="margin-left:10pt; width:96%;">
          <tr><td style="width:130pt;">Jalan / RT-RW</td><td style="width:10pt;">:</td><td>${valOrDots(f.letak)}</td></tr>
          <tr><td>Desa / Kelurahan</td><td>:</td><td>${valOrDots(f.kel)}</td></tr>
          <tr><td>Kecamatan</td><td>:</td><td>${valOrDots(f.kec)}</td></tr>
          <tr><td>Kabupaten / Kota</td><td>:</td><td>Kota Bitung</td></tr>
          <tr><td>NIB / Luas</td><td>:</td><td>NIB: ${valOrDots(f.nib, '................')} · Luas: ± ${valOrDots(f.luas)}</td></tr>
          <tr><td>Status Tanah</td><td>:</td><td>${valOrDots(f.dasarPerolehan, 'Tanah Bekas Milik Adat / Alas Hak Terlampir')}</td></tr>
          <tr><td>Dipergunakan untuk</td><td>:</td><td>${valOrDots(f.penggunaan)}</td></tr>
        </table>
        <table style="margin-left:10pt; width:96%; margin-top:4pt;">
          <tr><td style="width:130pt;">Batas-batas Tanah</td><td style="width:10pt;">:</td><td>
            Utara: ${valOrDots(f.batasU, '.............')} &nbsp;|&nbsp; Timur: ${valOrDots(f.batasT, '.............')}<br/>
            Selatan: ${valOrDots(f.batasS, '.............')} &nbsp;|&nbsp; Barat: ${valOrDots(f.batasB, '.............')}
          </td></tr>
        </table>
        <p style="margin-top:6pt; margin-bottom:2pt;">Bahwa bidang tanah tersebut:</p>
        <ol class="doc-ol">
          <li>benar milik saya bukan milik orang lain dan statusnya adalah tanah bekas milik adat / sesuai alas hak terlampir;</li>
          <li>telah saya kuasai sejak tahun <strong>${valOrDots(f.tahunKuasai, '..........')}</strong>;</li>
          <li>saya peroleh dari <strong>${valOrDots(f.perolehDari, '..........................')}</strong> sejak tahun <strong>${valOrDots(f.tahunKuasai, '..........')}</strong> *);</li>
          <li>saya kuasai dengan iktikad baik dan secara terbuka oleh saya sebagai yang berhak atas bidang tanah tersebut;</li>
          <li>tidak terdapat keberatan dari pihak lain atas tanah yang dimiliki dan/atau tidak dalam keadaan sengketa baik sengketa batas ataupun sengketa penguasaan/pemilikan;</li>
          <li>tidak dijadikan/menjadi jaminan sesuatu utang;</li>
          <li>bukan aset Pemerintah/Pemerintah Daerah/Badan Usaha Milik Negara/Badan Usaha Milik Daerah;</li>
          <li>tidak berada dalam Kawasan hutan${isPtslMode ? ' dan tidak berada pada areal Peta Indikatif Penghentian Pemberian Izin Baru (PIPPIB)' : ''};${isPtslMode ? '' : ' dan'}</li>
          ${
            isPtslMode
              ? `<li>tanda batas bidang tanah telah dipasang dan disepakati bersama tetangga berbatasan (GEMAPATAS) serta bersedia memelihara tanda batas tersebut;</li>
                 <li>tidak keberatan untuk dilakukan pengukuran, pengumpulan data yuridis, dan pendaftaran tanah melalui program PTSL serta bersedia membayar BPHTB/PPh atau menandatangani surat pernyataan terutang sesuai ketentuan; dan</li>
                 <li>tidak tumpang tindih dengan hak atas tanah pihak lain, tidak termasuk tanah terlantar, serta bersedia sertipikat yang diterbitkan dibatalkan apabila pernyataan ini tidak benar. **)</li>`
              : `<li>tidak tumpang tindih dengan hak atas tanah pihak lain serta tidak termasuk tanah terlantar. **)</li>`
          }
        </ol>
        <p style="text-align:justify;">
          Surat pernyataan ini saya buat dengan sebenar-benarnya dengan penuh tanggung jawab baik secara perdata maupun pidana, apabila di kemudian hari terdapat unsur-unsur yang tidak dibenarkan dalam pernyataan ini maka segala akibat yang timbul menjadi tanggung jawab saya dan bersedia dituntut sesuai dengan ketentuan peraturan perundang-undangan serta tidak akan melibatkan pihak lain dan saya bersedia sertipikat yang saya terima dibatalkan oleh pejabat yang berwenang.
        </p>
        <p style="margin-bottom:2pt;">Demikian surat pernyataan ini dibuat dengan disaksikan oleh:</p>
        <table style="margin-left:10pt; width:96%; font-size:9.5pt;">
          <tr>
            <td style="width:50%;">
              <strong>1. Saksi I</strong><br/>
              Nama: ${esc(s1.nama)}<br/>
              Umur: ${esc(s1.umur)}<br/>
              Pekerjaan: ${esc(s1.pekerjaan)}<br/>
              Alamat: Kel. ${valOrDots(f.kel)}
            </td>
            <td style="width:50%;">
              <strong>2. Saksi II</strong><br/>
              Nama: ${esc(s2.nama)}<br/>
              Umur: ${esc(s2.umur)}<br/>
              Pekerjaan: ${esc(s2.pekerjaan)}<br/>
              Alamat: Kel. ${valOrDots(f.kel)}
            </td>
          </tr>
        </table>
        <table style="margin-top:10pt;">
          <tr>
            <td style="width:50%; text-align:center;">
              Saksi-saksi:<br/><br/>
              1. _______________________<br/>
              (${esc(s1.nama)})<br/><br/>
              2. _______________________<br/>
              (${esc(s2.nama)})
            </td>
            <td style="width:50%; text-align:center;">
              Bitung, ${esc(tgl)}<br/>
              Yang membuat pernyataan,<br/>
              <div class="meterai-box">Meterai Rp10.000${isPtslMode ? ' *)' : ''}</div><br/>
              <strong>( ${valOrDots(f.nama, '............................')} )</strong>
            </td>
          </tr>
        </table>
        <div class="doc-footnote">
          Catatan Lampiran III Permen 16/2021: Saksi berjumlah 2 (dua) orang dari lingkungan setempat yang tidak mempunyai hubungan keluarga dengan pemohon sampai dengan derajat kedua baik dalam kekerabatan vertikal maupun horizontal (Pasal 76A ayat (6) huruf a). *) Menggambarkan tahun penguasaan/perolehan selama 20 (dua puluh) tahun atau lebih secara berturut-turut oleh pemohon dan pendahulu-pendahulunya. **) Tambahkan apabila diperlukan pernyataan tambahan.
          ${
            isPtslMode
              ? `<br/><strong>Catatan Resmi Pengecualian Meterai Rp10.000 (Juknis No. 3/Juknis-HK.02/III/2023 hal. 96–97):</strong> Pembubuhan meterai Rp10.000 pada SPPFBT PTSL dikecualikan apabila memenuhi salah satu dari 4 kondisi: (1) pemohon tidak bersedia menandatangani surat pernyataan BPHTB/PPh terutang; (2) objek tanah berada di areal PIPPIB; (3) pemohon tidak bersedia diterbitkan sertipikat (hanya pencatatan K3); atau (4) ketersediaan anggaran kegiatan hanya sampai tahap pengumpulan data pertanahan (puldatan).`
              : ''
          }
        </div>
      </div>
    `;
  }

  if (key === 'tidaksengketa_besar') {
    return `
      <div class="paper-sheet size-${state.paperSize}">
        <div style="text-align:right; font-size:8.5pt; font-style:italic; margin-bottom:4pt;">
          Lampiran VI Butir 8 Juknis Pengukuran Berbasis Mitigasi Risiko 2021 (Luas &gt; 1.000 Ha)
        </div>
        <div class="doc-title">SURAT PERNYATAAN TIDAK SENGKETA</div>
        <p>Yang bertanda tangan di bawah ini:</p>
        <table style="margin-left:10pt; width:96%;">
          <tr><td style="width:120pt;">Nama</td><td style="width:10pt;">:</td><td><strong>${valOrDots(f.nama)}</strong></td></tr>
          <tr><td>NIK / Jabatan</td><td>:</td><td>${valOrDots(f.nik)} / ${valOrDots(f.jabatan || f.pekerjaan)}</td></tr>
          <tr><td>Alamat</td><td>:</td><td>${valOrDots(f.alamat)}</td></tr>
        </table>
        <p style="text-align:justify; margin-top:8pt;">
          Dengan ini menyatakan dengan sesungguhnya bahwa bidang tanah yang dimohonkan pengukuran seluas ± <strong>${valOrDots(f.luas, '> 1.000 Ha')}</strong> yang terletak di Kelurahan ${valOrDots(f.kel)}, Kecamatan ${valOrDots(f.kec)}, Kota Bitung, berdasarkan ${valOrDots(f.dasarPerolehan)}:
        </p>
        <ol class="doc-ol">
          <li>Telah dikuasai secara fisik dan tidak sedang dalam sengketa batas, sengketa penguasaan, maupun perkara di pengadilan dengan pihak manapun;</li>
          <li>Daftar koordinat tugu batas, rekapitulasi perolehan lahan, dan data spasial (.shp/.dwg) yang diserahkan adalah benar dan sesuai kondisi lapangan;</li>
          <li>Apabila di kemudian hari timbul keberatan atau gugatan dari pihak lain, pemohon bertanggung jawab penuh secara hukum perdata maupun pidana serta membebaskan Kantor Pertanahan dari segala tuntutan.</li>
        </ol>
        <table style="margin-top:20pt;">
          <tr>
            <td style="width:50%;"></td>
            <td style="width:50%; text-align:center;">
              Bitung, ${esc(tgl)}<br/>
              Yang membuat pernyataan,<br/>
              <div class="meterai-box">Meterai Rp10.000</div><br/>
              <strong>( ${valOrDots(f.nama, '............................')} )</strong>
            </td>
          </tr>
        </table>
      </div>
    `;
  }

  const meta = COMPANION_CATALOG[key] || { title: 'Surat Pernyataan', reg: 'Kantor Pertanahan Kota Bitung' };
  let bodyPoints = '';
  if (key === 'sppfbt') {
    bodyPoints = `
      <ol class="doc-ol">
        <li>Bidang tanah tersebut benar dikuasai secara fisik dan terbuka dengan iktikad baik;</li>
        <li>Tidak terdapat sengketa batas maupun sengketa kepemilikan;</li>
        <li>Bukan merupakan aset Pemerintah/Pemda/BUMN/BUMD;</li>
        <li>Tidak berada dalam kawasan hutan dan tidak tumpang tindih dengan hak lain;</li>
        <li>Tidak sedang menjadi jaminan utang atau sita pengadilan;</li>
        <li>Tanda batas telah dipasang dan disetujui pemilik yang berbatasan;</li>
        <li>Luas hasil pengukuran petugas Kantor Pertanahan diterima sepenuhnya;</li>
        <li>Seluruh bukti perolehan tanah yang dilampirkan adalah asli dan sah;</li>
        <li>Memenuhi ketentuan pembatasan luas kepemilikan tanah (absentee/maksimum);</li>
        <li>Bersedia bertanggung jawab secara perdata dan pidana atas kebenaran pernyataan ini;</li>
        <li>Bersedia dilakukan pembatalan hak apabila di kemudian hari terbukti tidak benar.</li>
      </ol>`;
  } else {
    bodyPoints = `<p style="text-align:justify;">Menyatakan dengan sebenarnya terkait permohonan <strong>${esc(getServiceById(state.activeServiceId).name)}</strong> atas bidang tanah di Kel. ${valOrDots(f.kel)}, Kec. ${valOrDots(f.kec)}, Kota Bitung (${valOrDots(f.noHak)}, luas ± ${valOrDots(f.luas)}), bahwa seluruh dokumen dan keterangan yang diserahkan adalah benar, sah, tidak dalam sengketa, serta sesuai dengan ketentuan <strong>${esc(meta.reg)}</strong>. Apabila di kemudian hari ditemukan ketidakbenaran, saya bersedia bertanggung jawab penuh secara perdata maupun pidana.</p>`;
  }

  return `
    <div class="paper-sheet size-${state.paperSize}">
      <div style="text-align:right; font-size:8.5pt; font-style:italic; margin-bottom:4pt;">${esc(meta.reg)}</div>
      <div class="doc-title">${esc(meta.title)}</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="margin-left:10pt; width:96%;">
        <tr><td style="width:110pt;">Nama</td><td style="width:10pt;">:</td><td><strong>${valOrDots(f.nama)}</strong></td></tr>
        <tr><td>NIK</td><td>:</td><td>${valOrDots(f.nik)}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${valOrDots(f.pekerjaan)}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${valOrDots(f.alamat)}</td></tr>
      </table>
      <div style="margin-top:8pt;">${bodyPoints}</div>
      <table style="margin-top:20pt;">
        <tr>
          <td style="width:50%;"></td>
          <td style="width:50%; text-align:center;">
            Bitung, ${esc(tgl)}<br/>
            Yang membuat pernyataan,<br/>
            <div class="meterai-box">Meterai Rp10.000</div><br/>
            <strong>( ${valOrDots(f.nama, '............................')} )</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

export function renderSuratKuasaKhusus(state: AppState): string {
  const f = state.form;
  const srv = getServiceById(state.activeServiceId);
  const meta = COMPANION_CATALOG['kuasa'];
  const loc = resolveLocationLabels(f);
  const kota = loc.shortCity;
  const kantahLabel = f.kabKota?.trim()
    ? `Kantor Pertanahan ${f.kabKota.trim()}`
    : 'Kantor Pertanahan Kota Bitung';
  const isBadanHukum = Boolean(f.namaBH && f.namaBH.trim().length > 0);

  // Clean Penerima Kuasa fallback (prevents double-parentheses bug if falling back from pihakLain)
  const rawKuasaNama = cleanKuasaNama(f.kuasaNama, f.pihakLain);
  const kuasaNama = valOrDots(rawKuasaNama, '........................................');
  const tglSurat = formatIndoDate(f.tglSuratKuasa || f.tanggal) || '............................ 2026';
  const noSuratRow = f.noSuratKuasa?.trim()
    ? `<div style="text-align:center; font-size:9.5pt; margin-top:-4pt; margin-bottom:7pt;">Nomor : <strong>${esc(f.noSuratKuasa.trim())}</strong></div>`
    : `<div style="text-align:center; font-size:9pt; margin-top:-4pt; margin-bottom:7pt; color:#475569;">Nomor : ........................................ <em>(diisi bila ada / Badan Hukum)</em></div>`;

  const luasClean = (f.luas || '').replace(/\s*m²/gi, '').replace(/\s*m2/gi, '').trim();

  const pemberiBlock = isBadanHukum
    ? `
      <table style="margin-left:8pt; width:97%; border-collapse:collapse; font-size:10pt;">
        <tr><td style="width:128pt; vertical-align:top; padding:1pt 3pt;">Nama</td><td style="width:10pt; vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;"><strong>${valOrDots(f.nama)}</strong></td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">NIK</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.nik)}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Jabatan</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.jabatan || f.pekerjaan, 'Direktur Utama / Pengurus')}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Badan Hukum / Usaha</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;"><strong>${esc(f.namaBH)}</strong> (NPWP: ${valOrDots(f.npwp, '........................')})</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Dasar Kewenangan</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.kuasaDasarBH, 'Akta Pendirian / Perubahan Terakhir No. .......... tanggal ..........')}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Alamat Kedudukan</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.alamat)}</td></tr>
      </table>
      <p style="text-align:justify; margin:4pt 0 6pt 0; font-size:10pt;">
        Dalam hal ini bertindak dalam jabatannya tersebut di atas, oleh karenanya sah bertindak untuk dan atas nama <strong>${esc(f.namaBH)}</strong>, selanjutnya disebut sebagai <strong>PEMBERI KUASA</strong>.
      </p>`
    : `
      <table style="margin-left:8pt; width:97%; border-collapse:collapse; font-size:10pt;">
        <tr><td style="width:128pt; vertical-align:top; padding:1pt 3pt;">Nama</td><td style="width:10pt; vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;"><strong>${valOrDots(f.nama)}</strong></td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">NIK</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.nik)}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Umur / Pekerjaan</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.umur, '....')} Tahun / ${valOrDots(f.pekerjaan)}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Alamat</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.alamat)}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">No. HP / WhatsApp</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.hp, '........................')}</td></tr>
      </table>
      <p style="text-align:justify; margin:4pt 0 6pt 0; font-size:10pt;">
        Dalam hal ini bertindak untuk diri sendiri selaku pemilik/pemohon yang sah, selanjutnya disebut sebagai <strong>PEMBERI KUASA</strong>.
      </p>`;

  const substitusiText =
    f.kuasaHakSubstitusi === 'dengan'
      ? 'Surat Kuasa ini diberikan <strong>dengan hak substitusi terbatas</strong> untuk keperluan administrasi loket, kecuali untuk menandatangani surat pernyataan yang bersifat pribadi/hukum.'
      : 'Surat Kuasa ini diberikan <strong>tanpa hak substitusi</strong> (tidak dapat dialihkan kembali kepada pihak ketiga).';

  const masaBerlakuText = f.kuasaMasaBerlaku?.trim()
    ? esc(f.kuasaMasaBerlaku.trim())
    : 'sejak tanggal ditandatangani sampai dengan diterbitkannya dan diterimanya produk hasil layanan dimaksud, atau sampai dicabut secara tertulis oleh PEMBERI KUASA';

  return `
    <div class="paper-sheet size-${state.paperSize}" style="font-size:10pt; line-height:1.38;">
      <div style="text-align:right; font-size:7.8pt; font-style:italic; margin-bottom:3pt; color:#334155;">${esc(meta.reg)}</div>
      <div class="doc-title" style="margin-bottom:5pt; font-size:11pt;">SURAT KUASA KHUSUS<br/>PENGURUSAN BERKAS PERTANAHAN</div>
      ${noSuratRow}

      <p style="margin-bottom:3pt; font-size:10pt;">Yang bertanda tangan di bawah ini:</p>
      ${pemberiBlock}

      <p style="margin-bottom:3pt; font-size:10pt;">Dengan ini secara sadar dan tanpa paksaan dari pihak mana pun memberikan kuasa khusus kepada:</p>
      <table style="margin-left:8pt; width:97%; border-collapse:collapse; font-size:10pt;">
        <tr><td style="width:128pt; vertical-align:top; padding:1pt 3pt;">Nama Lengkap</td><td style="width:10pt; vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;"><strong>${kuasaNama}</strong></td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">NIK</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.kuasaNik, '........................................')}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Tempat, Tanggal Lahir</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.kuasaTtl, '........................................')}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Pekerjaan / Jabatan</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.kuasaPekerjaan, '........................................')}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Alamat</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.kuasaAlamat, '........................................')}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">No. HP / WhatsApp</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.kuasaHp, '........................................')}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Hubungan / Status</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.kuasaHubungan, 'Keluarga / Karyawan / Staf PPAT / Kuasa Khusus')}</td></tr>
      </table>
      <p style="text-align:justify; margin:4pt 0 6pt 0; font-size:10pt;">
        Selanjutnya disebut sebagai <strong>PENERIMA KUASA</strong>.
      </p>

      <div style="text-align:center; font-weight:bold; letter-spacing:4pt; margin:6pt 0; border-top:1px solid #94a3b8; border-bottom:1px solid #94a3b8; padding:2.5pt 0; font-size:10pt;">
        K H U S U S
      </div>

      <p style="text-align:justify; margin-bottom:3pt; font-size:10pt;">
        Untuk dan atas nama serta kepentingan PEMBERI KUASA dalam mengurus permohonan layanan <strong>${esc(srv.name)}</strong> pada <strong>${esc(kantahLabel)}</strong> atas objek bidang tanah sebagai berikut:
      </p>
      <table style="margin-left:8pt; width:97%; border-collapse:collapse; margin-bottom:5pt; font-size:10pt;">
        <tr><td style="width:128pt; vertical-align:top; padding:1pt 3pt;">Jenis &amp; Nomor Hak / Alas Hak</td><td style="width:10pt; vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.jenisHak, '............')} / ${valOrDots(f.noHak || f.dasarPerolehan, '........................')}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">NIB / Luas Bidang</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">NIB: ${valOrDots(f.nib, '................')} &nbsp;|&nbsp; Luas: &plusmn; ${valOrDots(luasClean, '........')} m&sup2;</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Letak Bidang Tanah</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;">${valOrDots(f.letak, '....................')}, Kel./Desa ${valOrDots(f.kel)}, Kec. ${valOrDots(f.kec)}, ${valOrDots(f.kabKota || 'Kota Bitung')}</td></tr>
        <tr><td style="vertical-align:top; padding:1pt 3pt;">Pemegang Hak / Pemohon</td><td style="vertical-align:top; padding:1pt 2pt;">:</td><td style="padding:1pt 3pt;"><strong>${isBadanHukum ? esc(f.namaBH) : valOrDots(f.nama)}</strong></td></tr>
      </table>

      <p style="text-align:justify; margin-bottom:2pt; font-size:10pt;">Sehubungan dengan hal tersebut, PENERIMA KUASA diberi wewenang untuk:</p>
      <ol style="margin:0 0 5pt 16pt; padding-left:4pt; text-align:justify; font-size:9.5pt;">
        <li style="margin-bottom:1.5pt;">Mendaftarkan dan menyerahkan berkas permohonan beserta seluruh dokumen persyaratan kepada ${esc(kantahLabel)} dan/atau instansi terkait;</li>
        <li style="margin-bottom:1.5pt;">Memberikan keterangan administratif, mendampingi petugas, serta menunjukkan letak/tanda batas bidang tanah di lapangan apabila diperlukan;</li>
        <li style="margin-bottom:1.5pt;">Menerima Surat Perintah Setor (SPS), melakukan penyetoran biaya resmi PNBP melalui bank persepsi, dan menerima bukti setor (NTPN);</li>
        <li style="margin-bottom:1.5pt;">Melengkapi atau memperbaiki kekurangan dokumen administratif serta menandatangani tanda terima berkas dan dokumen terkait pengurusan;</li>
        <li style="margin-bottom:1.5pt;">Mengambil Sertipikat / Sertipikat-el, Peta Bidang Tanah, Surat Keterangan, atau produk hasil layanan dimaksud setelah selesai diterbitkan dan menyerahkannya kepada PEMBERI KUASA.</li>
      </ol>

      <p style="text-align:justify; margin-bottom:2pt; font-size:9.5pt;"><strong>Batasan Kuasa &amp; Ketentuan Hukum:</strong></p>
      <ul style="margin:0 0 5pt 16pt; padding-left:4pt; text-align:justify; font-size:9pt;">
        <li style="margin-bottom:1.5pt;"><strong>Bukan Kuasa Mutlak:</strong> Kuasa ini diberikan semata-mata untuk pengurusan administrasi permohonan layanan di atas, dapat dicabut sewaktu-waktu oleh PEMBERI KUASA, dan <strong>tidak mencakup wewenang</strong> untuk menjual, memindahtangankan, menghibahkan, menjaminkan, menyewakan, atau melepaskan hak atas tanah dimaksud (Pasal 39 ayat (1) huruf d PP No. 24/1997 jo. Instruksi Mendagri No. 14/1982).</li>
        <li style="margin-bottom:1.5pt;">${substitusiText}</li>
        <li><strong>Masa Berlaku:</strong> Surat Kuasa ini berlaku ${masaBerlakuText}. Segala tindakan yang melampaui batas kuasa menjadi tanggung jawab pribadi PENERIMA KUASA (Pasal 1797 KUHPerdata).</li>
      </ul>

      <p style="text-align:justify; margin-bottom:7pt; font-size:9.5pt;">
        Demikian Surat Kuasa Khusus ini dibuat dengan sebenar-benarnya dan ditandatangani oleh kedua belah pihak untuk dipergunakan sebagaimana mestinya.
      </p>

      <table style="width:100%; margin-top:4pt; border-collapse:collapse; font-size:9.5pt;">
        <tr>
          <td style="width:48%; text-align:center; vertical-align:top;">
            <br/>
            <strong>PENERIMA KUASA,</strong>
            <div style="height:46pt;"></div>
            <strong>( ${kuasaNama} )</strong>
          </td>
          <td style="width:4%;"></td>
          <td style="width:48%; text-align:center; vertical-align:top;">
            ${esc(kota)}, ${esc(tglSurat)}<br/>
            <strong>PEMBERI KUASA,</strong><br/>
            ${isBadanHukum ? `<span style="font-size:8.5pt;">${esc(f.jabatan || 'Direktur Utama')} ${esc(f.namaBH)}</span><br/>` : ''}
            <div class="meterai-box" style="margin:5pt auto;">Meterai Rp10.000</div><br/>
            <strong>( ${valOrDots(f.nama)} )</strong>
          </td>
        </tr>
      </table>

      <div style="margin-top:8pt; padding-top:4pt; border-top:1px dotted #94a3b8; font-size:7.8pt; color:#475569; text-align:justify;">
        <strong>Lampiran Wajib Loket:</strong> (1) Fotokopi KTP Pemberi Kuasa &amp; Penerima Kuasa (membawa KTP asli untuk dicocokkan petugas loket); (2) Fotokopi Akta Pendirian/Perubahan terakhir &amp; SK Kemenkumham apabila Pemberi Kuasa adalah Badan Hukum.
      </div>
    </div>
  `;
}

export function buildPackageSheetsHTML(
  state: AppState,
  opts?: RenderDocOptions
): string[] {
  const companions = resolveCompanionDocs(
    state.activeServiceId,
    state.dynState,
    state.schemeSelection
  );
  const sheets: string[] = [
    renderSuratPermohonanHTML(state),
    renderCeklisLoketHTML(state),
  ];
  companions.forEach((k) => {
    sheets.push(renderCompanionDocHTML(state, k, opts));
  });
  return sheets;
}

export function buildFullPackageHTML(
  state: AppState,
  opts?: RenderDocOptions
): string {
  return buildPackageSheetsHTML(state, opts).join(
    '<div style="page-break-before:always;"></div>'
  );
}
