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

function terbilangBulat(n: number): string {
  const angka = [
    '',
    'satu',
    'dua',
    'tiga',
    'empat',
    'lima',
    'enam',
    'tujuh',
    'delapan',
    'sembilan',
    'sepuluh',
    'sebelas',
  ];
  const num = Math.floor(Math.abs(n));
  if (num === 0) return 'nol';
  if (num < 12) return angka[num];
  if (num < 20) return `${terbilangBulat(num - 10)} belas`;
  if (num < 100) {
    const sisa = num % 10;
    return `${terbilangBulat(Math.floor(num / 10))} puluh${sisa ? ' ' + terbilangBulat(sisa) : ''}`;
  }
  if (num < 200) return `seratus${num - 100 ? ' ' + terbilangBulat(num - 100) : ''}`;
  if (num < 1000) {
    const sisa = num % 100;
    return `${terbilangBulat(Math.floor(num / 100))} ratus${sisa ? ' ' + terbilangBulat(sisa) : ''}`;
  }
  if (num < 2000) return `seribu${num - 1000 ? ' ' + terbilangBulat(num - 1000) : ''}`;
  if (num < 1_000_000) {
    const sisa = num % 1000;
    return `${terbilangBulat(Math.floor(num / 1000))} ribu${sisa ? ' ' + terbilangBulat(sisa) : ''}`;
  }
  if (num < 1_000_000_000) {
    const sisa = num % 1_000_000;
    return `${terbilangBulat(Math.floor(num / 1_000_000))} juta${sisa ? ' ' + terbilangBulat(sisa) : ''}`;
  }
  const sisa = num % 1_000_000_000;
  return `${terbilangBulat(Math.floor(num / 1_000_000_000))} miliar${sisa ? ' ' + terbilangBulat(sisa) : ''}`;
}

export function luasToTerbilangM2(raw: string | undefined): string {
  const txt = String(raw || '').trim();
  if (!txt) return '';
  const isHa = /\b(ha|hektar|hektare)\b/i.test(txt);
  const cleaned = txt
    .replace(/±/g, '')
    .replace(/\b(m2|m²|meter\s*persegi|ha|hektar|hektare)\b/gi, '')
    .trim();
  if (!cleaned) return '';
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '');
  }
  const val = parseFloat(normalized);
  if (!Number.isFinite(val) || val <= 0) return '';
  const m2 = isHa ? val * 10_000 : val;
  const bulat = Math.floor(m2);
  const fracStr = (m2 - bulat).toFixed(2).slice(2).replace(/0+$/, '');
  let words = terbilangBulat(bulat);
  if (fracStr) {
    const digitWords = fracStr
      .split('')
      .map((ch) => (ch === '0' ? 'nol' : terbilangBulat(Number(ch))))
      .join(' ');
    words += ` koma ${digitWords}`;
  }
  return `${words} meter persegi`;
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
  const dFmt = (v: string | undefined) => (v && String(v).trim() ? esc(formatIndoDate(String(v).trim())) : '');
  const loc = resolveLocationLabels(f);
  const luasClean = s(f.luas).replace(/\s*m²/gi, '').replace(/\s*m2/gi, '').trim();
  const s1 = parseWitness(f.saksi1);
  const s2 = parseWitness(f.saksi2);

  return {
    serviceId: state.activeServiceId,
    provinsi: esc(loc.provinsiLabel),
    kabKota: esc(loc.kabKotaLabel),
    provinsiUpper: esc(loc.provinsiUpper),
    kabKotaUpper: esc(loc.kabKotaUpper),
    shortCity: esc(loc.shortCity),
    kantahName: esc(loc.kantahName),
    kanwilName: esc(loc.kanwilName),
    pemdaName: esc(loc.pemdaName),
    kedudukanHpl: s(f.kabKota) || esc(loc.kabKotaLabel),
    nama: s(f.nama),
    nik: s(f.nik),
    ttl: s(f.ttl),
    kewarganegaraan: s(f.kewarganegaraan) || 'Indonesia',
    email: s(f.email),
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
    luas: luasClean,
    luasTerbilang: esc(luasToTerbilangM2(f.luas)),
    luasDimohonRekonstruksi: s(f.luasDimohonRekonstruksi) || luasClean,
    nib: s(f.nib),
    noPbt: s(f.noPbt),
    tglPbt: dFmt(f.tglPbt),
    unitLantaiHmsrs: s(f.unitLantaiHmsrs),
    tanggal: esc(formatIndoDate(f.tanggal)),
    jenisPermohonan: esc(srv.name),
    dasarLayanan: esc(srv.dasar),
    namaBadanHukum: s(f.namaBH),
    jabatan: s(f.jabatan),
    npwp: s(f.npwp),
    noAhu: s(f.noAhu),
    aktaBh: s(f.aktaBh),
    nipKarpeg: s(f.nipKarpeg),
    pihak1Nama: s(f.pihakLain),
    pihak1Nik: s(f.pihak1Nik),
    pihak1Pekerjaan: s(f.pihak1Pekerjaan),
    pihak1Alamat: s(f.pihak1Alamat),
    namaPemohonHm: s(f.nama),
    pemegangHpl: s(f.pihakLain) || s(f.namaBH),
    pejabatHpl: s(f.pejabatHpl),
    jabatanHpl: s(f.jabatanHpl),
    noHpl: s(f.noHpl),
    luasHplInduk: s(f.luasHplInduk),
    noPbtInduk: s(f.noPbtInduk),
    tglPbtInduk: dFmt(f.tglPbtInduk),
    nibInduk: s(f.nibInduk),
    noPpt: s(f.noPpt),
    tglPpt: dFmt(f.tglPpt),
    notarisPpt: s(f.notarisPpt),
    kotaNotaris: s(f.kotaNotaris) || esc(loc.shortCity),
    namaWakif: s(f.pihakLain),
    nikWakif: s(f.nikWakif) || s(f.pihak1Nik),
    alamatWakif: s(f.alamatWakif) || s(f.pihak1Alamat),
    nazhirLama: s(f.nazhirLama),
    noSkNazhir: s(f.noSkNazhir),
    tglSkNazhir: dFmt(f.tglSkNazhir),
    noAiw: s(f.noAiw) || s(f.noDokPendukung),
    tglAiw: dFmt(f.tglAiw) || dFmt(f.tglDokPendukung),
    noSkBwi: s(f.noSkBwi) || s(f.noDokPendukung),
    tglSkBwi: dFmt(f.tglSkBwi) || dFmt(f.tglDokPendukung),
    namaPemilik: s(f.pihakLain),
    nikPemilik: s(f.pihak1Nik),
    pekerjaanPemilik: s(f.pihak1Pekerjaan),
    alamatPemilik: s(f.pihak1Alamat),
    namaPpat: s(f.namaPpat) || s(f.namaBH) || s(f.nama),
    noSkPpat: s(f.noSkPpat),
    noPerkara: s(f.noDokPendukung),
    noApht: s(f.noDokPendukung),
    tglApht: dFmt(f.tglDokPendukung),
    noPengumuman: s(f.noDokPendukung),
    tglPengumuman: dFmt(f.tglDokPendukung),
    noSurat: s(f.noDokPendukung),
    noDokPendukung: s(f.noDokPendukung),
    tglDokPendukung: dFmt(f.tglDokPendukung),
    kronologiPengaduan: s(f.kronologiPengaduan),
    penggunaanSaatIni: s(f.penggunaan),
    rencanaKegiatan: s(f.rencanaPenggunaan) || s(f.penggunaan),
    kbli: s(f.kbli),
    boNama: s(f.boNama),
    boNik: s(f.boNik),
    boAlamat: s(f.boAlamat),
    boKriteria: s(f.boKriteria),
    afiliasiNama: s(f.afiliasiNama),
    afiliasiAkta: s(f.afiliasiAkta),
    afiliasiBidangUsaha: s(f.afiliasiBidangUsaha),
    afiliasiTanah: s(f.afiliasiTanah),
    nilaiTransaksi: s(f.nilaiTransaksi),
    nominalBphtbBayar: s(f.nominalBphtbBayar),
    kanalBphtb: s(f.kanalBphtb),
    tglBayarBphtb: dFmt(f.tglBayarBphtb),
    atasNama: s(f.namaBH) || s(f.nama),
    modeAkta,
    isTukarGantiWakaf,
    activeSchemeId: activeSchemeObj ? activeSchemeObj.id : '',
    activeSchemeLabel: activeSchemeObj ? esc(activeSchemeObj.label) : '',
    batasU: s(f.batasU),
    batasT: s(f.batasT),
    batasS: s(f.batasS),
    batasB: s(f.batasB),
    dasarPerolehan: s(f.dasarPerolehan),
    tahunKuasai: s(f.tahunKuasai),
    perolehDari: s(f.perolehDari),
    s1: {
      nama: esc(s1.nama),
      umur: esc(s1.umur),
      pekerjaan: esc(s1.pekerjaan),
    },
    s2: {
      nama: esc(s2.nama),
      umur: esc(s2.umur),
      pekerjaan: esc(s2.pekerjaan),
    },
    kategoriPihakTertentu: pnbpInfo ? esc(pnbpInfo.label) : '',
    dokPendukungPnbp: pnbpInfo ? esc(pnbpInfo.syarat) : '',
    takSnapshot: state.takSnapshot,
    sketch: state.sketch,
    dynState: state.dynState,
  };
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
        SURAT PERNYATAAN PEMILIK MANFAAT (BENEFICIAL OWNERSHIP) &amp; DAFTAR AFILIASI TANAH
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:14px;">
        (Sesuai Pasal 64 ayat (1) huruf h &amp; Pasal 73 ayat (1) huruf j Permen ATR/BPN Nomor 18 Tahun 2021 jo. Perpres Nomor 13 Tahun 2018 &amp; Lampiran SE Menteri ATR/BPN Nomor 6/SE-HM.01/IX/2019)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Lengkap</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>NIK / Paspor</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Jabatan</td><td>:</td><td>${d.jabatan || 'Direktur Utama / Pengurus Berwenang'}</td></tr>
        <tr><td>Bertindak untuk &amp; atas nama</td><td>:</td><td><strong>${d.namaBadanHukum || 'PT ............................................................'}</strong></td></tr>
        <tr><td>NPWP / NIB / No. AHU</td><td>:</td><td>${d.npwp || '................'} / ${d.nib || '................'} / ${d.noAhu || '................'}</td></tr>
        <tr><td>Akta Pendirian / Perubahan</td><td>:</td><td>${d.aktaBh || '............................................................'}</td></tr>
        <tr><td>Kedudukan / Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan <strong>${d.jenisPermohonan || 'Pemberian / Perpanjangan / Pembaruan Hak Guna Usaha'}</strong>
        atas bidang tanah seluas <strong>${d.luas || '..........'} m&sup2;</strong> terletak di Kelurahan
        <strong>${d.kelurahan || '....................'}</strong>, Kecamatan
        <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi},
        dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-top:6px;margin-bottom:10px;">
        <li style="margin-bottom:5px;">Korporasi telah menerapkan prinsip mengenali Pemilik Manfaat (<em>Beneficial Owner</em>) dan telah melaporkan informasi Pemilik Manfaat secara benar kepada Kementerian Hukum RI sesuai ketentuan Peraturan Presiden Nomor 13 Tahun 2018;</li>
        <li style="margin-bottom:5px;">Pemilik Manfaat (<em>Beneficial Owner</em>) dari <strong>${d.namaBadanHukum || 'PT ........................'}</strong> adalah orang perseorangan dengan identitas:<br/>
          &bull; Nama Lengkap: <strong>${d.boNama || '............................................................'}</strong><br/>
          &bull; NIK / No. Identitas &amp; NPWP: ${d.boNik || '............................................................'}<br/>
          &bull; Kewarganegaraan &amp; Alamat: ${d.boAlamat || '............................................................'}<br/>
          &bull; Hubungan / Kriteria Pemilik Manfaat: ${d.boKriteria || 'Pemegang saham > 25% / Pengendali Akhir'}
        </li>
        <li style="margin-bottom:5px;">Daftar tanah (baik yang sudah terdaftar maupun belum terdaftar) yang dimiliki/dikuasai oleh Pemilik Manfaat serta Daftar Perusahaan Terafiliasi beserta tanahnya sesuai Lampiran SE Menteri ATR/BPN Nomor 6/SE-HM.01/IX/2019 adalah sebagai berikut:</li>
      </ol>
      <p style="font-weight:bold;font-size:9.5pt;margin:6px 0 3px 0;">I. Daftar Tanah (Terdaftar &amp; Belum Terdaftar) Milik / Penguasaan Pemilik Manfaat</p>
      <table class="doc-border-table" style="width:100%;border-collapse:collapse;font-size:8.5pt;margin-bottom:8px;">
        <thead>
          <tr style="background:#f2f2f2;">
            <th style="padding:4px;width:6%;">No</th>
            <th style="padding:4px;">Jenis &amp; No. Hak / Alas Hak (Belum Terdaftar)</th>
            <th style="padding:4px;">Letak Tanah (Desa/Kec/Kab-Kota/Prov)</th>
            <th style="padding:4px;width:16%;">Luas (m&sup2;/Ha)</th>
            <th style="padding:4px;width:20%;">Penggunaan</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:4px;text-align:center;">1.</td>
            <td style="padding:4px;">${d.jenisHak || 'HGU/HGB/HP/TN'} ${d.noHak || '(Permohonan Ini)'}</td>
            <td style="padding:4px;">Kel. ${d.kelurahan || '..........'}, Kec. ${d.kecamatan || '..........'}, ${d.kabKota}</td>
            <td style="padding:4px;">${d.luas || '..........'} m&sup2;</td>
            <td style="padding:4px;">${d.rencanaKegiatan || d.penggunaanSaatIni || '................'}</td>
          </tr>
          <tr>
            <td style="padding:4px;text-align:center;">2.</td>
            <td style="padding:4px;">............................................</td>
            <td style="padding:4px;">............................................</td>
            <td style="padding:4px;">................</td>
            <td style="padding:4px;">................</td>
          </tr>
        </tbody>
      </table>
      <p style="font-weight:bold;font-size:9.5pt;margin:6px 0 3px 0;">II. Daftar Perusahaan Terafiliasi (1 Grup Usaha / Pengendali Sama) beserta Penguasaan Tanahnya</p>
      <table class="doc-border-table" style="width:100%;border-collapse:collapse;font-size:8.5pt;margin-bottom:10px;">
        <thead>
          <tr style="background:#f2f2f2;">
            <th style="padding:4px;width:6%;">No</th>
            <th style="padding:4px;">Nama Perusahaan Terafiliasi</th>
            <th style="padding:4px;">Akta &amp; SK Pengesahan AHU</th>
            <th style="padding:4px;">Bidang Usaha</th>
            <th style="padding:4px;">No. Hak / Lokasi / Luas Tanah (Terdaftar &amp; Belum Terdaftar)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:4px;text-align:center;">1.</td>
            <td style="padding:4px;">${d.afiliasiNama || '- / Tidak Ada / PT ........................'}</td>
            <td style="padding:4px;">${d.afiliasiAkta || '........................'}</td>
            <td style="padding:4px;">${d.afiliasiBidangUsaha || '........................'}</td>
            <td style="padding:4px;">${d.afiliasiTanah || '............................................'}</td>
          </tr>
        </tbody>
      </table>
      <p style="text-align:justify;font-size:9.5pt;">
        Kami menyatakan penguasaan tanah tersebut tidak melampaui batas maksimum penguasaan tanah grup usaha sesuai peraturan perundang-undangan, serta bertanggung jawab penuh secara perdata dan pidana termasuk pembatalan keputusan hak atas tanah apabila pernyataan ini tidak benar.
      </p>
      <table style="width:100%;margin-top:18px;">
        <tr>
          <td style="width:52%;"></td>
          <td style="text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <strong>${d.namaBadanHukum || 'PT ........................................'}</strong><br/><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:6px 14px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000 &amp; Cap Perusahaan</div><br/><br/>
            <strong>(${d.nama || '........................................'})</strong><br/>
            ${d.jabatan || 'Direktur Utama'}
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
        <div>TERLETAK DI ${d.kabKotaUpper}, PROVINSI ${d.provinsiUpper}</div>
      </div>
      <p style="text-align:justify;">
        Yang bertanda tangan di bawah ini, <strong>${d.pejabatHpl || '....................................'}</strong>,
        Jabatan <strong>${d.jabatanHpl || 'Kepala Instansi / Direktur Utama ........................'}</strong>,
        berkedudukan di <strong>${d.kedudukanHpl || d.kabKota}</strong>, bertindak untuk dan atas nama
        Pemegang Hak Pengelolaan <strong>${d.pemegangHpl || '........................................'}</strong>,
        dengan ini menyatakan sebagai berikut:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-top:8px;margin-bottom:12px;">
        <li style="margin-bottom:8px;">Bahwa <strong>${d.pemegangHpl || '........................'}</strong> adalah pemegang Hak Pengelolaan Nomor <strong>${d.noHpl || '........'}</strong> yang terletak di Kelurahan <strong>${d.kelurahan || '................'}</strong>, Kecamatan <strong>${d.kecamatan || '................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi}, luas keseluruhan <strong>${d.luasHplInduk || '..........'} m&sup2;</strong> sebagaimana diuraikan dalam Peta Bidang Tanah / Surat Ukur tanggal <strong>${d.tglPbtInduk || '................'}</strong> Nomor <strong>${d.noPbtInduk || '................'}</strong> NIB <strong>${d.nibInduk || '................'}</strong>.</li>
        <li style="margin-bottom:8px;">Bahwa <strong>${d.pemegangHpl || '........................'}</strong> melepaskan sebagian Hak Pengelolaan Nomor <strong>${d.noHpl || '........'}</strong> yang terletak di ${d.kabKota}, Provinsi ${d.provinsi}, seluas <strong>${d.luas || '..........'} m&sup2;</strong> (<em>${d.luasTerbilang || '........................ meter persegi'}</em>) sebagaimana diuraikan dalam Peta Bidang Tanah Nomor <strong>${d.noPbt || '................'}</strong> tanggal <strong>${d.tglPbt || '................'}</strong> yang diterbitkan oleh ${d.kantahName}, Provinsi ${d.provinsi}, menjadi tanah yang langsung dikuasai oleh Negara.</li>
        <li style="margin-bottom:8px;">Selanjutnya <strong>${d.pemegangHpl || '........................'}</strong> berkedudukan di <strong>${d.kedudukanHpl || d.kabKota}</strong> berdasarkan Perjanjian Pemanfaatan Tanah Nomor <strong>${d.noPpt || '................'}</strong> tanggal <strong>${d.tglPpt || '................'}</strong> yang dibuat oleh dan di hadapan <strong>${d.notarisPpt || '........................'}</strong>, Notaris di <strong>${d.kotaNotaris || '................'}</strong>, setuju tanah yang dilepaskan tersebut dimohon dengan <strong>Hak Milik</strong> oleh <strong>${d.namaPemohonHm || d.nama || '....................................'}</strong>.</li>
      </ol>
      <p style="text-align:justify;">
        Demikian surat pernyataan pelepasan sebagian tanah hak pengelolaan dan persetujuan permohonan Hak Milik ini kami buat dengan sebenar-benarnya dengan penuh rasa tanggung jawab dan bertanggung jawab secara perdata dan pidana apabila pernyataan dan persetujuan ini tidak benar.
      </p>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:52%;"></td>
          <td style="text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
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
    'Bidang tanah tidak tumpang tindih dengan hak atas tanah pihak lain dan tidak tumpang tindih dengan perizinan berusaha di bidang sumber daya alam (kehutanan, pertambangan, perkebunan, atau sektor terkait lainnya);',
    'Bersedia melaksanakan Tanggung Jawab Sosial dan Lingkungan / Corporate Social Responsibility (CSR) (wajib bagi HGU Badan Hukum serta HGB/HP Badan Hukum yang usahanya di bidang dan/atau berkaitan dengan sumber daya alam);',
    'Bersedia untuk tidak mengurung atau menutup pekarangan atau bidang tanah lain dari lalu lintas umum, akses publik, dan/atau jalan air;',
    'Bersedia melepaskan tanah untuk kepentingan umum baik sebagian atau seluruhnya sesuai ketentuan peraturan perundang-undangan;',
    'Bersedia menerima luas hasil pengukuran ulang apabila terdapat perbedaan luas akibat pengukuran/penataan batas oleh Kantor Pertanahan;',
  ];

  const klausulKhususHgu = [
    'Kesanggupan memfasilitasi pembangunan kebun masyarakat sekitar paling sedikit 20% (dua puluh persen) dari luas tanah yang dimohon/diberikan Hak Guna Usaha bagi perusahaan perkebunan sesuai ketentuan Pasal 64 & Pasal 73 jo. Lampiran I.E.2 Permen ATR/BPN Nomor 18 Tahun 2021;',
    'Bidang tanah bukan merupakan lahan pertanian pangan produktif (apabila permohonan HGU dalam rangka percetakan sawah baru) dan berada di luar areal penghentian izin baru hutan alam primer dan lahan gambut (PIPPIB);',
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
        (Bahan Acuan Wajib Dituangkan dalam Akta Notariil: Lampiran I.E.2 Permen ATR/BPN Nomor 18 Tahun 2021)
      </div>
      <p style="font-size:9.5pt;border:1px solid #000;padding:8px;margin-bottom:14px;">
        <strong>Catatan Loket ${d.kantahName}:</strong> Dokumen ini adalah daftar klausul wajib sebagai panduan bagi Pemohon Badan Hukum dan Notaris. Berkas resmi yang diserahkan ke loket wajib berupa <strong>Salinan Akta Pernyataan Notariil</strong>.
      </p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:32%;">Badan Hukum Pemohon</td><td style="width:3%;">:</td><td><strong>${d.namaBadanHukum || 'PT ............................................................'}</strong></td></tr>
        <tr><td>Akta BH / SK AHU / NPWP</td><td>:</td><td>${d.aktaBh || '................'} / ${d.noAhu || '................'} / ${d.npwp || '................'}</td></tr>
        <tr><td>Diwakili oleh (Direksi)</td><td>:</td><td>${d.nama || '............................................................'} (${d.jabatan || 'Direktur Utama'})</td></tr>
        <tr><td>Objek Tanah / No. Hak</td><td>:</td><td>${d.jenisHak || 'HGU/HGB/HP'} ${d.noHak || '(Tanah Negara / No. ........)'}: Luas ${d.luas || '..........'} m&sup2;</td></tr>
        <tr><td>Letak Tanah</td><td>:</td><td>Kel. ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}, ${d.kabKota}</td></tr>
      </table>
      <p><strong>Pokok Pernyataan yang Wajib Dimuat dalam Akta Notariil:</strong></p>
      <ol style="text-align:justify;padding-left:22px;margin-top:6px;margin-bottom:12px;">
        ${daftarKlausul.map((item) => `<li style="margin-bottom:6px;">${item}</li>`).join('')}
      </ol>
      <p style="text-align:justify;">
        <strong>Klausul Pertanggungjawaban Hukum Wajib (Lampiran I.E.2 Permen 18/2021):</strong><br/>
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
  const jenisAktaHtel =
    d.serviceId === 's40'
      ? 'Akta Cessie / Subrogasi / Peralihan Hak Tanggungan'
      : 'Akta Pemberian Hak Tanggungan (APHT)';
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran I Permen ATR/BPN Nomor 5 Tahun 2020</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN PERTANGGUNGJAWABAN KEABSAHAN DAN KEBENARAN DATA DOKUMEN ELEKTRONIK
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:14px;">
        (Sesuai Lampiran I &amp; Pasal 10 ayat (3) Permen ATR/BPN Nomor 5 Tahun 2020 tentang Pelayanan Hak Tanggungan Terintegrasi Secara Elektronik)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:36%;">Nama Lengkap PPAT</td><td style="width:3%;">:</td><td><strong>${d.namaPpat || d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Tempat / Tanggal Lahir</td><td>:</td><td>${d.ttl || '............................................................'}</td></tr>
        <tr><td>NIK</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Nama Pengguna Terdaftar (Mitra)</td><td>:</td><td>${d.namaPpat || d.nama || '............................................................'}</td></tr>
        <tr><td>Nomor SK Pengangkatan PPAT</td><td>:</td><td>${d.noSkPpat || '............................................................'}</td></tr>
        <tr><td>Domisili Elektronik (Email)</td><td>:</td><td>${d.email || '............................................................'}</td></tr>
        <tr><td>Wilayah Kerja &amp; Alamat Kantor</td><td>:</td><td>${d.kabKota}, Provinsi ${d.provinsi} — ${d.alamat || '....................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan penyampaian dokumen elektronik <strong>${jenisAktaHtel}</strong> Nomor
        <strong>${d.noApht || '....................'}</strong> tanggal <strong>${d.tglApht || '....................'}</strong>
        beserta kelengkapannya melalui Sistem Elektronik Mitra ATR/BPN atas bidang tanah
        <strong>${d.jenisHak || 'HM/HGB/HP/HMSRS'} Nomor ${d.noHak || '..........'}</strong>, Kelurahan
        <strong>${d.kelurahan || '....................'}</strong>, Kecamatan <strong>${d.kecamatan || '....................'}</strong>,
        ${d.kabKota}, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Seluruh dokumen elektronik yang diunggah dan disampaikan adalah <strong>hasil alih media (pemindaian) dari dokumen asli yang sah</strong> serta sesuai dengan keadaan dan syarat materiil-formil yang sebenarnya;</li>
        <li style="margin-bottom:6px;">Seluruh data fisik, data yuridis, identitas para pihak, objek hak, dan nilai tanggungan yang diinput ke dalam sistem HT-el adalah <strong>benar dan sesuai dengan minuta akta</strong>;</li>
        <li style="margin-bottom:6px;">Sesuai <strong>Pasal 10 ayat (3) Permen ATR/BPN Nomor 5 Tahun 2020</strong>, asli Akta beserta seluruh dokumen warkah kelengkapan persyaratan layanan Hak Tanggungan Elektronik <strong>wajib saya simpan dengan baik sebagai bagian dari protokol/arsip PPAT</strong> dan siap ditunjukkan atau diserahkan sewaktu-waktu apabila diperlukan oleh Kantor Pertanahan atau proses peradilan;</li>
        <li style="margin-bottom:6px;">Saya bertanggung jawab penuh secara perdata, pidana, maupun administratif atas keabsahan dan kebenaran data/dokumen elektronik yang disampaikan, dan membebaskan ${d.kantahName} dari segala tuntutan hukum apabila di kemudian hari terdapat ketidaksesuaian.</li>
      </ol>
      <table style="width:100%;margin-top:22px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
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
        (Sesuai Pasal 175 huruf c jo. Pasal 184 huruf c &amp; Lampiran IX Permen ATR/BPN Nomor 18 Tahun 2021)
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
        Kecamatan <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, dengan ini menyatakan dengan sebenar-benarnya bahwa:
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
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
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
        <tr><td>Pekerjaan</td><td>:</td><td>${d.pekerjaanPemilik || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamatPemilik || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku pemegang hak yang sah atas bidang tanah <strong>${d.jenisHak || 'HM/HGB/HP'} Nomor ${d.noHak || '..........'}</strong>
        seluas <strong>${d.luas || '..........'} m&sup2;</strong> di Kelurahan <strong>${d.kelurahan || '....................'}</strong>,
        Kecamatan <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, dengan ini menyatakan bahwa saya
        <strong>BERSEDIA MELEPASKAN / MENGALIHKAN HAK ATAS TANAH</strong> tersebut kepada Pemohon Pertimbangan Teknis Pertanahan (PTP):
        <strong>${d.nama || '............................................................'}</strong>
        (bertindak atas nama: <strong>${d.namaBadanHukum || 'Diri Sendiri / ............................................'}</strong>)
        untuk keperluan rencana kegiatan <strong>${d.rencanaKegiatan || '............................................'}</strong>
        sesuai ketentuan peraturan perundang-undangan dan kesepakatan para pihak.
      </p>
      <table style="width:100%;margin-top:26px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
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
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran VI Permen ATR/BPN Nomor 17 Tahun 2021</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">SURAT PERNYATAAN</div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:16px;">
        (Sesuai Format Resmi Lampiran VI Permen ATR/BPN Nomor 17 Tahun 2021 tentang Tata Cara Penetapan Tanah Musnah)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr><td style="width:38%;">Nama</td><td style="width:3%;">:</td><td>${d.nama || '............................................................'}</td></tr>
        <tr><td>Umur / Tempat, Tanggal Lahir</td><td>:</td><td>${d.umur || '......'} Tahun${d.ttl ? ' (' + d.ttl + ')' : ''}</td></tr>
        <tr><td>Kewarganegaraan</td><td>:</td><td>${d.kewarganegaraan || 'Indonesia'}</td></tr>
        <tr><td>Nomor Identitas Diri (NIK)</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${d.pekerjaan || '............................................................'}</td></tr>
        <tr><td>No. Telepon</td><td>:</td><td>${d.telepon || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>Bertindak untuk dan atas nama (Badan Hukum)</td><td>:</td><td>${d.namaBadanHukum || '-'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Dengan ini menyatakan bahwa bidang tanah dengan <strong>${d.jenisHak || 'HPL/HM/HGU/HGB/HP'} Nomor ${d.noHak || '..........'}</strong>
        atas nama <strong>${d.atasNama || d.nama || '....................................'}</strong> seluas keseluruhan
        <strong>${d.luas || '..........'} m&sup2;</strong> (luas yang akan direkonstruksi/direklamasi: ± <strong>${d.luasDimohonRekonstruksi || d.luas || '..........'} m&sup2;</strong>) yang terletak di:
      </p>
      <ol style="padding-left:22px;margin:6px 0 12px 0;">
        <li>Jalan : ${d.lokasiTanah || '............................................................'}</li>
        <li>Desa/Kelurahan : ${d.kelurahan || '............................................................'}</li>
        <li>Kecamatan : ${d.kecamatan || '............................................................'}</li>
        <li>Kabupaten/Kota : ${d.kabKota}</li>
        <li>Provinsi : ${d.provinsi}</li>
      </ol>
      <p style="text-align:justify;">
        Yang berdasarkan Pengumuman Kepala ${d.kantahName} Nomor
        <strong>${d.noPengumuman || '........................'}</strong> tanggal <strong>${d.tglPengumuman || '........................'}</strong>
        akan ditetapkan sebagai tanah musnah seluruhnya/sebagian*). Atas hal tersebut sebagai pemegang hak, saya
        <strong>akan melaksanakan rekonstruksi atau reklamasi</strong> di atas bidang tanah yang akan ditetapkan sebagai tanah musnah.
        Apabila dalam jangka waktu <strong>1 (satu) tahun</strong> rekonstruksi atau reklamasi belum selesai, maka saya
        <strong>tidak keberatan bidang tanah tersebut ditetapkan menjadi tanah musnah</strong>.
      </p>
      <p style="text-align:justify;margin-top:8px;">
        Demikian pernyataan ini dibuat dalam keadaan sadar, sehat jasmani dan rohani, serta tanpa adanya unsur paksaan dari pihak mana pun untuk dipergunakan sebagaimana mestinya.
      </p>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:55%;vertical-align:bottom;font-size:8.5pt;font-style:italic;">*Coret salah satu (seluruhnya / sebagian)</td>
          <td style="text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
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
      <table class="doc-border-table" style="width:100%;border-collapse:collapse;font-size:9.5pt;margin-bottom:10px;">
        <thead>
          <tr style="background:#f2f2f2;">
            <th style="padding:5px;width:6%;">No.</th>
            <th style="padding:5px;text-align:left;">Jenis Pelayanan</th>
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
        <table class="doc-border-table" style="width:100%;border-collapse:collapse;font-size:8.5pt;">
          <thead>
            <tr style="background:#f2f2f2;">
              <th style="padding:4px;width:5%;">No</th>
              <th style="padding:4px;width:33%;text-align:left;">Jenis Layanan</th>
              <th style="padding:4px;width:16%;text-align:left;">Besaran Tarif</th>
              <th style="padding:4px;text-align:left;">Pihak Tertentu ***)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="padding:4px;text-align:center;">1.</td><td style="padding:4px;">a. Pengukuran &amp; Pemetaan Batas Bidang Tanah<br/>b. Pemeriksaan Tanah Panitia A / Konstatasi<br/>c. Pendaftaran Tanah Pertama Kali</td><td style="padding:4px;">Tarif Rp0,00 (nol rupiah)</td><td style="padding:4px;">a. Masyarakat tidak mampu; b. Peserta Program Pemerintah Perumahan Sederhana; c. Badan hukum keagamaan &amp; sosial (ibadah, pesantren, panti, cagar budaya, situs ziarah); d. Veteran, Pensiunan PNS, Purnawirawan TNI/POLRI &amp; Suami/Istri/Janda/Dudanya; e. Instansi Pemerintah &amp; Pemda (tugas non-profit); f. Wakif/Nazhir Tanah Wakaf; g. Masyarakat Hukum Adat.</td></tr>
            <tr><td style="padding:4px;text-align:center;">2.</td><td style="padding:4px;">Pendaftaran Hak Tanggungan / APHT (nilai HT s.d. Rp250.000.000,-)</td><td style="padding:4px;">Tarif Rp0,00 (nol rupiah)</td><td style="padding:4px;">Masyarakat yang termasuk dalam Program Pemerintah Bidang Perumahan Sederhana.</td></tr>
            <tr><td style="padding:4px;text-align:center;">3.</td><td style="padding:4px;">Pelayanan Informasi Pertanahan</td><td style="padding:4px;">Tarif Rp0,00 (nol rupiah)</td><td style="padding:4px;">Instansi Pemerintah dan Pemerintah Daerah dalam rangka menyusun Rencana Tata Ruang (RTR).</td></tr>
            <tr><td style="padding:4px;text-align:center;">4.</td><td style="padding:4px;">a. Pengukuran &amp; Pemetaan Batas Bidang Tanah<br/>b. Pemeriksaan Tanah Panitia A / Konstatasi<br/>c. Pendaftaran Tanah Pertama Kali</td><td style="padding:4px;">50% dari tarif PNBP</td><td style="padding:4px;">a. PNS, Prajurit TNI, Anggota POLRI &amp; Suami/Istri; b. BUMN/BUMD; c. Badan penugasan khusus dari Pemerintah; d. Badan hukum swasta pengelola/pengguna Kawasan Industri atau KEK.</td></tr>
            <tr><td style="padding:4px;text-align:center;">5.</td><td style="padding:4px;">a. Pemeliharaan Data Pendaftaran Tanah<br/>b. Pelayanan Informasi Pertanahan<br/>c. Penetapan Objek P3MB / Prk.5 Tahun 1965</td><td style="padding:4px;">Tarif Rp0,00 (nol rupiah)</td><td style="padding:4px;">Instansi Pemerintah (Pasal 8 Permen 25/2016).</td></tr>
          </tbody>
        </table>
        <p style="font-size:8.5pt;margin-top:6px;"><strong>Catatan Regulasi Terbaru:</strong> Untuk <em>Pelayanan Pendaftaran Tanah Pertama Kali</em> telah diperbarui dengan <strong>Permen ATR/BPN Nomor 25 Tahun 2025</strong> (berlaku 24 Januari 2026, membedakan plafon luas Pulau Jawa vs Luar Pulau Jawa termasuk Bali). Sesuai Pasal 10 Permen 25/2016 jo. Permen 25/2025, tarif Rp0 atau 50% untuk Pengukuran dan Pemeriksaan Tanah tidak termasuk biaya transportasi, akomodasi, dan konsumsi (TAK) petugas.</p>
      </div>
    </div>
  `;
}

function renderTandaBatasMha14(d: TemplateData, opts?: RenderDocOptions): string {
  const sketch = d.sketch || { mode: 'geo', points: [] };
  const hasSketchMap = (sketch.points || []).length >= 3;
  const breakBeforeHtml =
    opts?.pageBreakBeforeSketch && hasSketchMap
      ? opts?.wordMode
        ? '<br clear="all" style="page-break-before:always; mso-break-type:page-break;" />'
        : '<div class="hard-page-break" style="page-break-before:always; break-before:page; height:0; margin:0; padding:0;"></div>'
      : '';

  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran I Permen ATR/BPN Nomor 14 Tahun 2024</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:12px;">
        SURAT PERNYATAAN PEMASANGAN TANDA BATAS DAN PERSETUJUAN PEMILIK YANG BERBATASAN<br/>(TANAH ULAYAT MASYARAKAT HUKUM ADAT)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;">
        <tr><td style="width:32%;">Nama</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Umur / Tempat, Tgl Lahir</td><td>:</td><td>${d.umur || '......'} Tahun${d.ttl ? ' (' + d.ttl + ')' : ''}</td></tr>
        <tr><td>NIK</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Pekerjaan / Jabatan Adat</td><td>:</td><td>${d.jabatan || d.pekerjaan || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        adalah <strong>masyarakat hukum adat</strong> (${d.namaBadanHukum || 'Kesatuan Masyarakat Hukum Adat ........................'}) yang memiliki Tanah Ulayat seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> yang terletak di Desa/Kelurahan <strong>${d.kelurahan || '....................'}</strong>, Kecamatan <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi} berdasarkan <strong>${d.dasarPerolehan || 'Perda / SK Pengakuan &amp; Penetapan MHA'}</strong>.
      </p>
      <p style="margin-bottom:3px;">Dengan ini menyatakan bahwa tanah tersebut:</p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:8px;">
        <li style="margin-bottom:4px;">Telah dipasang patok/tanda batas dan pemeliharaannya menjadi tanggung jawab kami;</li>
        <li style="margin-bottom:4px;">Terhadap patok yang dipasang tersebut tidak ada pihak yang berkeberatan;</li>
        <li style="margin-bottom:4px;">Apabila ternyata luas hasil ukur lebih kecil dari luas yang tertulis pada alas hak/surat pengakuan/surat-surat lain dalam berkas permohonan, kami menerima luas hasil ukuran petugas Kantor Pertanahan; dan</li>
        <li style="margin-bottom:4px;">Apabila luas hasil pengukuran ternyata lebih besar dari yang tertulis pada alas hak/surat pengakuan/surat-surat lain dalam berkas permohonan, kami tidak mengambil hak orang/pihak lain dan tidak ada perolehan lain selain bukti pengakuan/penguasaan tersebut di atas; apabila ada gugatan/keberatan dari pihak lain kami akan bertanggung jawab.</li>
      </ol>
      <p style="text-align:justify;margin-bottom:8px;">
        Demikian Surat Pernyataan ini kami buat dengan sebenarnya dengan penuh tanggung jawab dan kami <strong>bersedia mengangkat sumpah bila diperlukan</strong>, apabila pernyataan ini tidak benar kami bersedia dituntut di hadapan pihak yang berwenang.
      </p>
      <table style="width:100%;margin-top:10px;table-layout:fixed;border-collapse:collapse;">
        <tr>
          <td style="width:55%;padding-right:12px;vertical-align:top;font-size:9.5pt;">
            <strong>Menyetujui pemilik yang berbatasan **):</strong>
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
            <div style="font-size:8pt;font-style:italic;margin-top:6px;line-height:1.3;">
              *) Melampirkan fotokopi KTP para pihak yang bersebelahan/berbatasan atau diketahui oleh Kepala Desa/Lurah.<br/>
              **) Untuk bidang Tanah Ulayat skala luas, persetujuan batas dapat ditandatangani oleh Pimpinan MHA/Kepala Desa/Lurah wilayah berbatasan sesuai Lampiran I Permen 14/2024.
            </div>
          </td>
          <td style="width:45%;padding-left:8px;vertical-align:top;text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
            Yang membuat pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '........................................'})</strong>
            <div style="margin-top:12px;font-size:9pt;">
              Mengetahui *)<br/>
              Kepala Desa / Lurah ${d.kelurahan || '................'}<br/><br/><br/>
              ( ........................................ )<br/>
              NIP. ..................................
            </div>
          </td>
        </tr>
      </table>
      ${breakBeforeHtml}
      <div class="sketsa-box${hasSketchMap ? ' has-sketch-map' : ''}" style="margin-top:10px;break-inside:avoid;page-break-inside:avoid;">
        <table style="width:100%;margin:0 0 4pt 0;border-collapse:collapse;">
          <tr>
            <td style="padding:0;font-weight:700;vertical-align:middle;">SKETSA BIDANG TANAH ULAYAT</td>
            <td style="width:32pt;padding:0;text-align:right;font-weight:700;font-size:10pt;line-height:1;">U<br/>↑</td>
          </tr>
        </table>
        ${buildPrintableSketchSvg(sketch, opts?.exportSketchPng)}
        <div style="font-size:8.5pt;border-top:1px dashed #666;padding-top:4pt;margin-top:4pt;">
          <strong>Informasi Sketsa Wajib (Lampiran I Permen 14/2024):</strong>
          1. Harus memuat alamat/wilayah adat yang jelas;
          2. Gambaran lokasi pihak/wilayah yang berbatasan (Utara, Timur, Selatan, Barat);
          3. Lokasi relatif dari tempat umum (Rumah Adat, Balai Desa, Tempat Ibadah, Sekolah) atau unsur geografis (jalan, sungai, bukit, pantai).
        </div>
      </div>
    </div>
  `;
}

function renderSppfbtMha14(d: TemplateData): string {
  const s1 = d.s1 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  const s2 = d.s2 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran V.B Permen ATR/BPN Nomor 14 Tahun 2024</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:10px;">
        SURAT PERNYATAAN PENGUASAAN FISIK BIDANG TANAH<br/>KELOMPOK ANGGOTA MASYARAKAT HUKUM ADAT
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.8pt;">
        <tr><td style="width:34%;">Nama Ketua / Wakil Kelompok</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Tempat, Tgl Lahir / Umur</td><td>:</td><td>${d.ttl || '........................'} / ${d.umur || '......'} Tahun</td></tr>
        <tr><td>NIK</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Pekerjaan / Jabatan Adat</td><td>:</td><td>${d.pekerjaan || '........................'}${d.jabatan ? ' / ' + d.jabatan : ''}</td></tr>
        <tr><td>Kelompok Anggota MHA</td><td>:</td><td><strong>${d.namaBadanHukum || 'Kelompok Anggota MHA ....................................'}</strong></td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:8px;font-size:9.5pt;">
        <li style="margin-bottom:4px;">
          Bahwa Kelompok Anggota Masyarakat Hukum Adat <strong>${d.namaBadanHukum || '........................'}</strong> telah menguasai/memiliki sebidang tanah ulayat yang terletak di:
          <table style="width:98%;border-collapse:collapse;margin:3px 0 3px 4px;font-size:9.3pt;">
            <tr><td style="width:30%;">Jalan / Wilayah Adat</td><td style="width:3%;">:</td><td>${d.lokasiTanah || '................................................'} (NIB: ${d.nib || '................'})</td></tr>
            <tr><td>Desa/Kelurahan &amp; Kecamatan</td><td>:</td><td>Kel./Desa ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}, ${d.kabKota}, Provinsi ${d.provinsi}</td></tr>
            <tr><td>Status / Penggunaan / Luas</td><td>:</td><td>Tanah Ulayat Kelompok MHA / ${d.penggunaanSaatIni || d.rencanaKegiatan || '....................'} · Luas ± <strong>${d.luas || '..........'} m&sup2;</strong></td></tr>
            <tr><td>Sejarah &amp; Dasar Penguasaan</td><td>:</td><td>${d.dasarPerolehan || 'Penguasaan turun-temurun kelompok anggota MHA sesuai hukum adat &amp; silsilah terlampir'} (sejak ${d.tahunKuasai || '........'})</td></tr>
            <tr><td>Batas-batas Tanah</td><td>:</td><td>Utara: ${d.batasU || '......'} | Timur: ${d.batasT || '......'} | Selatan: ${d.batasS || '......'} | Barat: ${d.batasB || '......'}</td></tr>
          </table>
        </li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah tersebut adalah benar milik Kelompok Anggota Masyarakat Hukum Adat <strong>${d.namaBadanHukum || '........................'}</strong> dan bukan milik orang/pihak lain.</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah tersebut dikuasai secara fisik secara terus-menerus dan tidak ada pihak lain yang menguasainya.</li>
        <li style="margin-bottom:3px;">Penguasaan tanah dilakukan dengan iktikad baik dan secara terbuka oleh Kelompok Anggota MHA yang bersangkutan sebagai pihak yang berhak atas tanah.</li>
        <li style="margin-bottom:3px;">Bahwa data perolehan/penguasaan tanah tersebut dibuat sesuai data yang sebenarnya dan apabila ternyata di kemudian hari terjadi permasalahan menjadi tanggung jawab sepenuhnya pemohon dan tidak akan melibatkan Kementerian Agraria dan Tata Ruang/Badan Pertanahan Nasional.</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah tersebut tidak terdapat keberatan dari pihak lain serta tidak dalam keadaan konflik, sengketa, dan perkara, baik sengketa batas ataupun sengketa penguasaan/pemilikan.</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah tersebut tidak dijadikan/menjadi jaminan sesuatu utang, baik pada bank maupun pihak lain.</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah tersebut bukan aset Pemerintah Pusat/Pemerintah Daerah atau aset Badan Usaha Milik Negara/Badan Usaha Milik Daerah.</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah tersebut berada di luar kawasan hutan dan/atau di luar areal yang dihentikan perizinannya pada hutan alam primer dan lahan gambut.</li>
        <li style="margin-bottom:3px;">Bersedia untuk tidak mengurung/menutup pekarangan atau bidang tanah lain dari lalu lintas umum, akses publik, dan/atau jalan air.</li>
        <li style="margin-bottom:3px;"><strong>Bersedia melepaskan tanah untuk kepentingan umum baik sebagian atau seluruhnya</strong> sesuai dengan ketentuan peraturan perundang-undangan.</li>
        <li style="margin-bottom:3px;"><strong>Bersedia mengelola, memelihara, dan mengawasi serta mempertahankan fungsi konservasi sempadan badan air atau fungsi konservasi lainnya.</strong></li>
      </ol>
      <p style="text-align:justify;font-size:9.3pt;margin-bottom:6px;">
        Surat pernyataan ini kami buat dengan sebenar-benarnya dengan penuh tanggung jawab baik secara perdata maupun pidana; apabila di kemudian hari terdapat unsur-unsur yang tidak dibenarkan dalam pernyataan ini maka segala akibat yang timbul menjadi tanggung jawab kami sepenuhnya dan bersedia dituntut sesuai ketentuan peraturan perundang-undangan serta tidak akan melibatkan pihak lain, dan kami bersedia sertipikat yang diterima dibatalkan oleh pejabat yang berwenang.
      </p>
      <p style="font-size:9.3pt;margin-bottom:4px;">Demikian surat pernyataan ini dibuat di hadapan saksi-saksi:</p>
      <table style="width:100%;font-size:9pt;margin-bottom:8px;">
        <tr>
          <td style="width:50%;">1. Nama: <strong>${s1.nama}</strong> (${s1.umur}, ${s1.pekerjaan})</td>
          <td style="width:50%;">2. Nama: <strong>${s2.nama}</strong> (${s2.umur}, ${s2.pekerjaan})</td>
        </tr>
      </table>
      <table style="width:100%;margin-top:6px;font-size:9.3pt;">
        <tr>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Saksi-saksi:<br/><br/>
            1. ___________________<br/>(${s1.nama})<br/><br/>
            2. ___________________<br/>(${s2.nama})
          </td>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Mengetahui,<br/>
            Kepala Desa / Lurah ${d.kelurahan || '............'}<br/><br/><br/><br/>
            ( .................................... )
          </td>
          <td style="width:34%;text-align:center;vertical-align:top;">
            ${d.shortCity}, ${d.tanggal || '........................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;margin:5px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '....................................'})</strong>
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
        (Sesuai Pasal 3, Pasal 4 ayat (2), Pasal 6, dan Pasal 13 Permen ATR/BPN Nomor 13 Tahun 2017 tentang Tata Cara Blokir dan Sita)
      </div>
      <p>Kepada Yth. <strong>Kepala ${d.kantahName}</strong> di ${d.shortCity}</p>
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
        <tr><td>Luas &amp; Letak Tanah</td><td>:</td><td>± ${d.luas || '..........'} m&sup2;, Kel. ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}, ${d.kabKota}</td></tr>
        <tr><td>Dasar / Hubungan Hukum</td><td>:</td><td>${d.activeSchemeLabel || 'Gugatan / Sengketa / Perbuatan Hukum'} (No. Dokumen/Perkara: ${d.noPerkara || '....................'}${d.tglDokPendukung ? ' tgl. ' + d.tglDokPendukung : ''})</td></tr>
      </table>
      <p><strong>PERNYATAAN PERSETUJUAN WAJIB (Pasal 4 ayat (2) &amp; Pasal 6 angka 1 Permen ATR/BPN 13/2017):</strong></p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya menyatakan <strong>bersedia dilakukan pemeriksaan atas permohonan pencatatan blokir dimaksud</strong> beserta bukti hubungan hukum dan alasan pemblokiran oleh Kepala Kantor Pertanahan atau pejabat yang ditunjuk (Pasal 4 ayat (2) Permen ATR/BPN Nomor 13 Tahun 2017);</li>
        <li style="margin-bottom:6px;">Saya menyatakan bahwa permohonan pencatatan blokir ini baru diajukan <strong>untuk pertama kalinya (maksimal 1 kali oleh 1 pemohon pada 1 objek yang sama)</strong> sesuai Pasal 3 ayat (2) huruf b Permen ATR/BPN Nomor 13 Tahun 2017;</li>
        <li style="margin-bottom:6px;">Saya <strong>SETUJU DAN MENYADARI SEPENUHNYA bahwa pencatatan pemblokiran atas permohonan perorangan/badan hukum berlaku selama 30 (tiga puluh) hari kalender sejak tanggal pencatatan dan HAPUS DENGAN SENDIRINYA apabila jangka waktunya berakhir tanpa adanya perpanjangan berdasarkan penetapan atau putusan pengadilan</strong> (Pasal 6 angka 1 jo. Pasal 13 Permen ATR/BPN Nomor 13 Tahun 2017);</li>
        <li style="margin-bottom:6px;">Seluruh bukti hubungan hukum yang dilampirkan adalah asli/sah dan saya bertanggung jawab penuh secara perdata maupun pidana atas kebenarannya.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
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
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:12px;">PERMOHONAN PERTIMBANGAN TEKNIS PERTANAHAN (PTP)</div>
      <p>Kepada Yth.<br/><strong>Kepala ${d.kantahName}</strong><br/>di tempat.</p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;">
        <tr><td style="width:38%;">Nama</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Nomor Induk Kependudukan (NIK)</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>NPWP</td><td>:</td><td>${d.npwp || '............................................................'}</td></tr>
        <tr><td>Nomor Induk Berusaha (NIB) *)</td><td>:</td><td>${d.nib || '- (diisi bagi Pelaku Usaha yang sudah memiliki NIB)'}</td></tr>
        <tr><td>Alamat &amp; No. Telepon / Email</td><td>:</td><td>${d.alamat || '....................................'} (${d.telepon || '-'}${d.email ? ' / ' + d.email : ''})</td></tr>
        <tr><td>Bertindak untuk dan atas nama</td><td>:</td><td>${d.namaBadanHukum || 'Diri Sendiri'}</td></tr>
      </table>
      <p style="margin-bottom:4px;">dengan ini mengajukan permohonan <strong>Pertimbangan Teknis Pertanahan</strong> untuk kegiatan (** pilih sesuai jenis PTP):</p>
      <div style="margin-left:14px;margin-bottom:8px;font-size:9.5pt;">
        [ ${!d.activeSchemeId || ['PTP.01', 'PTP.02', 'PTP.03'].includes(d.activeSchemeId) ? '☑' : '☐'} ] 1. Penerbitan Kesesuaian Kegiatan Pemanfaatan Ruang (PKKPR Berusaha / Nonberusaha / PSN);<br/>
        [ ${d.activeSchemeId === 'PTP.04' || String(d.jenisPermohonan).includes('Timbul') ? '☑' : '☐'} ] 2. Penegasan Status dan Rekomendasi Penguasaan Tanah Timbul; atau<br/>
        [ ${d.activeSchemeId === 'PTP.05' ? '☑' : '☐'} ] 3. Penyelenggaraan Kebijakan Penggunaan dan Pemanfaatan Tanah.
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.6pt;">
        <tr><td style="width:38%;">Letak Bidang Tanah</td><td style="width:3%;">:</td><td>${d.lokasiTanah || '..................'}, Kel. ${d.kelurahan || '..................'}, Kec. ${d.kecamatan || '..................'}, ${d.kabKota}, ${d.provinsi}</td></tr>
        <tr><td>Luas Tanah yang Dimohon</td><td>:</td><td>± <strong>${d.luas || '..........'} m&sup2;</strong></td></tr>
        <tr><td>Status / Penguasaan Tanah</td><td>:</td><td>${d.jenisHak ? d.jenisHak + ' ' : ''}${d.noHak || 'Tanah Negara / Belum Terdaftar'} (${d.dasarPerolehan || 'Bukti penguasaan terlampir'})</td></tr>
        <tr><td>Penggunaan Tanah Saat Ini</td><td>:</td><td>${d.penggunaanSaatIni || '............................................................'}</td></tr>
        <tr><td>Rencana Kegiatan / Penggunaan Tanah</td><td>:</td><td><strong>${d.rencanaKegiatan || '............................................................'}</strong></td></tr>
        <tr><td>Kode dan Nama KBLI ***)</td><td>:</td><td>${d.kbli || '- (khusus Pelaku Usaha)'}</td></tr>
      </table>
      <p style="margin-bottom:3px;font-size:9.5pt;"><strong>Lampiran Kelengkapan Resmi (Lampiran II Permen ATR/BPN Nomor 12 Tahun 2021):</strong></p>
      <ol style="padding-left:22px;margin:0 0 8px 0;font-size:9pt;">
        <li>Sketsa/peta lokasi bidang tanah yang dimohon beserta daftar koordinat batas poligon (format digital .shp/.kml);</li>
        <li>Salinan KTP dan NPWP Pemohon (serta Akta Pendirian &amp; SK Pengesahan Badan Hukum apabila Pemohon Badan Hukum);</li>
        <li>Nomor Induk Berusaha (NIB) dan KBLI dari sistem OSS (apabila Pelaku Usaha telah memiliki NIB);</li>
        <li>Keterangan rencana penggunaan dan pemanfaatan tanah (proposal / rencana induk / siteplan);</li>
        <li>Bukti penguasaan dan/atau pemilikan tanah (atau Surat Pernyataan Kesediaan Pemilik Tanah untuk Dilepaskan Haknya);</li>
        <li>Surat Kuasa bermeterai cukup apabila pengurusan dikuasakan kepada pihak lain;</li>
        <li>Dokumen/rekomendasi teknis instansi terkait (khusus permohonan Tanah Timbul / wilayah pesisir / pulau kecil bila relevan).</li>
      </ol>
      <p style="text-align:justify;font-size:9.5pt;">
        Demikian permohonan ini kami sampaikan, kami <strong>bertanggung jawab atas kebenaran persyaratan yang dilampirkan di atas</strong>, bersedia mendampingi petugas pada saat peninjauan lapangan (Pasal 18 Permen 12/2021), dan kami <strong>menyatakan akan mematuhi semua ketentuan dan persyaratan yang ditetapkan dalam Pertimbangan Teknis Pertanahan</strong> (termasuk pelaporan berkala kemajuan perolehan &amp; penggunaan tanah setiap 3 bulan bagi pemegang PKKPR Berusaha).
      </p>
      <table style="width:100%;margin-top:14px;">
        <tr>
          <td style="width:55%;font-size:8.5pt;vertical-align:bottom;">*) diisi bagi Pelaku Usaha yang sudah memiliki NIB OSS<br/>**) pilih salah satu kegiatan PTP<br/>***) KBLI khusus pemohon Pelaku Usaha</td>
          <td style="text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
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
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran VIII Permen ATR/BPN No. 18/2021 jo. Kepmen ATR/BPN No. 1339/SK-HK.02/X/2022</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">
        SURAT PERNYATAAN PENINGKATAN HAK MENJADI HAK MILIK (RUMAH TINGGAL / RUKO / RUKAN)
      </div>
      <div style="text-align:center;font-size:9.5pt;margin-bottom:16px;">
        (Sesuai Pasal 149–153 &amp; Lampiran VIII Permen ATR/BPN No. 18 Tahun 2021 jo. Diktum KEDUA Kepmen ATR/BPN No. 1339/SK-HK.02/X/2022)
      </div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama Lengkap (WNI)</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Pekerjaan</td><td>:</td><td>${d.nik || '........................'} / ${d.pekerjaan || '........................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Selaku pemegang hak atas bidang tanah <strong>${d.jenisHak || 'HGB / Hak Pakai'} Nomor ${d.noHak || '..........'}</strong> seluas <strong>${d.luas || '..........'} m&sup2;</strong> di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya adalah <strong>Warga Negara Indonesia (WNI) tunggal</strong> yang memenuhi syarat sebagai subjek Hak Milik;</li>
        <li style="margin-bottom:6px;">Bidang tanah tersebut nyata-nyata dipergunakan untuk: (a) <strong>rumah tinggal</strong> dengan luas s.d. <strong>600 m&sup2;</strong>, atau (b) <strong>rumah toko (ruko) / rumah kantor (rukan)</strong> dengan luas s.d. <strong>120 m&sup2;</strong> yang <strong>bukan merupakan Satuan Rumah Susun (non-HMSRS)</strong> serta memiliki <strong>Izin Mendirikan Bangunan (IMB) / Persetujuan Bangunan Gedung (PBG) fungsi campuran tempat tinggal sekaligus tempat usaha/kantor</strong> (Diktum KEDUA huruf b Kepmen ATR/BPN Nomor 1339/SK-HK.02/X/2022);</li>
        <li style="margin-bottom:6px;">Dengan dimohonkannya Hak Milik ini, kepemilikan tanah untuk rumah tinggal saya <strong>tidak melebihi batas maksimum 5 (lima) bidang tanah</strong> secara kumulatif sesuai ketentuan Lampiran VIII Permen ATR/BPN Nomor 18 Tahun 2021;</li>
        <li style="margin-bottom:6px;">Bidang tanah masih dikuasai secara fisik, tidak berada dalam keadaan sengketa/konflik/perkara, dan apabila sedang dibebani Hak Tanggungan telah memperoleh surat persetujuan tertulis dari Kreditor pemegang Hak Tanggungan;</li>
        <li style="margin-bottom:6px;">Apabila di kemudian hari pernyataan ini terbukti tidak benar, saya bertanggung jawab penuh secara perdata dan pidana serta bersedia Hak Milik yang diterbitkan dibatalkan oleh pejabat yang berwenang.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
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
      <table class="doc-border-table" style="width:100%;border-collapse:collapse;font-size:9.5pt;margin:10px 0;">
        <thead><tr style="background:#f2f2f2;"><th style="padding:5px;width:8%;">No</th><th style="padding:5px;">Jenis &amp; Nomor Hak</th><th style="padding:5px;">NIB / Surat Ukur</th><th style="padding:5px;">Luas (m&sup2;)</th></tr></thead>
        <tbody>
          <tr><td style="padding:5px;text-align:center;">1.</td><td style="padding:5px;">${d.jenisHak || 'HM/HGB/HP'} No. ${d.noHak || '............'}</td><td style="padding:5px;">${d.nib || '............'}</td><td style="padding:5px;">${d.luas || '............'}</td></tr>
          <tr><td style="padding:5px;text-align:center;">2.</td><td style="padding:5px;">............................................</td><td style="padding:5px;">........................</td><td style="padding:5px;">............</td></tr>
          <tr><td style="padding:5px;text-align:center;">3.</td><td style="padding:5px;">............................................</td><td style="padding:5px;">........................</td><td style="padding:5px;">............</td></tr>
        </tbody>
      </table>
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
      <p>Kepada Yth. <strong>Penanggung Jawab Pengelolaan Pengaduan — Kepala ${d.kantahName}</strong></p>
      <p><strong>A. IDENTITAS PENGADU / KUASA (Pasal 4 ayat (2) huruf a-b)</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Orang / Institusi</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong>${d.namaBadanHukum ? ' / ' + d.namaBadanHukum : ''}</td></tr>
        <tr><td>NIK</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Alamat Lengkap</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>No. Telepon / WA &amp; Email</td><td>:</td><td>${d.telepon || '....................................'}${d.email ? ' / ' + d.email : ''}</td></tr>
      </table>
      <p><strong>B. KATEGORI &amp; OBJEK PENGADUAN</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Kategori Pengaduan</td><td style="width:3%;">:</td><td><strong>${d.activeSchemeLabel || 'Pengaduan Layanan / Kasus Pertanahan'}</strong></td></tr>
        <tr><td>Objek Hak / Letak Tanah</td><td>:</td><td>${d.jenisHak || 'HM/HGB/HP/Tanah'} No. ${d.noHak || '..........'}, Kel. ${d.kelurahan || '................'}, Kec. ${d.kecamatan || '................'}, ${d.kabKota}</td></tr>
        <tr><td>Hubungan Hukum Pengadu</td><td>:</td><td>${d.dasarPerolehan || 'Pemegang Hak / Ahli Waris / Pihak Berkepentingan (lampirkan bukti)'}</td></tr>
      </table>
      <p><strong>C. URAIAN SINGKAT KRONOLOGIS PENGADUAN / KASUS (Pasal 4 ayat (2) huruf c &amp; ayat (3))</strong></p>
      <div style="border:1px solid #000;min-height:85pt;padding:8px;margin-bottom:10px;font-size:9.5pt;white-space:pre-line;">${
        d.kronologiPengaduan
          ? d.kronologiPengaduan
          : '<em>(Tuliskan kronologis kejadian/permasalahan, nomor berkas terkait, serta tuntutan/harapan tindak lanjut secara jelas dan lengkap. Untuk Kasus Pertanahan wajib melampirkan bukti penguasaan/kepemilikan tanah &amp; data pendukung objek sengketa/konflik.)</em>'
      }</div>
      <div style="font-size:8.5pt;border:1px dashed #555;padding:6px;margin-bottom:10px;">
        <strong>Kanal Pengaduan Resmi Kementerian ATR/BPN (Pasal 4 ayat (1)):</strong> Loket Tatap Muka · WA Hotline <strong>0811-1068-0000</strong> · Email <strong>surat@atrbpn.go.id</strong> · SP4N-LAPOR! (<strong>lapor.go.id</strong>) · Whistleblowing System (WBS).
      </div>
      <table style="width:100%;margin-top:14px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Pengadu / Kuasa,<br/><br/><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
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
        ${d.pihak1Nik ? `<tr><td>NIK</td><td>:</td><td>${d.pihak1Nik}</td></tr>` : ''}
        <tr><td>Alamat</td><td>:</td><td>${d.pihak1Alamat || `Kel. ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}, ${d.kabKota}`}</td></tr>
      </table>
      <p style="margin-bottom:4px;"><strong>2. PIHAK KEDUA (Calon Nazhir Sementara):</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:30%;">Nama</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Agama</td><td>:</td><td>${d.nik || '........................'} / ${d.agama || 'Islam'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Menyatakan bahwa sebidang tanah objek Redistribusi Tanah (TORA) yang dipergunakan sebagai tempat peribadatan / fasilitas umum / fasilitas sosial di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, luas ± <strong>${d.luas || '..........'} m&sup2;</strong> (Batas: U: ${d.batasU || '...'}, T: ${d.batasT || '...'}, S: ${d.batasS || '...'}, B: ${d.batasB || '...'}), sebagai tanah wakaf yang belum memiliki Nazhir tetap dikukuhkan. Dengan ini PIHAK PERTAMA menunjuk PIHAK KEDUA sebagai <strong>Nazhir Sementara</strong> untuk pengurusan sertipikasi tanah wakaf TORA, dan PIHAK KEDUA menyatakan bidang tanah tidak dalam konflik/sengketa/perkara, tidak dalam sita, dan tidak sedang dijaminkan.
      </p>
      <table style="width:100%;margin-top:22px;text-align:center;">
        <tr>
          <td style="width:50%;">PIHAK PERTAMA,<br/><br/><br/><br/><strong>(${d.pihak1Nama || '....................................'})</strong></td>
          <td style="width:50%;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>PIHAK KEDUA (Nazhir Sementara),<br/><div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;margin:4px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '....................................'})</strong></td>
        </tr>
      </table>
    </div>
  `;
}

function renderPermohonanLsdLamp6(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran VI Permen ATR/BPN Nomor 2 Tahun 2024 jo. Perpres Nomor 4 Tahun 2026</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:12px;">PERMOHONAN REKOMENDASI PERUBAHAN PENGGUNAAN TANAH<br/>PADA LAHAN SAWAH YANG DILINDUNGI (LSD)</div>
      <p>Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>c.q. Direktur Jenderal Pengendalian dan Penertiban Tanah dan Ruang<br/>di Tempat</p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.6pt;">
        <tr><td style="width:38%;">Nama</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Nomor Induk Kependudukan (NIK)</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>NPWP</td><td>:</td><td>${d.npwp || '............................................................'}</td></tr>
        <tr><td>Nomor Induk Berusaha (NIB) **)</td><td>:</td><td>${d.nib || '- (diisi bila berkaitan dengan kegiatan berusaha / OSS)'}</td></tr>
        <tr><td>Kode dan Nama KBLI **)</td><td>:</td><td>${d.kbli || '- (diisi bila berkaitan dengan kegiatan berusaha)'}</td></tr>
        <tr><td>Alamat &amp; No. Telepon / Email</td><td>:</td><td>${d.alamat || '....................................'} (${d.telepon || '-'}${d.email ? ' / ' + d.email : ''})</td></tr>
        <tr><td>Bertindak untuk dan atas nama</td><td>:</td><td>${d.namaBadanHukum || 'Diri Sendiri / Instansi'}</td></tr>
      </table>
      <p style="text-align:justify;margin-bottom:4px;">Dengan ini mengajukan permohonan <strong>Rekomendasi Perubahan Penggunaan Tanah pada Lahan Sawah yang Dilindungi (LSD)</strong> dengan keterangan sebagai berikut:</p>
      <table style="width:96%;border-collapse:collapse;margin:0 0 8px 12px;font-size:9.5pt;">
        <tr><td style="width:40%;">1. Letak Tanah — Jalan, Nomor, RT/RW</td><td style="width:3%;">:</td><td>${d.lokasiTanah || '........................................................'}</td></tr>
        <tr><td>&nbsp;&nbsp;&nbsp;&nbsp;Desa/Kelurahan &amp; Kecamatan</td><td>:</td><td>Kel. ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}</td></tr>
        <tr><td>&nbsp;&nbsp;&nbsp;&nbsp;Kabupaten/Kota &amp; Provinsi</td><td>:</td><td>${d.kabKota}, Provinsi ${d.provinsi}</td></tr>
        <tr><td>2. Luas Tanah yang Dimohon</td><td>:</td><td>± <strong>${d.luas || '..........'} m&sup2;</strong></td></tr>
        <tr><td>3. Status / Penguasaan Tanah</td><td>:</td><td>${d.jenisHak || 'HM/HGB/HP/Tanah Negara'} No. ${d.noHak || '..........'} (${d.dasarPerolehan || 'Alas hak terlampir'})</td></tr>
        <tr><td>4. Penggunaan Tanah Saat Ini</td><td>:</td><td>${d.penggunaanSaatIni || 'Lahan Sawah'}</td></tr>
        <tr><td>5. Rencana Kegiatan / Pemanfaatan</td><td>:</td><td><strong>${d.rencanaKegiatan || '........................................................'}</strong></td></tr>
      </table>
      <p style="margin-bottom:3px;font-size:9.5pt;">Sebagai kelengkapan permohonan sesuai <strong>Pasal 13 &amp; Lampiran VI Permen ATR/BPN Nomor 2 Tahun 2024</strong>, bersama ini kami lampirkan:</p>
      <ol style="padding-left:22px;margin:0 0 8px 0;font-size:8.9pt;">
        <li>Surat pernyataan komitmen pelaksanaan pembangunan dalam jangka waktu paling lama 3 (tiga) tahun;</li>
        <li>Peta atau sketsa lokasi yang dimohon beserta koordinat batas poligon (format digital .shp/.kml);</li>
        <li>Bukti pemilikan tanah dan/atau penguasaan tanah;</li>
        <li>Keterangan rencana penggunaan tanah dan pemanfaatan tanah (proposal / rencana induk / siteplan);</li>
        <li>Salinan Kartu Tanda Penduduk (KTP) pemohon;</li>
        <li>Salinan Nomor Pokok Wajib Pajak (NPWP) pemohon;</li>
        <li>Salinan Akta Pendirian dan SK Pengesahan Badan Hukum (apabila pemohon badan hukum);</li>
        <li>Salinan Nomor Induk Berusaha (NIB) dari sistem OSS (khusus kegiatan berusaha **);</li>
        <li>Salinan Kode dan Nama KBLI yang dimohonkan (khusus kegiatan berusaha **);</li>
        <li>Dokumen Kesesuaian Kegiatan Pemanfaatan Ruang (KKPR) atau bukti permohonan KKPR / Informasi Kesesuaian Tata Ruang (apabila ada);</li>
        <li>Dokumen Penetapan Lokasi / persetujuan proyek strategis (khusus Kepentingan Umum / Proyek Strategis Nasional);</li>
        <li>Dokumen ketersediaan alokasi anggaran APBN/APBD atau skema pembiayaan resmi (khusus Instansi Pemerintah); dan</li>
        <li>Surat kuasa bermeterai cukup apabila pengurusan dikuasakan.</li>
      </ol>
      <table style="width:100%;margin-top:10px;">
        <tr>
          <td style="width:55%;font-size:8.3pt;vertical-align:bottom;">
            <strong>Tembusan Yth.:</strong><br/>
            1. Menteri Agraria dan Tata Ruang/Kepala BPN;<br/>
            2. Gubernur Provinsi ${d.provinsi};<br/>
            3. Kepala ${d.kanwilName};<br/>
            4. Bupati/Wali Kota (${d.kabKota});<br/>
            5. Kepala ${d.kantahName}.<br/>
            <em>**) diisi untuk permohonan berkaitan dengan kegiatan berusaha (Pasal 13 ayat (5) Permen 2/2024)</em>
          </td>
          <td style="text-align:center;vertical-align:top;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Pemohon,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td>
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
        Selaku subjek penerima Hak Milik melalui kegiatan Redistribusi Tanah (TORA) atas bidang tanah seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> (NIB: ${d.nib || '................'}) terletak di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya pada saat pendaftaran hak ini <strong>belum mampu membayar lunas Bea Perolehan Hak atas Tanah dan Bangunan (BPHTB)</strong> yang terutang sesuai ketentuan peraturan perundang-undangan;</li>
        <li style="margin-bottom:6px;">Saya <strong>bersedia dan sanggup melunasi BPHTB terutang</strong> kepada ${d.pemdaName} pada saat melaksanakan perbuatan hukum peralihan/pembebanan hak atau sesuai ketentuan peraturan perpajakan daerah, serta menerima pencatatan status BPHTB Terutang pada Buku Tanah dan Sertipikat Elektronik (Sertipikat-el);</li>
        <li style="margin-bottom:6px;">Saya mematuhi ketentuan <strong>larangan pengalihan Hak Atas Tanah hasil Redistribusi Tanah</strong> sebagaimana tercantum dalam Surat Keputusan Redistribusi Tanah dan kolom Batasan pada Buku Tanah/Sertipikat.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Yang Membuat Pernyataan,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderPernyataanPerairan198(d: TemplateData): string {
  const s1 = d.s1 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  const s2 = d.s2 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 198 ayat (2) Permen ATR/BPN No. 18 Tahun 2021 jo. SE Menteri ATR/BPN No. HT.03/757/VI/2022</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:12px;">SURAT PERNYATAAN PENGUASAAN DAN PEMANFAATAN WILAYAH PERAIRAN<br/>SECARA TURUN-TEMURUN (≥ 20 TAHUN)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama Lengkap</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Umur</td><td>:</td><td>${d.nik || '........................'} / ${d.umur || '......'} Tahun</td></tr>
        <tr><td>Pekerjaan &amp; Alamat</td><td>:</td><td>${d.pekerjaan || '..................'} — ${d.alamat || '....................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan Hak Atas Tanah pada Wilayah Perairan seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> terletak di ${d.lokasiTanah || 'Pesisir / Perairan ..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi}, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:10px;">
        <li style="margin-bottom:5px;">Saya dan para pendahulu saya <strong>telah tinggal, menetap, menguasai, dan memanfaatkan bidang pada Wilayah Perairan tersebut secara turun-temurun selama 20 (dua puluh) tahun atau lebih secara berturut-turut</strong> (sejak tahun <strong>${d.tahunKuasai || '........'}</strong>);</li>
        <li style="margin-bottom:5px;">Penguasaan dan pemanfaatan tersebut dilakukan dengan iktikad baik, tidak mengganggu alur pelayaran umum / kepentingan umum, tidak dalam sengketa/perkara, tidak melakukan reklamasi tanpa izin, serta mematuhi rencana tata ruang / zonasi wilayah pesisir dan kelestarian lingkungan perairan;</li>
        <li style="margin-bottom:5px;">Sesuai <strong>SE Menteri ATR/BPN Nomor HT.03/757/VI/2022</strong>, saya memahami dan menyetujui bahwa hak atas tanah pada wilayah perairan hanya diberikan dalam bentuk <strong>Hak Guna Bangunan atau Hak Pakai</strong> (bukan Hak Milik), <strong>dilarang diubah/ditingkatkan menjadi Hak Milik</strong>, serta <strong>dilarang dialihkan kepada pihak lain di luar komunitas masyarakat tradisional/pesisir setempat</strong> tanpa izin tertulis pejabat yang berwenang;</li>
        <li style="margin-bottom:5px;">Saya bertanggung jawab penuh secara perdata maupun pidana apabila pernyataan ini terbukti tidak benar dan bersedia menerima pembatalan hak atas tanah oleh pejabat yang berwenang.</li>
      </ol>
      <p style="font-size:9.3pt;margin-bottom:4px;">Demikian surat pernyataan ini dibuat dengan disaksikan oleh 2 (dua) orang saksi masyarakat setempat:</p>
      <table style="width:100%;font-size:9pt;margin-bottom:8px;">
        <tr>
          <td style="width:50%;">1. Saksi I: <strong>${s1.nama}</strong> (${s1.umur}, ${s1.pekerjaan})</td>
          <td style="width:50%;">2. Saksi II: <strong>${s2.nama}</strong> (${s2.umur}, ${s2.pekerjaan})</td>
        </tr>
      </table>
      <table style="width:100%;margin-top:8px;font-size:9.3pt;">
        <tr>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Saksi-saksi:<br/><br/>
            1. ___________________<br/>(${s1.nama})<br/><br/>
            2. ___________________<br/>(${s2.nama})
          </td>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Mengetahui,<br/>
            Kepala Desa / Lurah ${d.kelurahan || '............'}<br/><br/><br/><br/>
            ( .................................... )
          </td>
          <td style="width:34%;text-align:center;vertical-align:top;">
            ${d.shortCity}, ${d.tanggal || '........................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;margin:5px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '....................................'})</strong>
          </td>
        </tr>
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
        Selaku calon Subjek Reforma Agraria (TORA) Tahun 2026 atas <strong>1 (satu) bidang tanah individual</strong> seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> (NIB: ${d.nib || '................'}) terletak di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, dengan ini menyatakan dengan penuh kesadaran bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya telah menerima sosialisasi utuh dan <strong>SETUJU sebagai calon Subjek Reforma Agraria melalui mekanisme pemberian Hak Atas Tanah berjangka waktu (Hak Pakai / HGB) di atas Hak Pengelolaan (HPL) Badan Bank Tanah</strong>;</li>
        <li style="margin-bottom:6px;">Saya bersedia menandatangani Perjanjian Pemanfaatan Tanah dengan Badan Bank Tanah serta mematuhi larangan pengalihan, pemisahan, pemecahan, dan penggabungan tanpa persetujuan pemegang HPL dan larangan pengalihan kurang dari 10 (sepuluh) tahun;</li>
        <li style="margin-bottom:6px;">Saya sanggup mengusahakan secara aktif paling lambat 2 (dua) tahun sejak penetapan, memelihara tanah dan kesuburannya, serta tunduk pada ketentuan peraturan perundang-undangan Reforma Agraria (UU No. 10 Tahun 2026).</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Calon Subjek Reforma Agraria (Individual),<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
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
        Selaku pemilik / pihak yang menguasai / pemegang hak <strong>${d.jenisHak || 'HM/HGB/HP'} Nomor ${d.noHak || '..........'}</strong> atas Objek Pengadaan Tanah berupa sebidang tanah seluas <strong>${d.luas || '..........'} m&sup2;</strong> (NIB/NIS: ${d.nib || '................'}) beserta bangunan/tanaman/benda berkaitan dengan tanah, terletak di Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi}, dengan ini menyatakan:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Bahwa saya telah <strong>melepaskan / menyerahkan Hak Atas Tanah dan/atau bangunan, tanaman, serta benda-benda lain yang berkaitan dengan tanah tersebut kepada Negara</strong> dalam rangka Pengadaan Tanah bagi Pembangunan untuk Kepentingan Umum bersamaan dengan penerimaan Ganti Kerugian;</li>
        <li style="margin-bottom:6px;">Bahwa sejak pelepasan hak ini dilaksanakan di hadapan Kepala ${d.kantahName} / pejabat yang ditunjuk, hubungan hukum saya dengan objek tanah menjadi hapus, sertipikat/alat bukti asli diserahkan untuk dicatat hapusnya hak, dan tanah menjadi Tanah Negara (Pasal 134 Permen 19/2021);</li>
        <li style="margin-bottom:6px;"><strong>Pernyataan Tanggung Jawab Mutlak (Pasal 132 ayat (1) huruf b):</strong> Saya bertanggung jawab mutlak secara perdata maupun pidana atas kebenaran dan keabsahan seluruh bukti penguasaan/kepemilikan Objek Pengadaan Tanah yang diserahkan.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:50%;text-align:center;">Dihadapan,<br/>Kepala ${d.kantahName} / Pejabat Ditunjuk<br/><br/><br/>( ........................................ )</td>
          <td style="width:50%;text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Pihak yang Berhak,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td>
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
      <p>Kepada Yth.<br/><strong>Kepala ${d.kantahName}</strong><br/>di – <strong>${d.shortCity}</strong></p>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:38%;">Nama Pengadu / Institusi</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong>${d.namaBadanHukum ? ' (' + d.namaBadanHukum + ')' : ''}</td></tr>
        <tr><td>NIK / Identitas &amp; No. HP</td><td>:</td><td>${d.nik || '........................'} / ${d.telepon || '........................'}</td></tr>
        <tr><td>Alamat &amp; Email</td><td>:</td><td>${d.alamat || '....................................'}${d.email ? ' (' + d.email + ')' : ''}</td></tr>
        <tr><td>No. Berkas &amp; Tgl. Kutipan Nilai Tanah</td><td>:</td><td><strong>${d.noDokPendukung || '....................................'}</strong>${d.tglDokPendukung ? ' (Tgl. ' + d.tglDokPendukung + ')' : ''}</td></tr>
      </table>
      <p style="text-align:justify;">
        Dengan ini mengajukan <strong>Pengaduan Keberatan atas Informasi Nilai Tanah (Peta ZNT ${d.kabKota} — atribut NILAIZN)</strong> terhadap bidang tanah <strong>${d.jenisHak || 'HM/HGB/HP'} Nomor ${d.noHak || '..........'}</strong> (NIB: ${d.nib || '-'}) seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}.
      </p>
      ${
        d.kronologiPengaduan
          ? `<div style="border:1px solid #000;padding:7px;margin-bottom:8px;font-size:9.3pt;white-space:pre-line;"><strong>Alasan Keberatan &amp; Data Pembanding Pasar Wajar:</strong><br/>${d.kronologiPengaduan}</div>`
          : ''
      }
      <p style="margin-bottom:4px;">Sebagai kelengkapan wajib sesuai <strong>Pasal 58 ayat (1) Permen ATR/BPN Nomor 3 Tahun 2026</strong>, bersama ini kami lampirkan:</p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:10px;font-size:9.5pt;">
        <li>Surat permohonan tertulis kepada Kepala ${d.kantahName};</li>
        <li>Salinan identitas diri pengadu / akta pendirian badan hukum / badan usaha / lembaga tidak berbadan hukum / yang dikuasakannya;</li>
        <li>Salinan sertipikat hak atas tanah atau bukti penguasaan lainnya;</li>
        <li>Nomor berkas layanan informasi Nilai Tanah;</li>
        <li>Kutipan Nilai Tanah / Kutipan ZNT objek yang diajukan keberatan;</li>
        <li>Bukti transaksi jual beli; dan/atau</li>
        <li>Bukti lainnya yang menerangkan Nilai Tanah wajar di lapangan (beserta pemetaan sederhana lokasi bidang).</li>
      </ol>
      <div style="font-size:8.5pt;border:1px dashed #555;padding:6px;margin-bottom:10px;">
        <strong>Catatan Prosedur (Pasal 59–60 Permen ATR/BPN 3/2026):</strong> Pengaduan Informasi Nilai Tanah ditangani secara periodik setiap 3 bulan sekali (Jan–Mar, Apr–Jun, Jul–Sep, Okt–Des; berkas masuk setelah tgl 15 akhir periode diproses periode berikutnya) melalui tahapan: Pengkajian Pengaduan → Gelar Awal di Kantah → Usulan Penyelesaian ke Kepala ${d.kanwilName} → Rekomendasi Perbaikan Peta Nilai Tanah → SK Perubahan Pemanfaatan Peta Nilai Tanah.
      </div>
      <table style="width:100%;margin-top:16px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Pengadu / Pemohon,<br/><br/><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderFormulirPpid32(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran III Permen ATR/BPN No. 32 Tahun 2021 (PPID) jo. Permen ATR/BPN No. 3 Tahun 2025</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:12px;">FORMULIR PERMOHONAN INFORMASI PUBLIK / INFORMASI TATA RUANG</div>
      <p style="font-size:9.3pt;margin-bottom:6px;"><strong>Nomor Pendaftaran :</strong> ${d.noDokPendukung || '............................................ <em>(diisi petugas PPID)</em>'}</p>
      <p>Kepada Yth.<br/><strong>Pejabat Pengelola Informasi dan Dokumentasi (PPID) — ${d.kantahName}</strong><br/>di ${d.shortCity}</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:9.6pt;">
        <tr><td style="width:36%;">Nama Pemohon / Badan Hukum</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong>${d.namaBadanHukum ? ' (' + d.namaBadanHukum + ')' : ''}</td></tr>
        <tr><td>NIK / No. Pengesahan BH</td><td>:</td><td>${d.nik || '............................................................'}${d.noAhu ? ' / ' + d.noAhu : ''}</td></tr>
        <tr><td>Pekerjaan &amp; Alamat</td><td>:</td><td>${d.pekerjaan || '..................'} — ${d.alamat || '....................................'}</td></tr>
        <tr><td>No. Telepon / WhatsApp</td><td>:</td><td>${d.telepon || '............................................................'}</td></tr>
        <tr><td>Alamat E-mail</td><td>:</td><td>${d.email || '............................................................'}</td></tr>
        <tr><td>Rincian Informasi yang Dibutuhkan</td><td>:</td><td><strong>${d.activeSchemeLabel || d.jenisPermohonan}</strong> (Lokasi/Objek: Kel. ${d.kelurahan || '..........'}, Kec. ${d.kecamatan || '..........'}, No. Hak/Objek: ${d.noHak || '-'})${d.kronologiPengaduan ? '<br/>' + d.kronologiPengaduan : ''}</td></tr>
        <tr><td>Tujuan Penggunaan Informasi</td><td>:</td><td>${d.rencanaKegiatan || '............................................................'}</td></tr>
        <tr><td>Cara Memperoleh Informasi *)</td><td>:</td><td>[ ☑ ] Melihat / membaca / mendengarkan / mencatat<br/>[ ☑ ] Mendapatkan salinan informasi (hardcopy / softcopy)</td></tr>
        <tr><td>Cara Mendapatkan Salinan Informasi *)</td><td>:</td><td>[ ☐ ] Mengambil langsung &nbsp;&nbsp; [ ☐ ] Kurir / Pos &nbsp;&nbsp; [ ☐ ] Faksimili &nbsp;&nbsp; [ ☑ ] E-mail / Elektronik</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.3pt;">
        <strong>Pernyataan Pemohon (Pasal 22 ayat (5) Permen ATR/BPN 32/2021):</strong> Saya menyatakan bahwa informasi yang dimohonkan akan digunakan sesuai tujuan di atas, melampirkan bukti identitas diri / pengesahan badan hukum (serta bukti penguasaan/kepemilikan tanah apabila terkait bidang tanah), dan <strong>bersedia diminta pertanggungjawaban secara hukum apabila informasi tersebut disalahgunakan</strong>.
      </p>
      <div style="font-size:8.5pt;border:1px dashed #555;padding:6px;margin-bottom:10px;">
        <strong>Hak Pemohon Informasi (Lampiran III Permen 32/2021 &amp; Permen 3/2025):</strong><br/>
        • Jawaban tertulis PPID maks. <strong>10 Hari Kerja</strong> (dapat diperpanjang <strong>1 × 7 Hari Kerja</strong>); khusus Penyediaan Informasi Bidang Tata Ruang SLA <strong>12 Hari Kerja</strong>.<br/>
        • Keberatan kepada Atasan PPID maks. <strong>30 Hari Kerja</strong> (tanggapan tertulis maks. 30 HK); permohonan penyelesaian sengketa ke Komisi Informasi maks. <strong>14 Hari Kerja</strong>. &nbsp; <em>*) Pilih salah satu</em>
      </div>
      <table style="width:100%;margin-top:14px;">
        <tr>
          <td style="width:50%;text-align:center;">Petugas Pelayanan Informasi / PPID,<br/><br/><br/>( ........................................ )</td>
          <td style="width:50%;text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Pemohon Informasi,<br/><br/><br/><strong>(${d.nama || '........................................'})</strong></td>
        </tr>
      </table>
    </div>
  `;
}

function renderDaftarPengeluaranRiilTak(d: TemplateData): string {
  const ts = d.takSnapshot || {};
  const modeLabelMap: Record<string, string> = {
    dalam_kota_le8: `Dalam ${d.kabKota} (≤ 8 Jam)`,
    dalam_kota_gt8: `Dalam ${d.kabKota} (> 8 Jam)`,
    luar_kota_mdo_btg: `Perjalanan Luar Kota dalam Provinsi ${d.provinsi}`,
    medan_khusus: 'Wilayah Kepulauan / Medan Laut-Khusus (At Cost)',
  };
  const jalur = modeLabelMap[ts.mode] || `Dalam ${d.kabKota} / Medan Peninjauan`;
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
        <tr><td>Lokasi Bidang &amp; Koordinat Geotagging</td><td>:</td><td>Kel. ${d.kelurahan || '..................'}, Kec. ${d.kecamatan || '..................'}, ${d.kabKota} (Lat/Lon: ........................)</td></tr>
        <tr><td>Jalur · Petugas · Durasi</td><td>:</td><td>${jalur} · ${petugas} orang · ${hari} hari (${malam} malam inap)</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.5pt;margin-bottom:6px;">
        Menyatakan dengan sesungguhnya bahwa biaya Transportasi, Akomodasi, dan Konsumsi (TAK) di bawah ini adalah pengeluaran riil lapangan di luar tarif PNBP (Pasal 21 PP 128/2015) yang <em>tidak disediakan langsung dalam bentuk natura oleh pemohon</em> dan/atau tidak dapat diperoleh bukti pengeluaran formalnya (sesuai prinsip Pasal 34 ayat (3) PMK 113/2012 jo. Pasal 36D PMK 119/2023):
      </p>
      <table class="doc-border-table" style="width:100%;border-collapse:collapse;font-size:9.5pt;margin-bottom:10px;">
        <thead>
          <tr style="background:#f0f0f0;">
            <th style="width:6%;text-align:center;">No.</th>
            <th style="width:42%;text-align:left;">Uraian Komponen TAK</th>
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
      <p style="text-align:justify;font-size:9pt;margin-bottom:10px;">
        <strong>Pernyataan Akuntabilitas (merujuk Pasal 36 PMK 113/2012):</strong> Kami tidak melakukan pemalsuan dokumen, penggelembungan harga (<em>mark up</em>), maupun pembebanan ganda atas biaya yang sudah dibiayai DIPA/APBN atau disediakan langsung oleh pemohon. Apabila terdapat indikasi pungutan tidak wajar di luar ketentuan, pemohon berhak melaporkan melalui WA Pengaduan ATR/BPN <strong>0811-1068-0000</strong>, SP4N-LAPOR! (<strong>lapor.go.id</strong>), atau WBS.
      </p>
      <table style="width:100%;margin-top:16px;text-align:center;font-size:9.5pt;">
        <tr>
          <td style="width:50%;">Mengetahui / Pemohon,<br/><br/><br/><br/><strong>(${d.nama || '........................................'})</strong></td>
          <td style="width:50%;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Pelaksana Tugas Lapangan,<br/><br/><br/><strong>(........................................)</strong><br/>NIP. ..................................</td>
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
        <tr><td>No. Telepon (WA) / E-mail</td><td>:</td><td>${d.telepon || '....................................'}${d.email ? ' / ' + d.email : ''}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan permohonan pengukuran bidang tanah pada ${d.kantahName} (Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, luas ± <strong>${d.luas || '..........'} m&sup2;</strong>, NIB/Alas Hak: ${d.nib || d.noHak || '................'}), dengan ini menyatakan bahwa saya <strong>setuju berkas permohonan ditutup dan tidak menuntut pengembalian biaya PNBP</strong> yang telah disetor, apabila:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;font-size:10pt;">
        <li style="margin-bottom:5px;"><strong>Pengukuran tidak dapat dilaksanakan</strong> karena: (a) batas fisik tidak jelas / patok hilang; (b) pemohon dan/atau saksi batas tidak hadir pada waktu yang telah dipilih; (c) lokasi sulit/tidak dapat dijangkau atau terkendala cuaca/keamanan; (d) terdapat sengketa atau tumpang tindih hak/klaim; dan/atau (e) tanah dalam sita atau perkara pengadilan, serta status hukum tanah belum jelas (antara lain tanah ulayat/adat, kawasan hutan, atau kawasan lain yang diatur peraturan perundang-undangan);</li>
        <li style="margin-bottom:5px;">Setelah dilakukan pengolahan, <strong>Peta Bidang Tanah (PBT) tidak dapat terbit</strong> karena bidang tanah berada dalam kawasan hutan atau aset negara sesuai ketentuan peraturan perundang-undangan; dan/atau</li>
        <li style="margin-bottom:5px;"><strong>Peta Bidang Tanah dinyatakan batal dengan sendirinya</strong> apabila di kemudian hari diketahui bahwa tanah yang dimohonkan tumpang tindih dengan bidang lain yang telah terdaftar, tanah negara, atau aset Pemerintah, BUMN, maupun BUMD sesuai ketentuan peraturan perundang-undangan.</li>
      </ol>
      <p style="text-align:justify;">Demikian Surat Pernyataan ini saya buat dengan sebenarnya, tanpa paksaan dari pihak mana pun, untuk dipergunakan sebagai kelengkapan Layanan Pengukuran Terjadwal.</p>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Pemohon,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderPernyataanKurangBayarBphtb(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran SEB Menteri ATR/BPN No. 16/SE-HR.01/VIII/2026 &amp; Mendagri No. 900.1.13.1/5782/SJ (8 Butir Resmi)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:12px;">SURAT PERNYATAAN KESEDIAAN MEMBAYAR<br/>KEKURANGAN BAYAR BEA PEROLEHAN HAK ATAS TANAH DAN BANGUNAN (BPHTB)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.6pt;">
        <tr><td style="width:34%;">Nama Wajib Pajak / Pemohon</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / NPWP</td><td>:</td><td>${d.nik || '....................................'}${d.npwp ? ' / ' + d.npwp : ''}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
        <tr><td>No. Telepon (WA) / E-mail</td><td>:</td><td>${d.telepon || '....................................'}${d.email ? ' / ' + d.email : ''}</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.5pt;">
        Sehubungan dengan permohonan layanan <strong>${d.jenisPermohonan}</strong> atas bidang tanah <strong>${d.jenisHak || 'HM/HGB/HP/HMSRS'} Nomor ${d.noHak || '..........'}</strong> (NIB: ${d.nib || '-'}), luas ± <strong>${d.luas || '..........'} m&sup2;</strong>, terletak di ${d.lokasiTanah || '..................'}, Kel. <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi}, yang status penelitian SSPD BPHTB / BPHTB Nihil-nya belum terverifikasi pada saat pendaftaran pelayanan, dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:10px;font-size:9.4pt;">
        <li style="margin-bottom:4px;">Objek pajak atas perolehan/pendaftaran hak tersebut: (a) telah terdaftar NIBEL/NOP Pajak Daerah dengan nilai transaksi/perolehan (NPOP) sebesar <strong>${d.nilaiTransaksi || 'Rp ........................'}</strong>, atau (b) belum terdaftar / termasuk kategori BPHTB Nihil dan telah mengajukan permohonan Surat Keterangan Bukan Objek BPHTB kepada Kepala Daerah;</li>
        <li style="margin-bottom:4px;">Saya telah melakukan pembayaran BPHTB sebesar <strong>${d.nominalBphtbBayar || 'Rp ........................'}</strong> melalui kanal pembayaran resmi <strong>${d.kanalBphtb || 'Bank Persepsi / QRIS / Kanal Pajak Daerah'}</strong> pada tanggal <strong>${d.tglBayarBphtb || '........................'}</strong> (atau melampirkan tanda terima permohonan Surat Keterangan Bukan Objek BPHTB untuk kategori BPHTB Nihil);</li>
        <li style="margin-bottom:4px;">Nilai Perolehan Objek Pajak (NPOP), dasar perolehan, dan seluruh bukti pembayaran yang saya sampaikan adalah <strong>benar sesuai nilai transaksi/keadaan yang sesungguhnya</strong>;</li>
        <li style="margin-bottom:4px;">Saya <strong>bersedia membayar lunas setiap kekurangan bayar BPHTB beserta sanksi administratifnya</strong> apabila berdasarkan hasil penelitian/verifikasi Perangkat Daerah pengelola pajak daerah (${d.pemdaName}) diterbitkan Surat Tagihan Pajak Daerah (STPD) atau Surat Ketetapan Pajak Daerah Kurang Bayar (SKPDKB);</li>
        <li style="margin-bottom:4px;">Sesuai <strong>Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)</strong>, saya <strong>memberikan persetujuan secara sah kepada ${d.kantahName} untuk menyerahkan dan/atau mempertukarkan data serta dokumen pertanahan yang relevan kepada Perangkat Daerah pengelola pajak daerah (${d.pemdaName})</strong> dalam rangka penelitian dan verifikasi BPHTB;</li>
        <li style="margin-bottom:4px;">Saya memahami dan menyetujui sepenuhnya bahwa <strong>penerbitan Sertipikat / pencatatan pendaftaran atau peralihan hak oleh Kantor Pertanahan BUKAN merupakan bukti bahwa BPHTB telah dibayar lunas</strong>;</li>
        <li style="margin-bottom:4px;">Saya memahami bahwa selama proses verifikasi BPHTB oleh Pemerintah Daerah belum dinyatakan selesai/lunas, ${d.kantahName} melakukan <strong>pembekuan sementara terhadap permohonan layanan pertanahan selanjutnya</strong> atas bidang tanah dimaksud (dan dilakukan pemantauan bersama apabila belum selesai dalam 90 hari kalender sejak pencatatan);</li>
        <li style="margin-bottom:4px;">Saya bertanggung jawab penuh secara perdata, pidana, dan perpajakan daerah atas kebenaran pernyataan ini serta membebaskan ${d.kantahName} dari segala tuntutan atau sengketa penagihan pajak daerah.</li>
      </ol>
      <table style="width:100%;margin-top:16px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Wajib Pajak / Pemohon,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

// --- 9 DEDICATED STATUTORY TEMPLATES (ZERO GENERIC FALLBACKS) ---

function renderSppfbtPerorangan18(d: TemplateData): string {
  const s1 = d.s1 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  const s2 = d.s2 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran I.E.1 Permen ATR/BPN Nomor 18 Tahun 2021</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:10px;">SURAT PERNYATAAN PENGUASAAN FISIK BIDANG TANAH (PERORANGAN)</div>
      <p>Saya yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.6pt;">
        <tr><td style="width:30%;">Nama</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Agama</td><td>:</td><td>${d.agama || '............................................................'}</td></tr>
        <tr><td>Tempat, Tgl Lahir / Umur</td><td>:</td><td>${d.ttl || '........................'} / ${d.umur || '......'} Tahun</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${d.pekerjaan || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.5pt;margin-bottom:4px;">
        Dengan ini menyatakan dengan sesungguhnya serta dengan iktikad baik bahwa saya menguasai sebidang tanah yang terletak di:
      </p>
      <table style="width:98%;border-collapse:collapse;margin:0 0 8px 8px;font-size:9.4pt;">
        <tr><td style="width:30%;">Jalan / RT-RW</td><td style="width:3%;">:</td><td>${d.lokasiTanah || '............................................................'}</td></tr>
        <tr><td>Desa/Kelurahan &amp; Kecamatan</td><td>:</td><td>Kel./Desa ${d.kelurahan || '....................'}, Kec. ${d.kecamatan || '....................'}</td></tr>
        <tr><td>Kabupaten/Kota &amp; Provinsi</td><td>:</td><td>${d.kabKota}, Provinsi ${d.provinsi}</td></tr>
        <tr><td>NIB / No. PBT / Luas</td><td>:</td><td>NIB: ${d.nib || '................'}${d.noPbt ? ' · PBT No. ' + d.noPbt : ''} · Luas: ± <strong>${d.luas || '..........'} m&sup2;</strong></td></tr>
        <tr><td>Status Tanah / Penggunaan</td><td>:</td><td>${d.dasarPerolehan || 'Tanah Negara'} · Dipergunakan untuk: ${d.penggunaanSaatIni || d.rencanaKegiatan || '....................'}</td></tr>
        <tr><td>Batas-batas Tanah</td><td>:</td><td>Utara: ${d.batasU || '........'} | Timur: ${d.batasT || '........'} | Selatan: ${d.batasS || '........'} | Barat: ${d.batasB || '........'}</td></tr>
      </table>
      <p style="margin-bottom:3px;font-size:9.5pt;">Bahwa bidang tanah tersebut:</p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:8px;font-size:9.3pt;">
        <li style="margin-bottom:3px;">Benar saya kuasai secara fisik sejak tahun <strong>${d.tahunKuasai || '........'}</strong> yang diperoleh dari <strong>${d.perolehDari || '........................'}</strong> dan bukan milik pihak lain;</li>
        <li style="margin-bottom:3px;">Penguasaan tanah dilakukan dengan iktikad baik dan secara terbuka oleh saya sebagai yang berhak atas bidang tanah tersebut;</li>
        <li style="margin-bottom:3px;">Tidak terdapat keberatan dari pihak lain dan tidak dalam keadaan sengketa, konflik, ataupun perkara di pengadilan baik sengketa batas maupun penguasaan/pemilikan;</li>
        <li style="margin-bottom:3px;">Tidak dijadikan/menjadi jaminan sesuatu utang dan tidak berada dalam status sita;</li>
        <li style="margin-bottom:3px;">Bukan merupakan aset Pemerintah Pusat/Pemerintah Daerah maupun aset BUMN/BUMD;</li>
        <li style="margin-bottom:3px;">Berada di luar kawasan hutan dan/atau di luar areal penghentian perizinan pada hutan alam primer dan lahan gambut (PIPPIB), serta tidak tumpang tindih dengan hak atas tanah pihak lain;</li>
        <li style="margin-bottom:3px;">Bersedia untuk tidak mengurung/menutup pekarangan atau bidang tanah lain dari lalu lintas umum, akses publik, dan/atau jalan air;</li>
        <li style="margin-bottom:3px;">Bersedia melepaskan tanah untuk kepentingan umum baik sebagian atau seluruhnya sesuai ketentuan peraturan perundang-undangan;</li>
        <li style="margin-bottom:3px;">Bersedia mengelola, memelihara, dan mengawasi serta mempertahankan fungsi konservasi sempadan badan air atau fungsi konservasi lainnya.</li>
      </ol>
      <p style="text-align:justify;font-size:9.2pt;margin-bottom:6px;">
        Surat pernyataan ini saya buat dengan sebenar-benarnya dengan penuh tanggung jawab baik secara perdata maupun pidana; apabila di kemudian hari terdapat unsur-unsur yang tidak dibenarkan dalam pernyataan ini maka segala akibat yang timbul menjadi tanggung jawab saya sepenuhnya dan bersedia dituntut sesuai ketentuan peraturan perundang-undangan serta tidak melibatkan pihak lain, dan saya bersedia sertipikat yang saya terima dibatalkan oleh pejabat yang berwenang.
      </p>
      <table style="width:100%;font-size:9pt;margin-bottom:6px;">
        <tr>
          <td style="width:50%;">1. Saksi I: <strong>${s1.nama}</strong> (${s1.umur}, ${s1.pekerjaan})</td>
          <td style="width:50%;">2. Saksi II: <strong>${s2.nama}</strong> (${s2.umur}, ${s2.pekerjaan})</td>
        </tr>
      </table>
      <table style="width:100%;margin-top:6px;font-size:9.2pt;">
        <tr>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Saksi-saksi:<br/><br/>
            1. ___________________<br/>(${s1.nama})<br/><br/>
            2. ___________________<br/>(${s2.nama})
          </td>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Mengetahui,<br/>
            Kepala Desa / Lurah ${d.kelurahan || '............'}<br/><br/><br/><br/>
            ( .................................... )
          </td>
          <td style="width:34%;text-align:center;vertical-align:top;">
            ${d.shortCity}, ${d.tanggal || '........................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;margin:5px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '....................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderSppfbtAsetInstansi(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran SE Menteri ATR/BPN No. 1855/15.1/IV/2016 jo. Pasal 34 &amp; Pasal 115 Permen ATR/BPN No. 18 Tahun 2021</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">SURAT PERNYATAAN PENGUASAAN FISIK BIDANG TANAH ASET INSTANSI PEMERINTAH / BUMN / BUMD</div>
      <div style="text-align:center;font-size:9.3pt;margin-bottom:14px;">(Pernyataan Tanggung Jawab Penguasaan Aset &amp; Status <em>Clean and Clear</em> BMN / BMD / Aset BUMN-BUMD)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:36%;">Nama Pejabat Penanggung Jawab Aset</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIP / NRP / Nomor Identitas</td><td>:</td><td>${d.nipKarpeg || d.nik || '............................................................'}</td></tr>
        <tr><td>Jabatan</td><td>:</td><td>${d.jabatan || 'Pengguna Barang / Kuasa Pengguna Barang / Direksi'}</td></tr>
        <tr><td>Instansi Pemerintah / Pemda / BUMN / BUMD</td><td>:</td><td><strong>${d.namaBadanHukum || '............................................................'}</strong></td></tr>
        <tr><td>Alamat Kedudukan Instansi</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Bertindak untuk dan atas nama <strong>${d.namaBadanHukum || 'Instansi Pemerintah / Pemda / BUMN / BUMD'}</strong>, dengan ini menyatakan dengan sesungguhnya bahwa sebidang tanah seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> (NIB: ${d.nib || '................'}${d.noPbt ? ', PBT No. ' + d.noPbt : ''}) yang terletak di ${d.lokasiTanah || '..................'}, Kel./Desa <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi} (Batas: Utara: ${d.batasU || '......'}, Timur: ${d.batasT || '......'}, Selatan: ${d.batasS || '......'}, Barat: ${d.batasB || '......'}):
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Adalah benar-benar <strong>dikuasai secara fisik dan terbuka oleh ${d.namaBadanHukum || 'Instansi kami'}</strong> sejak tahun <strong>${d.tahunKuasai || '........'}</strong> untuk keperluan <strong>${d.rencanaKegiatan || d.penggunaanSaatIni || 'penyelenggaraan tugas dan fungsi instansi / pelayanan publik'}</strong> berdasarkan ${d.dasarPerolehan || 'dokumen perolehan/penguasaan aset yang sah'};</li>
        <li style="margin-bottom:6px;">Telah tercatat atau dalam proses pencatatan resmi sebagai <strong>Kekayaan Negara / Daerah dalam Daftar Inventaris Barang Milik Negara (BMN) / Barang Milik Daerah (BMD) / Daftar Aktiva Tetap BUMN-BUMD</strong> (Nomor Registrasi/Dokumen Aset: ${d.noDokPendukung || '........................'});</li>
        <li style="margin-bottom:6px;">Berstatus <strong><em>Clean and Clear</em></strong>: tidak sedang dalam keadaan sengketa batas maupun sengketa kepemilikan/penguasaan dengan pihak lain, tidak dalam perkara di pengadilan, tidak berada dalam sita atau jaminan utang, serta berada di luar kawasan hutan;</li>
        <li style="margin-bottom:6px;">Bersedia memelihara tanda batas, tidak menutup akses jalan umum/jalan air, serta mempertahankan fungsi konservasi sempadan badan air sesuai peraturan perundang-undangan;</li>
        <li style="margin-bottom:6px;">Apabila di kemudian hari pernyataan ini terbukti tidak benar, kami bertanggung jawab penuh secara hukum perdata, pidana, dan administratif sesuai ketentuan peraturan perundang-undangan tanpa melibatkan ${d.kantahName}, serta bersedia sertipikat yang diterbitkan dibatalkan oleh pejabat yang berwenang.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr>
          <td style="width:50%;"></td>
          <td style="width:50%;text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
            Penanggung Jawab Pengelola Aset,<br/>
            <strong>${d.jabatan || 'Kepala Instansi / Pengguna Barang'}</strong><br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:8px 0;">Meterai Rp10.000 &amp; Cap Dinas/Instansi</div><br/>
            <strong>(${d.nama || '........................................'})</strong><br/>
            NIP/NRP. ${d.nipKarpeg || '..................................'}
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderAktaHguPerorangan18(d: TemplateData): string {
  const s1 = d.s1 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  const s2 = d.s2 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 64 ayat (1) huruf g &amp; Lampiran I.E.1 Permen ATR/BPN Nomor 18 Tahun 2021</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:10px;">SURAT PERNYATAAN PENGUASAAN FISIK BIDANG TANAH<br/>(KHUSUS PERMOHONAN HAK GUNA USAHA PERORANGAN — 17 KLAUSUL WAJIB)</div>
      <p style="font-size:9.3pt;margin-bottom:4px;">Saya yang bertanda tangan di bawah ini: <strong>${d.nama || '....................................'}</strong> (NIK: ${d.nik || '........................'}, Agama: ${d.agama || '............'}, Umur: ${d.umur || '....'} Th, Pekerjaan: ${d.pekerjaan || '................'}, Alamat: ${d.alamat || '....................................'}), menyatakan dengan sesungguhnya bahwa bidang tanah yang dimohonkan Hak Guna Usaha Perorangan seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> (NIB: ${d.nib || '............'}) di ${d.lokasiTanah || '..............'}, Kel./Desa <strong>${d.kelurahan || '................'}</strong>, Kec. <strong>${d.kecamatan || '................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi} (Batas U: ${d.batasU || '...'} | T: ${d.batasT || '...'} | S: ${d.batasS || '...'} | B: ${d.batasB || '...'}):</p>
      <ol style="text-align:justify;padding-left:20px;margin-bottom:8px;font-size:8.8pt;">
        <li>Benar dikuasai secara fisik oleh saya sejak tahun <strong>${d.tahunKuasai || '........'}</strong> (diperoleh dari ${d.perolehDari || '................'}) dan berstatus Tanah Negara;</li>
        <li>Dikuasai dengan iktikad baik dan secara terbuka untuk usaha pertanian/perkebunan/peternakan/perikanan (${d.rencanaKegiatan || d.penggunaanSaatIni || '................'});</li>
        <li>Luas tanah yang dimohon bersama kepemilikan HGU perorangan lainnya tidak melampaui batas maksimum 25 (dua puluh lima) hektare;</li>
        <li>Tidak terdapat keberatan pihak lain dan tidak dalam keadaan sengketa, konflik, atau perkara di pengadilan;</li>
        <li>Tidak dijadikan jaminan utang dan tidak berada dalam sita pengadilan/pajak;</li>
        <li>Bukan merupakan aset Pemerintah Pusat, Pemerintah Daerah, BUMN, maupun BUMD;</li>
        <li>Berada di luar kawasan hutan negara dan tidak tumpang tindih dengan hak atas tanah atau perizinan berusaha sumber daya alam pihak lain;</li>
        <li>Berada di luar areal penghentian pemberian izin baru pada hutan alam primer dan lahan gambut (PIPPIB);</li>
        <li>Bukan merupakan lahan pertanian pangan produktif eksisting (apabila permohonan HGU dalam rangka percetakan sawah baru);</li>
        <li>Tanda batas telah dipasang dan bersedia menerima luas hasil pengukuran/pemeriksaan Panitia B;</li>
        <li>Bersedia tidak mengurung atau menutup pekarangan/bidang tanah lain dari lalu lintas umum, akses publik, dan/atau jalan air;</li>
        <li>Bersedia melepaskan tanah untuk kepentingan umum baik sebagian maupun seluruhnya sesuai peraturan perundang-undangan;</li>
        <li>Bersedia mengusahakan sendiri tanah HGU secara aktif, baik, dan benar sesuai kelayakan usaha serta RTRW;</li>
        <li>Bersedia mengelola, memelihara, mengawasi, dan mempertahankan fungsi Kawasan Bernilai Konservasi Tinggi (<em>High Conservation Value</em> / HCV);</li>
        <li>Bersedia memelihara dan mempertahankan fungsi konservasi sempadan badan air (sungai, danau, mata air, pantai) atau fungsi konservasi lainnya;</li>
        <li>Bersedia melakukan pencegahan dan pengendalian kebakaran lahan, termasuk menyediakan sumber air, tata kelola air, serta penerapan penanganan pemadaman kebakaran secara dini (<em>Crisis Center</em>); dan</li>
        <li><strong>Bersedia TIDAK mengusahakan, membuka, dan/atau mengolah lahan dengan cara membakar.</strong></li>
      </ol>
      <p style="text-align:justify;font-size:8.9pt;margin-bottom:6px;">
        Pernyataan ini saya buat dengan penuh tanggung jawab secara perdata maupun pidana; apabila tidak benar saya bersedia dituntut sesuai ketentuan peraturan perundang-undangan tanpa melibatkan pihak lain dan bersedia HGU yang diterbitkan dibatalkan oleh pejabat yang berwenang.
      </p>
      <table style="width:100%;margin-top:6px;font-size:9pt;">
        <tr>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Saksi-saksi:<br/><br/>
            1. ___________________<br/>(${s1.nama})<br/><br/>
            2. ___________________<br/>(${s2.nama})
          </td>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Mengetahui,<br/>
            Kepala Desa / Lurah ${d.kelurahan || '............'}<br/><br/><br/><br/>
            ( .................................... )
          </td>
          <td style="width:34%;text-align:center;vertical-align:top;">
            ${d.shortCity}, ${d.tanggal || '........................ 2026'}<br/>
            Yang Membuat Pernyataan,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;margin:5px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '....................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPernyataanKesanggupanTora(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">UU No. 10 Tahun 2026 Pasal 27 &amp; Pasal 36 ayat (4) jo. Perpres No. 62 Tahun 2023 &amp; Juklak Redistribusi Tanah 2026</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:12px;">SURAT PERNYATAAN PENGUASAAN FISIK DAN KESANGGUPAN<br/>SUBJEK PENERIMA TANAH OBJEK REFORMA AGRARIA (REDISTRIBUSI TANAH)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Calon Subjek Penerima</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Umur</td><td>:</td><td>${d.nik || '........................'} / ${d.umur || '......'} Tahun</td></tr>
        <tr><td>Pekerjaan (Klasifikasi Subjek)</td><td>:</td><td>${d.pekerjaan || 'Petani / Penggarap / Nelayan / Pekerja Rentan'}</td></tr>
        <tr><td>Alamat Domisili</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan pengusulan dan penetapan saya sebagai Subjek Penerima Redistribusi Tanah (TORA) atas bidang tanah seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> (NIB: ${d.nib || '................'}) terletak di ${d.lokasiTanah || '..................'}, Desa/Kelurahan <strong>${d.kelurahan || '....................'}</strong>, Kecamatan <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi} (penggunaan: ${d.penggunaanSaatIni || 'pertanian / tempat tinggal'}), dengan ini menyatakan dengan sesungguhnya bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Saya benar-benar menguasai dan menggarap/memanfaatkan sendiri bidang tanah tersebut secara fisik, aktif, terbuka, dan beriktikad baik sejak tahun <strong>${d.tahunKuasai || '........'}</strong>, tidak dalam sengketa/konflik dengan pihak lain, serta total kepemilikan tanah saya tidak melampaui batas maksimum penguasaan tanah;</li>
        <li style="margin-bottom:6px;">Sesuai <strong>Pasal 27 Undang-Undang Nomor 10 Tahun 2026</strong>, saya <strong>wajib mengusahakan, menggarap, dan memanfaatkan tanah secara aktif paling lambat 2 (dua) tahun sejak penetapan/pemberian hak</strong>, memelihara kesuburan tanah, serta mencegah kerusakan lingkungan;</li>
        <li style="margin-bottom:6px;">Saya memahami dan menyetujui bahwa apabila tanah tersebut ditelantarkan dan tidak diusahakan secara aktif setelah diberikan <strong>peringatan tertulis selama 1 (satu) tahun</strong>, maka <strong>Hak Atas Tanah hasil Redistribusi Tanah dicabut/dibatalkan dan kembali menjadi Tanah Negara / TORA</strong> untuk diredistribusikan kepada subjek lain yang memenuhi syarat;</li>
        <li style="margin-bottom:6px;">Sesuai <strong>Pasal 36 ayat (4) Undang-Undang Nomor 10 Tahun 2026 jo. Perpres Nomor 62 Tahun 2023</strong>, saya <strong>sanggup mematuhi larangan mengalihkan hak atas tanah dalam jangka waktu 10 (sepuluh) tahun</strong> kecuali karena pewarisan atau ketentuan peraturan perundang-undangan dengan izin tertulis Kepala Kantor Pertanahan, serta <strong>dilarang melakukan pengalihan hak yang mengakibatkan konsentrasi penguasaan/pemilikan tanah</strong> pada satu pihak;</li>
        <li style="margin-bottom:6px;">Apabila pernyataan ini tidak benar atau kewajiban tersebut saya langgar, saya bertanggung jawab penuh secara hukum dan bersedia menerima pembatalan Surat Keputusan Redistribusi Tanah maupun Sertipikat Hak Milik.</li>
      </ol>
      <table style="width:100%;margin-top:18px;">
        <tr>
          <td style="width:50%;text-align:center;font-size:9.5pt;">Mengetahui,<br/>Kepala Desa / Lurah ${d.kelurahan || '................'}<br/><br/><br/><br/>( ........................................ )</td>
          <td style="width:50%;text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Calon Penerima Redistribusi Tanah,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td>
        </tr>
      </table>
    </div>
  `;
}

function renderSptjmKeaslianElektronik(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Permen ATR/BPN Nomor 3 Tahun 2023 Pasal 8 ayat (2), Pasal 23 ayat (2), &amp; Pasal 25 ayat (4)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">SURAT PERNYATAAN TANGGUNG JAWAB MUTLAK (SPTJM)<br/>KEASLIAN DOKUMEN DAN KESESUAIAN UNGGAHAN ELEKTRONIK</div>
      <div style="text-align:center;font-size:9.3pt;margin-bottom:14px;">(Kelengkapan Pelayanan Pertanahan &amp; Alih Media Dokumen Elektronik)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:34%;">Nama Lengkap</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / Identitas</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Pekerjaan / Jabatan</td><td>:</td><td>${d.jabatan || d.pekerjaan || '............................................................'}</td></tr>
        ${d.namaBadanHukum ? `<tr><td>Badan Hukum / Instansi</td><td>:</td><td>${d.namaBadanHukum}</td></tr>` : ''}
        <tr><td>Alamat &amp; Kontak</td><td>:</td><td>${d.alamat || '....................................'} (${d.telepon || '-'}${d.email ? ' / ' + d.email : ''})</td></tr>
      </table>
      <p style="text-align:justify;">
        Sehubungan dengan pengajuan permohonan layanan <strong>${d.jenisPermohonan}</strong> pada ${d.kantahName} atas objek tanah <strong>${d.jenisHak ? d.jenisHak + ' ' : ''}${d.noHak || '(Alas Hak Terlampir)'}</strong> (NIB: ${d.nib || '-'}, luas ± ${d.luas || '..........'} m&sup2;) di Kel./Desa <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi}, dengan ini menyatakan secara mutlak bahwa:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:12px;">
        <li style="margin-bottom:6px;">Seluruh data identitas, warkah, surat bukti hak/alas hak, akta, bukti perpajakan, dan dokumen persyaratan yang diserahkan dalam permohonan ini adalah <strong>benar, sah, dan asli</strong> diterbitkan oleh pejabat/instansi yang berwenang;</li>
        <li style="margin-bottom:6px;">Seluruh dokumen elektronik yang diunggah ke dalam sistem pelayanan elektronik Kementerian ATR/BPN telah dipindai dari dokumen aslinya dalam format <strong>PDF berwarna (<em>full color</em>) dengan resolusi paling rendah 150 DPI</strong>, utuh, terbaca jelas, dan memiliki isi yang <strong>100% sesuai dengan dokumen fisik aslinya</strong>;</li>
        <li style="margin-bottom:6px;">Saya bersedia menunjukkan dan/atau menyerahkan dokumen fisik asli kepada petugas loket ${d.kantahName} untuk divalidasi/dicocokkan sesuai ketentuan peraturan perundang-undangan (termasuk legalisir fotokopi oleh pejabat berwenang sesuai Pasal 170 ayat (2) Permen ATR/BPN Nomor 18 Tahun 2021);</li>
        <li style="margin-bottom:6px;">Apabila di kemudian hari ditemukan ketidakbenaran, pemalsuan, atau ketidaksesuaian data/dokumen, saya <strong>bertanggung jawab mutlak secara perdata maupun pidana</strong>, membebaskan ${d.kantahName} dari tuntutan pihak mana pun, dan bersedia produk layanan/Sertipikat Elektronik dibatalkan sesuai ketentuan hukum yang berlaku.</li>
      </ol>
      <table style="width:100%;margin-top:20px;">
        <tr><td style="width:55%;"></td><td style="text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Yang Membuat Pernyataan,<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/><strong>(${d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderSppkdPerintis1803(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Kepmen ATR/BPN Nomor 1803/SK-HR.01/VIII/2026 Bab IV.A.5 &amp; Bab VIII.A.12 (Layanan PERINTIS)</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;">SURAT PERNYATAAN PERTANGGUNGJAWABAN KEABSAHAN DAN KEBENARAN DATA (SPPKD)<br/>DAN KESESUAIAN DOKUMEN ELEKTRONIK PPAT</div>
      <div style="text-align:center;font-size:9.3pt;margin-bottom:12px;">(Pelayanan Peralihan Hak Atas Tanah Terintegrasi Secara Elektronik / PERINTIS)</div>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:9.6pt;">
        <tr><td style="width:36%;">Nama Lengkap PPAT</td><td style="width:3%;">:</td><td><strong>${d.namaPpat || d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK &amp; Tempat/Tanggal Lahir</td><td>:</td><td>${d.nik || '........................'} / ${d.ttl || '........................'}</td></tr>
        <tr><td>Nomor SK Pengangkatan PPAT</td><td>:</td><td>${d.noSkPpat || '............................................................'}</td></tr>
        <tr><td>Domisili Elektronik (Email Mitra)</td><td>:</td><td>${d.email || '............................................................'}</td></tr>
        <tr><td>Daerah Kerja &amp; Alamat Kantor PPAT</td><td>:</td><td>${d.kabKota}, Provinsi ${d.provinsi} — ${d.alamat || '....................................'}</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.5pt;">
        Sehubungan dengan pengajuan permohonan layanan <strong>PERINTIS (${d.activeSchemeLabel || 'Peralihan Hak Terintegrasi Elektronik'})</strong> melalui Aplikasi Mitra ATR/BPN berdasarkan Akta PPAT Nomor <strong>${d.noDokPendukung || '................'}</strong> tanggal <strong>${d.tglDokPendukung || '................'}</strong> atas bidang tanah / satuan rumah susun <strong>${d.jenisHak || 'HM/HGB/HP/HMSRS'} Nomor ${d.noHak || '..........'}</strong> (NIB: ${d.nib || '-'}${d.unitLantaiHmsrs ? ', Unit/Lantai HMSRS: ' + d.unitLantaiHmsrs : ''}, luas ± ${d.luas || '..........'} m&sup2;) di Kel./Desa <strong>${d.kelurahan || '....................'}</strong>, Kec. <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, dengan ini menyatakan:
      </p>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:10px;font-size:9.4pt;">
        <li style="margin-bottom:5px;">Seluruh data identitas para pihak, objek hak, pajak (SSP PPh Final &amp; SSPD BPHTB), serta minuta akta yang diinput pada Aplikasi Mitra telah diverifikasi kebenaran formil dan materiilnya sesuai peraturan perundang-undangan;</li>
        <li style="margin-bottom:5px;">Seluruh dokumen elektronik yang diunggah merupakan hasil pemindaian dokumen asli dalam format <strong>PDF berwarna dengan resolusi minimal 150 DPI</strong> serta sesuai 100% dengan fisik aslinya;</li>
        <li style="margin-bottom:5px;">Titik koordinat lokasi bidang (<em>pinpoint</em>) telah divalidasi berada dalam <strong>radius maksimal 10 (sepuluh) meter</strong> dari bidang tanah yang sebenarnya (serta dilengkapi nomor unit dan lantai untuk objek HMSRS);</li>
        <li style="margin-bottom:5px;">Saya <strong>wajib menyerahkan berkas fisik asli (termasuk Sertipikat asli analog apabila belum Sertipikat-el) ke loket ${d.kantahName} paling lambat 1 (satu) Hari Kerja setelah SPS terbayar</strong> untuk diterbitkan <strong>Surat Tanda Terima Dokumen Fisik (STTDF)</strong>;</li>
        <li style="margin-bottom:5px;">Saya memahami konsekuensi sistem sesuai Kepmen 1803/SK-HR.01/VIII/2026 bahwa apabila terdapat <strong>3 (tiga) berkas layanan PERINTIS yang terlambat diserahkan dokumen fisiknya</strong>, maka akses pengajuan berkas baru pada akun Mitra PPAT saya dibatasi sementara secara otomatis sampai kewajiban fisik diselesaikan, serta saya bertanggung jawab penuh secara perdata, pidana, dan kode etik PPAT.</li>
      </ol>
      <table style="width:100%;margin-top:18px;">
        <tr><td style="width:52%;"></td><td style="text-align:center;">${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>Pejabat Pembuat Akta Tanah (PPAT),<br/><div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000 &amp; Cap PPAT</div><br/><strong>(${d.namaPpat || d.nama || '........................................'})</strong></td></tr>
      </table>
    </div>
  `;
}

function renderSuratKuasaPertanahan(d: TemplateData): string {
  const isPengadaan = d.serviceId === 's65';
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">PMNA/Ka.BPN No. 3 Tahun 1997 jo. SE Ka.BPN No. 500-1731 (2011)${isPengadaan ? ' &amp; Pasal 132 ayat (2) huruf a Permen ATR/BPN No. 19 Tahun 2021' : ''}</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14px;">SURAT KUASA PENGURUSAN PELAYANAN PERTANAHAN</div>
      <p style="margin-bottom:4px;">Yang bertanda tangan di bawah ini:</p>
      <p style="margin:4px 0 3px 0;"><strong>I. PEMBERI KUASA (Pemohon / Pemegang Hak):</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;">
        <tr><td style="width:32%;">Nama Lengkap</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / No. Identitas</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Umur / Pekerjaan</td><td>:</td><td>${d.umur || '......'} Tahun / ${d.pekerjaan || '............................................'}</td></tr>
        ${d.namaBadanHukum ? `<tr><td>Jabatan &amp; Badan Hukum</td><td>:</td><td>${d.jabatan || 'Pengurus Berwenang'} — <strong>${d.namaBadanHukum}</strong></td></tr>` : ''}
        <tr><td>Alamat &amp; No. Telepon</td><td>:</td><td>${d.alamat || '............................................'} (${d.telepon || '-'})</td></tr>
      </table>
      <p style="margin:4px 0 3px 0;">Dengan ini memberikan kuasa kepada:</p>
      <p style="margin:4px 0 3px 0;"><strong>II. PENERIMA KUASA:</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <tr><td style="width:32%;">Nama Lengkap</td><td style="width:3%;">:</td><td><strong>${d.pihak1Nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK / No. Identitas</td><td>:</td><td>${d.pihak1Nik || '............................................................'}</td></tr>
        <tr><td>Pekerjaan / Hubungan</td><td>:</td><td>${d.pihak1Pekerjaan || '............................................................'}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.pihak1Alamat || '............................................................'}</td></tr>
      </table>
      <div style="text-align:center;font-weight:bold;margin:8px 0;">---------------------------------------- KHUSUS ----------------------------------------</div>
      <p style="text-align:justify;">
        Untuk dan atas nama Pemberi Kuasa menghadap pejabat/petugas loket <strong>${d.kantahName}</strong> guna mengurus, mendaftarkan, menyerahkan dan melengkapi dokumen persyaratan, membayar biaya PNBP sesuai Surat Perintah Setor (SPS) resmi, menandatangani tanda terima administrasi loket, serta menerima produk layanan berupa Sertipikat / Surat Keputusan / Dokumen Hasil Pelayanan untuk permohonan:
      </p>
      <table style="width:96%;border-collapse:collapse;margin:6px 0 10px 12px;">
        <tr><td style="width:32%;">Jenis Layanan</td><td style="width:3%;">:</td><td><strong>${d.jenisPermohonan}</strong></td></tr>
        <tr><td>Jenis &amp; Nomor Hak / NIB</td><td>:</td><td>${d.jenisHak ? d.jenisHak + ' ' : ''}${d.noHak || '(Alas Hak Terlampir)'} (NIB: ${d.nib || '-'})</td></tr>
        <tr><td>Luas &amp; Letak Bidang Tanah</td><td>:</td><td>± ${d.luas || '..........'} m&sup2; — ${d.lokasiTanah || '..............'}, Kel./Desa ${d.kelurahan || '..............'}, Kec. ${d.kecamatan || '..............'}, ${d.kabKota}, Provinsi ${d.provinsi}</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.5pt;">
        Surat Kuasa ini diberikan <strong>tanpa hak substitusi</strong> (tidak dapat dilimpahkan kepada pihak lain) dan segala akibat hukum dari tindakan pengurusan administrasi dalam batas kewenangan kuasa ini menjadi tanggung jawab Pemberi Kuasa sepenuhnya.
      </p>
      ${
        isPengadaan
          ? `<div style="border:1px solid #000;padding:6px;font-size:8.5pt;margin:8px 0;"><strong>Ketentuan Khusus Pengadaan Tanah (Pasal 132 ayat (2) huruf a Permen ATR/BPN No. 19 Tahun 2021):</strong> Penerimaan Ganti Kerugian dan Pelepasan Hak hanya dapat dikuasakan kepada seorang dalam hubungan darah ke atas, ke bawah, atau ke samping sampai derajat kedua, suami/istri, atau Advokat/Pengacara yang sah (bagi Badan Hukum sesuai Anggaran Dasar).</div>`
          : ''
      }
      <table style="width:100%;margin-top:20px;text-align:center;">
        <tr>
          <td style="width:50%;vertical-align:bottom;">
            Penerima Kuasa,<br/><br/><br/><br/><br/>
            <strong>(${d.pihak1Nama || '........................................'})</strong>
          </td>
          <td style="width:50%;vertical-align:bottom;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
            Pemberi Kuasa,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:5px 12px;font-size:8.5pt;margin:6px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderPermohonanHplUlayat14(d: TemplateData): string {
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Lampiran III.A &amp; Lampiran III.B Permen ATR/BPN Nomor 14 Tahun 2024</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:12px;">PERMOHONAN HAK PENGELOLAAN ATAS TANAH ULAYAT<br/>KESATUAN MASYARAKAT HUKUM ADAT &amp; KERANGKA DP3T ULAYAT</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:9.6pt;">
        <tr>
          <td style="width:52%;vertical-align:top;">
            Nomor : ${d.noSurat || '................................'}<br/>
            Lampiran : 1 (satu) berkas<br/>
            Perihal : <strong>Permohonan Hak Pengelolaan Atas Tanah Ulayat</strong>
          </td>
          <td style="width:48%;vertical-align:top;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/><br/>
            Kepada Yth.<br/>
            <strong>Menteri Agraria dan Tata Ruang / Kepala BPN</strong><br/>
            melalui <strong>Kepala ${d.kantahName}</strong><br/>
            di ${d.shortCity}
          </td>
        </tr>
      </table>
      <p style="font-size:9.5pt;">Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.5pt;">
        <tr><td style="width:36%;">Nama Pimpinan / Ketua Adat</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>NIK &amp; Tempat/Tanggal Lahir</td><td>:</td><td>${d.nik || '........................'} / ${d.ttl || '........................'}</td></tr>
        <tr><td>Jabatan dalam Kelembagaan Adat</td><td>:</td><td>${d.jabatan || 'Ketua / Kepala Persekutuan Masyarakat Hukum Adat'}</td></tr>
        <tr><td>Kesatuan Masyarakat Hukum Adat</td><td>:</td><td><strong>${d.namaBadanHukum || 'Kesatuan Masyarakat Hukum Adat ................................'}</strong></td></tr>
        <tr><td>Dasar Pengakuan &amp; Penetapan MHA</td><td>:</td><td>${d.dasarPerolehan || 'Peraturan Daerah / Keputusan Kepala Daerah Nomor ........................'}</td></tr>
        <tr><td>Alamat Sekretariat / Wilayah Adat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <p style="text-align:justify;font-size:9.5pt;">
        Berdasarkan Pasal 18 Permen ATR/BPN Nomor 14 Tahun 2024, dengan ini mengajukan permohonan <strong>Pemberian Hak Pengelolaan (HPL) Atas Tanah Ulayat</strong> atas bidang Tanah Ulayat yang telah tercatat dalam <strong>Daftar Tanah Ulayat</strong> (Nomor/NIB/PBT: ${d.noPbt || d.nib || d.noHak || '................'}${d.tglPbt ? ' tanggal ' + d.tglPbt : ''}), seluas ± <strong>${d.luas || '..........'} m&sup2;</strong> (<em>${d.luasTerbilang || '................ meter persegi'}</em>), terletak di Desa/Kelurahan <strong>${d.kelurahan || '....................'}</strong>, Kecamatan <strong>${d.kecamatan || '....................'}</strong>, ${d.kabKota}, Provinsi ${d.provinsi}.
      </p>
      <p style="font-weight:bold;font-size:9.4pt;margin:8px 0 4px 0;">LAMPIRAN KERANGKA DOKUMEN PERENCANAAN PERUNTUKAN, PENGGUNAAN, DAN PEMANFAATAN TANAH (DP3T) TANAH ULAYAT (Lampiran III.B Permen 14/2024):</p>
      <table class="doc-border-table" style="width:100%;border-collapse:collapse;font-size:8.6pt;margin-bottom:10px;">
        <thead>
          <tr style="background:#f2f2f2;">
            <th style="padding:4px;width:24%;">Zona / Blok Wilayah Ulayat</th>
            <th style="padding:4px;width:24%;">Penggunaan Eksisting</th>
            <th style="padding:4px;width:28%;">Rencana Peruntukan &amp; Pemanfaatan</th>
            <th style="padding:4px;width:24%;">Skema Pengelolaan / Kerjasama</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:4px;">Zona Inti Adat &amp; Permukiman</td>
            <td style="padding:4px;">${d.penggunaanSaatIni || 'Permukiman adat, rumah adat, situs sakral & fasilitas sosial'}</td>
            <td style="padding:4px;">Pelestarian ruang hidup komunal MHA (tidak dikerjasamakan komersial)</td>
            <td style="padding:4px;">Dikelola langsung Kesatuan MHA</td>
          </tr>
          <tr>
            <td style="padding:4px;">Zona Usaha / Pemanfaatan Produktif</td>
            <td style="padding:4px;">Pertanian / perkebunan / agroforestri ulayat</td>
            <td style="padding:4px;">${d.rencanaKegiatan || 'Pengembangan ekonomi masyarakat adat sesuai RTRW'}</td>
            <td style="padding:4px;">Swakelola MHA / Perjanjian Pemanfaatan Tanah</td>
          </tr>
          <tr>
            <td style="padding:4px;">Zona Lindung &amp; Sempadan Air</td>
            <td style="padding:4px;">Hutan adat / mata air / sempadan sungai-pantai</td>
            <td style="padding:4px;">Konservasi ekosistem &amp; perlindungan sempadan badan air</td>
            <td style="padding:4px;">Perlindungan adat &amp; konservasi</td>
          </tr>
        </tbody>
      </table>
      <table style="width:100%;margin-top:12px;font-size:9.3pt;">
        <tr>
          <td style="width:52%;font-size:8.3pt;vertical-align:bottom;">
            <strong>Tembusan Yth.:</strong><br/>
            1. Gubernur Provinsi ${d.provinsi};<br/>
            2. Kepala ${d.kanwilName};<br/>
            3. Bupati/Wali Kota (${d.kabKota}).
          </td>
          <td style="text-align:center;">
            ${d.shortCity}, ${d.tanggal || '............................ 2026'}<br/>
            Atas Nama Kesatuan Masyarakat Hukum Adat<br/>
            <strong>${d.namaBadanHukum || '........................................'}</strong>,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;margin:5px 0;">Meterai Rp10.000 &amp; Cap Lembaga Adat</div><br/>
            <strong>(${d.nama || '........................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderSppfbtKesatuanMha14(d: TemplateData): string {
  const s1 = d.s1 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  const s2 = d.s2 || { nama: '..................................', umur: '.......... Tahun', pekerjaan: '..........................' };
  return `
    <div>
      <div style="text-align:right;font-size:8.5pt;font-style:italic;margin-bottom:4px;">Pasal 18 ayat (3) huruf f &amp; Lampiran III.C Permen ATR/BPN Nomor 14 Tahun 2024</div>
      <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:10px;">
        SURAT PERNYATAAN PENGUASAAN FISIK BIDANG TANAH ULAYAT<br/>KESATUAN MASYARAKAT HUKUM ADAT (PERMOHONAN HAK PENGELOLAAN)
      </div>
      <p style="font-size:9.5pt;">Yang bertanda tangan di bawah ini:</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:9.5pt;">
        <tr><td style="width:34%;">Nama Pimpinan / Ketua MHA</td><td style="width:3%;">:</td><td><strong>${d.nama || '............................................................'}</strong></td></tr>
        <tr><td>Tempat, Tgl Lahir / Umur</td><td>:</td><td>${d.ttl || '........................'} / ${d.umur || '......'} Tahun</td></tr>
        <tr><td>NIK</td><td>:</td><td>${d.nik || '............................................................'}</td></tr>
        <tr><td>Jabatan Adat &amp; Kesatuan MHA</td><td>:</td><td>${d.jabatan || 'Ketua Adat'} — <strong>${d.namaBadanHukum || 'Kesatuan MHA ................................'}</strong></td></tr>
        <tr><td>Alamat</td><td>:</td><td>${d.alamat || '............................................................'}</td></tr>
      </table>
      <ol style="text-align:justify;padding-left:22px;margin-bottom:8px;font-size:9.3pt;">
        <li style="margin-bottom:3px;">
          Bahwa Kesatuan Masyarakat Hukum Adat <strong>${d.namaBadanHukum || '........................'}</strong> menguasai secara komunal bidang Tanah Ulayat yang telah tercatat dalam <strong>Daftar Tanah Ulayat</strong>:
          <table style="width:98%;border-collapse:collapse;margin:3px 0 3px 4px;font-size:9.1pt;">
            <tr><td style="width:32%;">Wilayah / Desa-Kelurahan / Kec.</td><td style="width:3%;">:</td><td>${d.lokasiTanah || '..............'}, Kel./Desa ${d.kelurahan || '..............'}, Kec. ${d.kecamatan || '..............'}, ${d.kabKota}, ${d.provinsi}</td></tr>
            <tr><td>NIB / No. PBT / Luas Ulayat</td><td>:</td><td>NIB: ${d.nib || '............'}${d.noPbt ? ' · PBT No. ' + d.noPbt : ''} · Luas ± <strong>${d.luas || '..........'} m&sup2;</strong></td></tr>
            <tr><td>Dasar Pengakuan MHA</td><td>:</td><td>${d.dasarPerolehan || 'Perda / Keputusan Kepala Daerah tentang Pengakuan MHA'} (dikuasai turun-temurun sejak ${d.tahunKuasai || '........'})</td></tr>
            <tr><td>Batas-batas Wilayah Ulayat</td><td>:</td><td>Utara: ${d.batasU || '......'} | Timur: ${d.batasT || '......'} | Selatan: ${d.batasS || '......'} | Barat: ${d.batasB || '......'}</td></tr>
          </table>
        </li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah tersebut adalah benar Tanah Ulayat Kesatuan Masyarakat Hukum Adat <strong>${d.namaBadanHukum || '........................'}</strong> dan bukan milik perseorangan atau pihak lain;</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah ulayat tersebut dikuasai secara fisik secara terus-menerus oleh Kesatuan MHA sesuai hukum adat yang masih hidup;</li>
        <li style="margin-bottom:3px;">Penguasaan tanah dilakukan dengan iktikad baik dan secara terbuka oleh Kesatuan MHA sebagai pemegang hak ulayat;</li>
        <li style="margin-bottom:3px;">Bahwa seluruh data sejarah penguasaan dan penetapan MHA dibuat sesuai keadaan sebenarnya dan apabila terjadi permasalahan di kemudian hari menjadi tanggung jawab sepenuhnya pemohon tanpa melibatkan Kementerian ATR/BPN;</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah ulayat tersebut tidak terdapat keberatan pihak lain serta tidak dalam keadaan konflik, sengketa, maupun perkara di pengadilan;</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah ulayat tersebut tidak sedang dijadikan jaminan sesuatu utang pada bank atau pihak mana pun;</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah ulayat tersebut bukan aset Pemerintah Pusat/Pemerintah Daerah atau aset BUMN/BUMD;</li>
        <li style="margin-bottom:3px;">Bahwa bidang tanah ulayat tersebut berada di luar kawasan hutan negara dan/atau di luar areal penghentian perizinan pada hutan alam primer dan lahan gambut;</li>
        <li style="margin-bottom:3px;">Bersedia untuk tidak mengurung/menutup pekarangan atau bidang tanah lain dari lalu lintas umum, akses publik, dan/atau jalan air;</li>
        <li style="margin-bottom:3px;"><strong>Bersedia melepaskan/menyediakan penggunaan tanah untuk kepentingan umum</strong> sesuai ketentuan peraturan perundang-undangan; dan</li>
        <li style="margin-bottom:3px;"><strong>Bersedia mengelola, memelihara, dan mengawasi serta mempertahankan fungsi konservasi sempadan badan air atau fungsi konservasi lainnya.</strong></li>
      </ol>
      <p style="text-align:justify;font-size:9.1pt;margin-bottom:6px;">
        Surat pernyataan ini kami buat dengan sebenar-benarnya dengan penuh tanggung jawab secara perdata maupun pidana, dan apabila terdapat unsur yang tidak benar kami bersedia dituntut sesuai ketentuan peraturan perundang-undangan serta bersedia Sertipikat Hak Pengelolaan yang diterbitkan dibatalkan oleh pejabat yang berwenang.
      </p>
      <table style="width:100%;margin-top:6px;font-size:9.1pt;">
        <tr>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Saksi-saksi Adat:<br/><br/>
            1. ___________________<br/>(${s1.nama})<br/><br/>
            2. ___________________<br/>(${s2.nama})
          </td>
          <td style="width:33%;text-align:center;vertical-align:top;">
            Mengetahui,<br/>
            Kepala Desa / Lurah ${d.kelurahan || '............'}<br/><br/><br/><br/>
            ( .................................... )
          </td>
          <td style="width:34%;text-align:center;vertical-align:top;">
            ${d.shortCity}, ${d.tanggal || '........................ 2026'}<br/>
            Pimpinan Kesatuan MHA,<br/>
            <div style="border:1px dashed #666;display:inline-block;padding:4px 10px;font-size:8pt;margin:5px 0;">Meterai Rp10.000</div><br/>
            <strong>(${d.nama || '....................................'})</strong>
          </td>
        </tr>
      </table>
    </div>
  `;
}

const PATCH_RENDER_MAP: Record<string, (d: TemplateData, opts?: RenderDocOptions) => string> = {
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
  permohonan_hpl_ulayat_14: renderPermohonanHplUlayat14,
  sppfbt_kesatuan_mha_14: renderSppfbtKesatuanMha14,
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
  sppfbt: renderSppfbtPerorangan18,
  sppfbt_aset_instansi: renderSppfbtAsetInstansi,
  akta_hgu: renderAktaHguPerorangan18,
  perintis: renderPernyataanKesanggupanTora,
  keaslian: renderSptjmKeaslianElektronik,
  sppkd_perintis_1803: renderSppkdPerintis1803,
  kuasa: renderSuratKuasaPertanahan,
};

// --- PRIMARY DOCUMENT RENDERERS ---

export function hasDedicatedCompanionRenderer(key: string): boolean {
  return Boolean(
    PATCH_RENDER_MAP[key] ||
      key === 'tandabatas16' ||
      key === 'sppfbt16' ||
      key === 'tidaksengketa_besar'
  );
}

export function renderSuratPermohonanHTML(state: AppState): string {
  const f = state.form;
  const loc = resolveLocationLabels(f);
  const cfg = resolveServiceConfig(state.activeServiceId, state.dynState, f, state.schemeSelection);
  const srv = cfg.service;
  const companions = resolveCompanionDocs(state.activeServiceId, state.dynState, state.schemeSelection);
  const tgl = formatIndoDate(f.tanggal);
  const terbilang = luasToTerbilangM2(f.luas);

  let lampiranList = cfg.requirements.map((r) => `<li>${esc(r)}</li>`).join('');
  companions.forEach((k) => {
    const meta = COMPANION_CATALOG[k];
    if (meta) {
      lampiranList += `<li><strong>${esc(meta.title)}</strong> (${esc(meta.reg)})</li>`;
    }
  });

  const tujuanBlock =
    cfg.tujuanSuratHtml ||
    `Kepada Yth.<br/><strong>Kepala ${esc(loc.kantahName)}</strong><br/>di –<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<strong>${esc(loc.shortCity)}</strong>`;
  const schemeLabel = cfg.scheme ? `<br/><span style="font-size:9.5pt;">Skema: <em>${esc(cfg.scheme.label)}</em></span>` : '';

  const tujuanPlain = String(cfg.tujuanSurat || '').toLowerCase();
  const isToMenteriOrDirjen = tujuanPlain.includes('menteri') || tujuanPlain.includes('direktur jenderal') || tujuanPlain.includes('dirjen');
  const isToKanwil = !isToMenteriOrDirjen && (tujuanPlain.includes('kanwil') || tujuanPlain.includes('kantor wilayah'));
  const tembusanHtml = isToMenteriOrDirjen
    ? `<div style="font-size:8.5pt;margin-top:6pt;"><strong>Tembusan Yth.:</strong><br/>1. Kepala ${esc(loc.kanwilName)};<br/>2. Kepala ${esc(loc.kantahName)} (sebagai laporan).</div>`
    : isToKanwil
    ? `<div style="font-size:8.5pt;margin-top:6pt;"><strong>Tembusan Yth.:</strong><br/>1. Kepala ${esc(loc.kantahName)} (sebagai laporan).</div>`
    : '';

  const batasParts = [
    f.batasU ? `Utara: ${esc(f.batasU)}` : '',
    f.batasT ? `Timur: ${esc(f.batasT)}` : '',
    f.batasS ? `Selatan: ${esc(f.batasS)}` : '',
    f.batasB ? `Barat: ${esc(f.batasB)}` : '',
  ].filter(Boolean);

  return localizeInstitutionalText(`
    <div class="paper-sheet size-${state.paperSize}">
      <div style="text-align:right; margin-bottom:8pt;">${esc(loc.shortCity)}, ${esc(tgl)}</div>
      <table style="margin-bottom:8pt;">
        <tr>
          <td style="width:54%; vertical-align:top;">
            Perihal : <strong>Permohonan ${esc(srv.name)}</strong>${schemeLabel}<br/>
            Lampiran : 1 (Satu) Berkas
          </td>
          <td style="width:46%; vertical-align:top;">${tujuanBlock}</td>
        </tr>
      </table>
      <p style="text-align:justify; margin-bottom:4pt;">Dengan hormat,</p>
      <p style="font-weight:bold; margin:4pt 0 3pt 0; font-size:9.8pt;">A. MENGENAI DIRI PEMOHON</p>
      <table style="margin-left:10pt; width:97%;">
        <tr><td style="width:148pt;">Nama Lengkap</td><td style="width:10pt;">:</td><td><strong>${valOrDots(f.nama)}</strong></td></tr>
        <tr><td>NIK / Nomor Identitas</td><td>:</td><td>${valOrDots(f.nik)} (${esc(f.kewarganegaraan || 'WNI')})</td></tr>
        <tr><td>Tempat/Tgl Lahir · Umur · Agama</td><td>:</td><td>${f.ttl ? esc(f.ttl) + ' · ' : ''}${valOrDots(f.umur, '...... Tahun')} · ${valOrDots(f.agama, '............')}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${valOrDots(f.pekerjaan)}</td></tr>
        ${f.namaBH ? `<tr><td>Badan Hukum / Instansi / MHA</td><td>:</td><td><strong>${esc(f.namaBH)}</strong>${f.jabatan ? ' (' + esc(f.jabatan) + ')' : ''}</td></tr>` : ''}
        ${f.aktaBh || f.noAhu ? `<tr><td>Akta Pendirian / SK Pengesahan</td><td>:</td><td>${esc([f.aktaBh, f.noAhu].filter(Boolean).join(' · '))}</td></tr>` : ''}
        ${f.npwp ? `<tr><td>NPWP</td><td>:</td><td>${esc(f.npwp)}</td></tr>` : ''}
        ${f.nipKarpeg ? `<tr><td>NIP / NRP / Karpeg</td><td>:</td><td>${esc(f.nipKarpeg)}</td></tr>` : ''}
        <tr><td>Alamat Domisili / Kedudukan</td><td>:</td><td>${valOrDots(f.alamat)}</td></tr>
        <tr><td>No. Telepon (WA) / E-mail</td><td>:</td><td>${valOrDots(f.hp)}${f.email ? ' / ' + esc(f.email) : ''}</td></tr>
      </table>
      <p style="font-weight:bold; margin:7pt 0 3pt 0; font-size:9.8pt;">B. MENGENAI TANAH YANG DIMOHON (${esc(srv.dasar)})</p>
      <table style="margin-left:10pt; width:97%;">
        <tr><td style="width:148pt;">Letak Jalan / Lingkungan</td><td style="width:10pt;">:</td><td>${valOrDots(f.letak)}</td></tr>
        <tr><td>Desa/Kelurahan &amp; Kecamatan</td><td>:</td><td>Kelurahan/Desa ${valOrDots(f.kel)} · Kecamatan ${valOrDots(f.kec)} · ${esc(loc.kabKotaLabel)}${loc.provinsi ? `, Provinsi ${esc(loc.provinsi)}` : ''}</td></tr>
        ${getPermohonanCoordRowHTML(state)}
        <tr><td>Jenis &amp; Nomor Hak / Alas Hak</td><td>:</td><td>${f.jenisHak ? esc(f.jenisHak) + ' ' : ''}${valOrDots(f.noHak)} (NIB: ${valOrDots(f.nib, '-')}${f.noPbt ? `, PBT/SU No. ${esc(f.noPbt)}${f.tglPbt ? ' tgl. ' + esc(formatIndoDate(f.tglPbt)) : ''}` : ''})</td></tr>
        ${f.unitLantaiHmsrs ? `<tr><td>Unit &amp; Lantai Satuan Rusun</td><td>:</td><td>${esc(f.unitLantaiHmsrs)}</td></tr>` : ''}
        <tr><td>Luas Tanah</td><td>:</td><td>± <strong>${valOrDots(f.luas)}</strong>${terbilang ? ` (<em>${esc(terbilang)}</em>)` : ''}</td></tr>
        ${batasParts.length > 0 ? `<tr><td>Batas-batas Bidang Tanah</td><td>:</td><td>${batasParts.join(' | ')}</td></tr>` : ''}
        <tr><td>Penggunaan / Rencana Penggunaan</td><td>:</td><td>${valOrDots(f.penggunaan, '..................')}${f.rencanaPenggunaan && f.rencanaPenggunaan !== f.penggunaan ? ` → Rencana: <strong>${esc(f.rencanaPenggunaan)}</strong>` : ''}</td></tr>
        <tr><td>Dasar Perolehan / Penguasaan</td><td>:</td><td>${valOrDots(f.dasarPerolehan)}${f.tahunKuasai ? ` (dikuasai sejak ${esc(f.tahunKuasai)})` : ''}</td></tr>
      </table>
      <p style="font-weight:bold; margin:7pt 0 3pt 0; font-size:9.8pt;">C. SURAT-SURAT PERSYARATAN YANG DILAMPIRKAN</p>
      <ol class="doc-ol">${lampiranList}</ol>
      <p style="text-align:justify; font-size:9.5pt;">
        Seluruh dokumen fotokopi yang dilampirkan telah dilegalisir oleh pejabat berwenang atau siap dicocokkan dengan dokumen aslinya di loket pelayanan (Pasal 170 ayat (2) Permen ATR/BPN Nomor 18 Tahun 2021 jo. Permen ATR/BPN Nomor 3 Tahun 2023). Demikian permohonan ini saya ajukan dengan sebenarnya dan penuh tanggung jawab hukum.
      </p>
      <table style="margin-top:14pt;">
        <tr>
          <td style="width:55%; vertical-align:bottom;">${tembusanHtml}</td>
          <td style="width:45%; text-align:center;">
            Hormat saya,<br/>
            Pemohon,<br/>
            <div class="meterai-box">Meterai Rp10.000</div><br/>
            <strong>( ${valOrDots(f.nama, '................................')} )</strong>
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
        <tr><td>Kewenangan / Tujuan</td><td>: ${esc(cfg.tujuanSurat)}</td></tr>
        <tr><td>Nama Pemohon</td><td>: ${valOrDots(f.nama)}${f.namaBH ? ` (${esc(f.namaBH)})` : ''}</td></tr>
        <tr><td>Letak Bidang</td><td>: Kel./Desa ${valOrDots(f.kel)}, Kec. ${valOrDots(f.kec)}, ${esc(loc.kabKotaLabel)}${loc.provinsi ? `, ${esc(loc.provinsi)}` : ''}</td></tr>
        <tr><td>Standar Waktu (SLA)</td><td>: ${esc(cfg.sla)} · Dasar: ${esc(cfg.service.dasar)}</td></tr>
      </table>
      <table class="doc-border-table">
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
      <div style="font-size:8.3pt;border:1px dashed #666;padding:5pt 7pt;margin-top:8pt;line-height:1.35;">
        <strong>Ketentuan Verifikasi Loket &amp; Alih Media Elektronik:</strong> (1) Salinan/fotokopi dokumen wajib dilegalisir pejabat berwenang atau ditunjukkan dokumen aslinya kepada petugas loket untuk dicocokkan (Pasal 170 ayat (2) Permen ATR/BPN No. 18/2021); (2) Untuk layanan elektronik/terintegrasi, unggahan hasil pindai wajib berformat <strong>PDF berwarna resolusi ≥ 150 DPI</strong> sesuai dokumen asli (Permen ATR/BPN No. 3/2023).
      </div>
      <table style="margin-top:16pt;">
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

  if (PATCH_RENDER_MAP[key]) {
    const d = buildTemplateData(state);
    return `<div class="paper-sheet size-${state.paperSize}">${PATCH_RENDER_MAP[key](d, opts)}</div>`;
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
    return `
      <div class="paper-sheet size-${state.paperSize}">
        <div style="text-align:right; font-size:8.5pt; font-style:italic; margin-bottom:4pt;">
          Lampiran III Permen ATR/BPN No. 16 Tahun 2021 (Pasal 76A ayat 4–7)
        </div>
        <div class="doc-title">SURAT PERNYATAAN PENGUASAAN FISIK BIDANG TANAH<br/>(SPORADIK: MEMUAT KLAUSUL TIDAK SENGKETA)</div>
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
          <li>tidak berada dalam Kawasan hutan; dan</li>
          <li>tidak tumpang tindih dengan hak atas tanah pihak lain serta tidak termasuk tanah terlantar. **)</li>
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
              <div class="meterai-box">Meterai Rp10.000</div><br/>
              <strong>( ${valOrDots(f.nama, '............................')} )</strong>
            </td>
          </tr>
        </table>
        <div class="doc-footnote">
          Catatan Lampiran III Permen 16/2021: Saksi berjumlah 2 (dua) orang dari lingkungan setempat yang tidak mempunyai hubungan keluarga dengan pemohon sampai dengan derajat kedua baik dalam kekerabatan vertikal maupun horizontal (Pasal 76A ayat (6) huruf a). *) Menggambarkan tahun penguasaan/perolehan selama 20 (dua puluh) tahun atau lebih secara berturut-turut oleh pemohon dan pendahulu-pendahulunya. **) Tambahkan apabila diperlukan pernyataan tambahan.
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

  throw new Error(`Templat surat pendamping belum terdaftar: ${key}`);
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
