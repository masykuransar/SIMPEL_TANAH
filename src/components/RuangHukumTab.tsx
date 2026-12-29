import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCopy,
  Compass,
  ExternalLink,
  FileText,
  Gavel,
  Info,
  Mail,
  MessageCircle,
  Printer,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { FormDataState } from '../types';
import { resolveLocationLabels } from '../logic/locationHelper';

interface RuangHukumTabProps {
  form: FormDataState;
  onNotify?: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
  onOpenService?: (serviceId: string) => void;
}

type SubTabId = 'formulir' | 'triage' | 'alur' | 'kanal';
type JenisPengaduan =
  | 'layanan_biasa'
  | 'pengawasan'
  | 'sengketa'
  | 'konflik'
  | 'perkara'
  | 'tata_ruang';

interface LegalBasisItem {
  reg: string;
  judul: string;
  peran: string;
}

const LEGAL_BASES: LegalBasisItem[] = [
  {
    reg: 'Permen ATR/BPN No. 4 Tahun 2022',
    judul: 'Pengelolaan Pengaduan Kementerian ATR/BPN',
    peran: 'Payung hukum penerimaan, pemeriksaan kelengkapan (20 HK), distribusi (5 HK), SLA (10/150 HK), dan penutupan pengaduan.',
  },
  {
    reg: 'Permen ATR/BPN No. 21 Tahun 2020',
    judul: 'Penanganan dan Penyelesaian Kasus Pertanahan',
    peran: 'Alur penanganan Sengketa, Konflik, dan Perkara (pengkajian, gelar kasus, penelitian, ekspose, mediasi, hingga K1/K2/K3).',
  },
  {
    reg: 'Permen ATR/BPN No. 15 Tahun 2024',
    judul: 'Pencegahan Kasus Pertanahan',
    peran: 'Dasar hukum pencegahan sengketa, konflik, perkara, dan koordinasi penanganan mafia pertanahan.',
  },
  {
    reg: 'Permen ATR/BPN No. 3 Tahun 2025',
    judul: 'Standar Pelayanan Penataan Ruang',
    peran: 'Kanal pengaduan resmi (WA 0811-1068-0000, surat@atrbpn.go.id, lapor.go.id) & verifikasi indikasi pelanggaran ruang.',
  },
  {
    reg: 'Permen ATR/BPN No. 13 Tahun 2017',
    judul: 'Tata Cara Blokir dan Sita',
    peran: 'Dasar pencatatan blokir sementara atas hak atas tanah dalam hal terdapat hubungan hukum dan kepentingan sah.',
  },
  {
    reg: 'Perpres No. 62 Tahun 2023',
    judul: 'Percepatan Pelaksanaan Reforma Agraria',
    peran: 'Dasar penerimaan laporan/aduan Konflik Agraria dalam skema percepatan Reforma Agraria.',
  },
  {
    reg: 'Permen ATR/BPN No. 6 Tahun 2025',
    judul: 'Organisasi dan Tata Kerja Kementerian ATR/BPN',
    peran: 'Tugas dan fungsi unit penanganan sengketa/konflik serta koordinasi pengelolaan pengaduan secara berjenjang.',
  },
];

const JENIS_META: Record<
  JenisPengaduan,
  {
    label: string;
    short: string;
    slaHk: number | null;
    slaLabel: string;
    unit: string;
    catatan: string;
    perluSyaratKasus: boolean;
  }
> = {
  layanan_biasa: {
    label: 'Pengaduan Layanan (Tidak Berkadar Pengawasan)',
    short: 'Layanan Biasa',
    slaHk: 10,
    slaLabel: 'Maks. 10 Hari Kerja (Permen 4/2022)',
    unit: 'Unit Teknis Terkait di Kantah / Kanwil',
    catatan: 'Meliputi keterlambatan proses, informasi layanan, atau kendala administrasi tanpa unsur sengketa kepemilikan.',
    perluSyaratKasus: false,
  },
  pengawasan: {
    label: 'Pengaduan Berkadar Pengawasan / Dugaan Pelanggaran',
    short: 'Pengawasan / Etik',
    slaHk: 150,
    slaLabel: 'Maks. 150 Hari Kerja atau sesuai SOP (Permen 4/2022)',
    unit: 'Inspektorat Jenderal / Unit Pengawasan (atau WBS bila pelapor rahasia)',
    catatan: 'Dugaan pungli, gratifikasi, atau pelanggaran disiplin pegawai oleh pelapor rahasia disalurkan ke kanal Whistleblowing System (WBS).',
    perluSyaratKasus: false,
  },
  sengketa: {
    label: 'Sengketa Pertanahan (antar-perorangan / badan hukum)',
    short: 'Sengketa',
    slaHk: null,
    slaLabel: 'Diteruskan ke Alur Kasus (Permen 21/2020)',
    unit: 'Seksi V (Kantah) / Bidang V (Kanwil) / Ditjen VII (Pusat)',
    catatan: 'Meliputi keberatan atas batas, tumpuk tindih, atau cacat administrasi produk pertanahan. Wajib melampirkan bukti hubungan hukum & kronologis.',
    perluSyaratKasus: true,
  },
  konflik: {
    label: 'Konflik Pertanahan / Konflik Agraria',
    short: 'Konflik Agraria',
    slaHk: null,
    slaLabel: 'Diteruskan ke Alur Kasus / Perpres 62/2023',
    unit: 'Seksi V / Bidang V / Ditjen VII & Tim Gugus Tugas Reforma Agraria',
    catatan: 'Permasalahan tanah berdampak luas yang melibatkan banyak pihak/masyarakat.',
    perluSyaratKasus: true,
  },
  perkara: {
    label: 'Objek Sedang Menjadi Perkara di Pengadilan',
    short: 'Perkara Pengadilan',
    slaHk: null,
    slaLabel: 'Menunggu Putusan Berkekuatan Hukum Tetap (Inkracht)',
    unit: 'Pengadilan Negeri / PTUN (ATR/BPN hanya sebagai pihak/pelaksana putusan)',
    catatan: 'Sesuai Permen 4/2022, pengaduan yang sedang diperiksa di pengadilan dapat ditutup secara administratif; ATR/BPN tidak boleh melampaui kewenangan hakim.',
    perluSyaratKasus: true,
  },
  tata_ruang: {
    label: 'Indikasi Pelanggaran Pemanfaatan Ruang / LSD',
    short: 'Tata Ruang',
    slaHk: 10,
    slaLabel: 'Verifikasi awal sesuai Permen ATR/BPN 3/2025',
    unit: 'Bidang Penataan Ruang / Ditjen Pengendalian & Penertiban Tanah dan Ruang',
    catatan: 'Sertakan lokasi/koordinat, foto kondisi lapangan, dan uraian indikasi ketidaksesuaian dengan RTRW/RDTR/LSD.',
    perluSyaratKasus: false,
  },
};

function addBusinessDays(isoDate: string, days: number): string {
  if (!isoDate) return '-';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '-';
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) added += 1;
  }
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function makeDraftCode(isoDate: string): string {
  const clean = (isoDate || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
  const seed = Math.abs(
    clean.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 3), 107)
  );
  return `DRAF-ADU-${clean}-${String(seed % 9000 + 1000)}`;
}

function escHtml(v: string): string {
  return String(v || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const RuangHukumTab: React.FC<RuangHukumTabProps> = ({
  form,
  onNotify,
  onOpenService,
}) => {
  const [subTab, setSubTab] = useState<SubTabId>('formulir');

  // --- Form Pengaduan State (Permen ATR/BPN 4/2022 & 21/2020) ---
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [jenis, setJenis] = useState<JenisPengaduan>('sengketa');
  const [tanggalAduan, setTanggalAduan] = useState(todayIso);
  const [isKuasa, setIsKuasa] = useState(false);
  const [namaPengadu, setNamaPengadu] = useState(form.nama || '');
  const [nikPengadu, setNikPengadu] = useState(form.nik || '');
  const [alamatPengadu, setAlamatPengadu] = useState(form.alamat || '');
  const [hpPengadu, setHpPengadu] = useState(form.hp || '');
  const [emailPengadu, setEmailPengadu] = useState(form.email || '');
  const [hubunganHukum, setHubunganHukum] = useState('');
  const [lokasiObjek, setLokasiObjek] = useState('');
  const [noHakObjek, setNoHakObjek] = useState(
    [form.jenisHak, form.noHak].filter(Boolean).join(' ')
  );
  const [noBerkasTerkait, setNoBerkasTerkait] = useState(form.noDokPendukung || '');
  const [pihakTerkait, setPihakTerkait] = useState('');
  const [kronologis, setKronologis] = useState(form.kronologiPengaduan || '');
  const [harapanTindakLanjut, setHarapanTindakLanjut] = useState('');
  const [perluBlokir, setPerluBlokir] = useState(false);

  // Syarat checklist (Pasal 4 ayat (2) & (3) Permen 4/2022)
  const [chkIdentitas, setChkIdentitas] = useState(false);
  const [chkKuasa, setChkKuasa] = useState(false);
  const [chkBuktiHak, setChkBuktiHak] = useState(false);
  const [chkDataPendukung, setChkDataPendukung] = useState(false);
  const [persetujuanNormatif, setPersetujuanNormatif] = useState(false);

  // --- Triage State ---
  const [triagePengadilan, setTriagePengadilan] = useState<'ya' | 'tidak' | null>(null);
  const [triagePidanaPungli, setTriagePidanaPungli] = useState<'pidana' | 'pungli' | 'tidak' | null>(null);
  const [triagePokok, setTriagePokok] = useState<'layanan' | 'batas_admin' | 'konflik' | 'ruang' | null>(null);

  // --- SLA Simulator State ---
  const [slaStartDate, setSlaStartDate] = useState(todayIso);

  const loc = useMemo(() => resolveLocationLabels(form), [form]);
  const jenisMeta = JENIS_META[jenis];
  const draftCode = useMemo(() => makeDraftCode(tanggalAduan), [tanggalAduan]);

  const missingRequirements = useMemo(() => {
    const missing: string[] = [];
    if (!namaPengadu.trim()) missing.push('Nama pengadu / institusi');
    if (nikPengadu.replace(/\D/g, '').length !== 16) missing.push('NIK 16 digit pengadu');
    if (!alamatPengadu.trim()) missing.push('Alamat lengkap pengadu');
    if (!hpPengadu.trim()) missing.push('Nomor telepon / WhatsApp aktif');
    if (!kronologis.trim() || kronologis.trim().length < 25) {
      missing.push('Uraian kronologis pengaduan (minimal 25 karakter)');
    }
    if (isKuasa && !chkKuasa) missing.push('Surat kuasa asli bermeterai cukup');
    if (jenisMeta.perluSyaratKasus) {
      if (!hubunganHukum.trim()) missing.push('Hubungan hukum pengadu dengan objek tanah');
      if (!chkIdentitas) missing.push('Fotokopi KTP/SIM/Paspor atau akta badan hukum');
      if (!chkBuktiHak) missing.push('Bukti penguasaan / kepemilikan tanah pengadu');
      if (!chkDataPendukung) missing.push('Data pendukung objek sengketa/konflik');
    }
    return missing;
  }, [
    namaPengadu,
    nikPengadu,
    alamatPengadu,
    hpPengadu,
    kronologis,
    isKuasa,
    chkKuasa,
    jenisMeta.perluSyaratKasus,
    hubunganHukum,
    chkIdentitas,
    chkBuktiHak,
    chkDataPendukung,
  ]);

  const isLengkap = missingRequirements.length === 0;

  const pullFromMainForm = () => {
    if (form.nama) setNamaPengadu(form.nama);
    if (form.nik) setNikPengadu(form.nik);
    if (form.alamat) setAlamatPengadu(form.alamat);
    if (form.hp) setHpPengadu(form.hp);
    if (form.email) setEmailPengadu(form.email);
    const hak = [form.jenisHak, form.noHak].filter(Boolean).join(' ');
    if (hak) setNoHakObjek(hak);
    const lok = [form.letak, form.kel ? `Kel. ${form.kel}` : '', form.kec ? `Kec. ${form.kec}` : '', form.kabKota]
      .filter(Boolean)
      .join(', ');
    if (lok) setLokasiObjek(lok);
    if (form.noDokPendukung) setNoBerkasTerkait(form.noDokPendukung);
    if (form.kronologiPengaduan) setKronologis(form.kronologiPengaduan);
    onNotify?.('Data identitas dan objek berhasil ditarik dari formulir utama.', 'success');
  };

  const buildPlainDraftText = () => {
    const lines = [
      'DRAF PENGADUAN PERTANAHAN (MANDIRI — BUKAN TANDA TERIMA RESMI ATR/BPN)',
      `Ref. Draf Lokal: ${draftCode}`,
      `Tanggal Draf: ${tanggalAduan}`,
      `Tujuan Instansi: Kepala ${loc.kantahName} (${loc.kanwilName})`,
      `Kategori: ${jenisMeta.label}`,
      `Status Kelengkapan Awal: ${isLengkap ? 'LENGKAP (Siap Diajukan)' : `BELUM LENGKAP (${missingRequirements.length} butir kurang)`}`,
      '',
      'A. IDENTITAS PENGADU / KUASA (Permen ATR/BPN No. 4/2022 Pasal 4 ayat (2))',
      `Nama Pengadu/Institusi : ${namaPengadu || '-'}`,
      `NIK                    : ${nikPengadu || '-'}`,
      `Status                 : ${isKuasa ? 'Kuasa (melampirkan Surat Kuasa Asli)' : 'Pengadu Langsung'}`,
      `Alamat                 : ${alamatPengadu || '-'}`,
      `No. Telp / WA          : ${hpPengadu || '-'}`,
      `Email                  : ${emailPengadu || '-'}`,
      '',
      'B. OBJEK & HUBUNGAN HUKUM',
      `Jenis/No. Hak / NIB    : ${noHakObjek || '-'}`,
      `Letak Objek Tanah      : ${lokasiObjek || '-'}`,
      `Nomor Berkas Terkait   : ${noBerkasTerkait || '-'}`,
      `Hubungan Hukum Pengadu : ${hubunganHukum || '-'}`,
      `Pihak Lain Terkait     : ${pihakTerkait || '-'}`,
      `Rencana Blokir (13/2017): ${perluBlokir ? 'Ya, memerlukan pertimbangan pencatatan blokir' : 'Tidak'}`,
      '',
      'C. URAIAN KRONOLOGIS PENGADUAN',
      kronologis || '-',
      '',
      'D. HARAPAN TINDAK LANJUT (ADMINISTRATIF)',
      harapanTindakLanjut || '-',
      '',
      'E. CHECKLIST BERKAS PENDUKUNG',
      `[${chkIdentitas ? 'x' : ' '}] Fotokopi KTP/SIM/Paspor atau akta pendirian badan hukum`,
      `[${chkKuasa ? 'x' : ' '}] Surat kuasa asli bermeterai cukup (jika dikuasakan)`,
      `[${chkBuktiHak ? 'x' : ' '}] Bukti penguasaan/kepemilikan tanah pengadu`,
      `[${chkDataPendukung ? 'x' : ' '}] Data pendukung lainnya atas objek sengketa/konflik`,
      '',
      'Catatan Normatif: Draf ini disusun melalui web app Sahabat Tanah sebagai panduan administratif. ' +
        'Penentuan sah tidaknya hak kepemilikan merupakan kewenangan pengadilan, dan penerimaan resmi dilakukan ' +
        'melalui Loket Kantor Pertanahan, WA Hotline 0811-1068-0000, surat@atrbpn.go.id, lapor.go.id, atau WBS.',
    ];
    return lines.join('\n');
  };

  const handleCopyDraft = async () => {
    if (!persetujuanNormatif) {
      onNotify?.('Centang persetujuan batas kewenangan & privasi data terlebih dahulu.', 'warning');
      return;
    }
    try {
      await navigator.clipboard.writeText(buildPlainDraftText());
      onNotify?.('Draf pengaduan berhasil disalin ke papan klip.', 'success');
    } catch {
      onNotify?.('Gagal menyalin otomatis. Gunakan tombol Cetak / PDF.', 'warning');
    }
  };

  const handlePrintDraft = () => {
    if (!persetujuanNormatif) {
      onNotify?.('Centang persetujuan batas kewenangan & privasi data terlebih dahulu.', 'warning');
      return;
    }
    const win = window.open('', '_blank', 'width=900,height=720');
    if (!win) {
      onNotify?.('Pop-up diblokir browser. Izinkan pop-up untuk mencetak draf.', 'warning');
      return;
    }
    const html = `<!doctype html>
<html lang="id"><head><meta charset="utf-8"/>
<title>Draf Pengaduan Pertanahan - ${escHtml(draftCode)}</title>
<style>
  body { font-family: "Times New Roman", Times, serif; margin: 28px 36px; color: #0f172a; line-height: 1.45; font-size: 11pt; }
  h1 { font-size: 13pt; text-align: center; text-decoration: underline; margin: 0 0 4px; }
  .sub { text-align: center; font-size: 9.5pt; margin-bottom: 14px; color: #334155; }
  .badge { border: 1px solid #0f172a; padding: 6px 10px; font-size: 9pt; background: #f8fafc; margin-bottom: 14px; }
  h2 { font-size: 10.5pt; margin: 14px 0 4px; text-transform: uppercase; border-bottom: 1px solid #94a3b8; padding-bottom: 2px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  td { padding: 2px 4px; vertical-align: top; }
  .box { border: 1px solid #334155; padding: 8px 10px; min-height: 80px; white-space: pre-wrap; font-size: 10pt; }
  .note { border: 1px dashed #475569; padding: 7px 10px; font-size: 8.8pt; margin-top: 12px; }
  .sig { width: 100%; margin-top: 26px; text-align: center; }
  @media print { body { margin: 14mm 18mm; } }
</style></head><body>
  <h1>DRAF PENGADUAN LAYANAN / KASUS PERTANAHAN</h1>
  <div class="sub">Format Normatif Permen ATR/BPN No. 4 Tahun 2022 &amp; Permen ATR/BPN No. 21 Tahun 2020</div>
  <div class="badge">
    <strong>Referensi Draf Lokal:</strong> ${escHtml(draftCode)} &nbsp;|&nbsp;
    <strong>Status Awal:</strong> ${isLengkap ? 'LENGKAP (Siap Disampaikan)' : `BELUM LENGKAP (${missingRequirements.length} butir perlu dilengkapi)`}<br/>
    <em>Peringatan: Ini adalah draf mandiri untuk membantu pengadu, BUKAN tanda terima registrasi resmi Kementerian ATR/BPN dan bukan putusan hukum.</em>
  </div>
  <p>Kepada Yth.<br/><strong>Kepala ${escHtml(loc.kantahName)}</strong><br/>Cq. Pengelola Pengaduan / Unit Teknis Terkait</p>
  <h2>A. Identitas Pengadu / Kuasa</h2>
  <table>
    <tr><td style="width:32%;">Nama Orang / Institusi</td><td style="width:2%;">:</td><td><strong>${escHtml(namaPengadu || '........................')}</strong></td></tr>
    <tr><td>NIK</td><td>:</td><td>${escHtml(nikPengadu || '........................')}</td></tr>
    <tr><td>Status Pengaju</td><td>:</td><td>${isKuasa ? 'Kuasa (melampirkan Surat Kuasa Asli bermeterai)' : 'Pengadu Langsung'}</td></tr>
    <tr><td>Alamat Lengkap</td><td>:</td><td>${escHtml(alamatPengadu || '........................')}</td></tr>
    <tr><td>No. Telepon / WA / Email</td><td>:</td><td>${escHtml(hpPengadu || '-')}${emailPengadu ? ' / ' + escHtml(emailPengadu) : ''}</td></tr>
  </table>
  <h2>B. Kategori &amp; Objek Pengaduan</h2>
  <table>
    <tr><td style="width:32%;">Kategori</td><td style="width:2%;">:</td><td><strong>${escHtml(jenisMeta.label)}</strong></td></tr>
    <tr><td>Estimasi SLA Resmi</td><td>:</td><td>${escHtml(jenisMeta.slaLabel)}</td></tr>
    <tr><td>Jenis &amp; Nomor Hak / NIB</td><td>:</td><td>${escHtml(noHakObjek || '-')}</td></tr>
    <tr><td>Letak Objek Tanah</td><td>:</td><td>${escHtml(lokasiObjek || '-')}</td></tr>
    <tr><td>No. Berkas Terkait</td><td>:</td><td>${escHtml(noBerkasTerkait || '-')}</td></tr>
    <tr><td>Hubungan Hukum Pengadu</td><td>:</td><td>${escHtml(hubunganHukum || '-')}</td></tr>
    <tr><td>Pihak Lain Terkait</td><td>:</td><td>${escHtml(pihakTerkait || '-')}</td></tr>
  </table>
  <h2>C. Uraian Kronologis Pengaduan</h2>
  <div class="box">${escHtml(kronologis || '(Belum diisi)')}</div>
  <h2>D. Harapan Tindak Lanjut Administratif</h2>
  <div class="box" style="min-height:46px;">${escHtml(harapanTindakLanjut || '(Belum diisi)')}</div>
  <h2>E. Ceklis Kelengkapan Berkas</h2>
  <table>
    <tr><td style="width:6%;">${chkIdentitas ? '&#9745;' : '&#9744;'}</td><td>Fotokopi KTP/SIM/Paspor atau akta pendirian badan hukum</td></tr>
    <tr><td>${chkKuasa ? '&#9745;' : '&#9744;'}</td><td>Surat kuasa asli bermeterai cukup (bila dikuasakan)</td></tr>
    <tr><td>${chkBuktiHak ? '&#9745;' : '&#9744;'}</td><td>Bukti penguasaan / kepemilikan tanah pengadu</td></tr>
    <tr><td>${chkDataPendukung ? '&#9745;' : '&#9744;'}</td><td>Data pendukung lainnya atas objek sengketa/konflik</td></tr>
    <tr><td>${perluBlokir ? '&#9745;' : '&#9744;'}</td><td>Pertimbangan permohonan pencatatan blokir (Permen ATR/BPN No. 13/2017)</td></tr>
  </table>
  <div class="note">
    <strong>Kanal Resmi Pengajuan:</strong> Loket ${escHtml(loc.kantahName)} &bull; WA Hotline <strong>0811-1068-0000</strong> &bull; Email <strong>surat@atrbpn.go.id</strong> &bull; SP4N-LAPOR! (<strong>lapor.go.id</strong>) &bull; Whistleblowing System (WBS) untuk dugaan pungli/pelanggaran rahasia.
  </div>
  <table class="sig">
    <tr>
      <td style="width:52%;"></td>
      <td>${escHtml(loc.shortCity)}, ${escHtml(tanggalAduan)}<br/>Pengadu / Kuasa,<br/><br/><br/><br/><strong>(${escHtml(namaPengadu || '..............................')})</strong></td>
    </tr>
  </table>
</body></html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  // --- Computed Triage Recommendation ---
  const triageResult = useMemo(() => {
    if (triagePengadilan === 'ya') {
      return {
        tone: 'amber' as const,
        title: 'Jalur Utama: Lembaga Peradilan (Pengadilan Negeri / PTUN)',
        reg: 'Permen ATR/BPN No. 4/2022 & No. 21/2020',
        desc: 'Apabila objek sedang menjadi objek pemeriksaan/perkara di pengadilan, pengaduan administratif di ATR/BPN dapat ditutup atau menunggu putusan berkekuatan hukum tetap (inkracht). Kementerian ATR/BPN tidak berwenang menggantikan putusan hakim.',
        actionLabel: 'Buka Draf Catatan Status Perkara',
        targetJenis: 'perkara' as JenisPengaduan,
        serviceId: 's55',
      };
    }
    if (triagePidanaPungli === 'pungli') {
      return {
        tone: 'red' as const,
        title: 'Jalur Utama: Whistleblowing System (WBS) / Pengawasan Internal',
        reg: 'Permen ATR/BPN No. 4/2022',
        desc: 'Dugaan pungutan liar, gratifikasi, atau pelanggaran etik pegawai dengan identitas pelapor rahasia disalurkan langsung melalui WBS Kementerian ATR/BPN atau Inspektorat Jenderal agar kerahasiaan pelapor terlindungi.',
        actionLabel: 'Siapkan Draf Pengaduan Pengawasan',
        targetJenis: 'pengawasan' as JenisPengaduan,
        serviceId: 's51',
      };
    }
    if (triagePidanaPungli === 'pidana') {
      return {
        tone: 'red' as const,
        title: 'Jalur Utama: Kepolisian RI (Polri) & Koordinasi Pencegahan Kasus',
        reg: 'Permen ATR/BPN No. 15/2024',
        desc: 'Indikasi tindak pidana pertanahan (pemalsuan dokumen, penyerobotan, mafia tanah) merupakan ranah aparat penegak hukum. Anda tetap dapat menyampaikan aduan administratif ke Kantah sebagai bahan kewaspadaan/pencegahan.',
        actionLabel: 'Siapkan Draf Aduan Pendukung ke Kantah',
        targetJenis: 'sengketa' as JenisPengaduan,
        serviceId: 's54',
      };
    }
    if (triagePokok === 'ruang') {
      return {
        tone: 'sky' as const,
        title: 'Jalur Utama: Pengaduan Pemanfaatan Ruang / LSD',
        reg: 'Permen ATR/BPN No. 3/2025',
        desc: 'Sampaikan laporan indikasi pelanggaran tata ruang atau alih fungsi Lahan Sawah yang Dilindungi (LSD) melalui kanal resmi (WA 0811-1068-0000, surat@atrbpn.go.id, atau lapor.go.id) dengan melampirkan lokasi/koordinat.',
        actionLabel: 'Isi Formulir Aduan Tata Ruang',
        targetJenis: 'tata_ruang' as JenisPengaduan,
        serviceId: 's51',
      };
    }
    if (triagePokok === 'konflik') {
      return {
        tone: 'emerald' as const,
        title: 'Jalur Utama: Penanganan Konflik Pertanahan / Reforma Agraria',
        reg: 'Permen ATR/BPN No. 21/2020 & Perpres No. 62/2023',
        desc: 'Pengaduan konflik agraria yang melibatkan banyak pihak/komunitas diteruskan ke unit penanganan kasus (Seksi V / Bidang V / Ditjen VII) untuk pengkajian, penelitian, koordinasi lintas instansi, atau mediasi.',
        actionLabel: 'Isi Formulir Aduan Konflik Agraria',
        targetJenis: 'konflik' as JenisPengaduan,
        serviceId: 's51',
      };
    }
    if (triagePokok === 'batas_admin') {
      return {
        tone: 'emerald' as const,
        title: 'Jalur Utama: Penanganan Sengketa / Kasus Pertanahan (K1/K2/K3)',
        reg: 'Permen ATR/BPN No. 21/2020',
        desc: 'Sengketa batas, tumpuk tindih, atau dugaan cacat administrasi diproses melalui 7 tahap penanganan kasus (Telaahan Staf, Gelar Awal, Penelitian, Ekspose, Mediasi, Gelar Akhir). Jika dibutuhkan perlindungan sementara, pelajari syarat Blokir (Permen 13/2017).',
        actionLabel: 'Isi Formulir Pengaduan Sengketa',
        targetJenis: 'sengketa' as JenisPengaduan,
        serviceId: 's54',
      };
    }
    if (triagePokok === 'layanan') {
      return {
        tone: 'sky' as const,
        title: 'Jalur Utama: Pengelolaan Pengaduan Layanan (SLA 10 HK)',
        reg: 'Permen ATR/BPN No. 4/2022',
        desc: 'Kendala pelayanan biasa (tidak berkadar pengawasan dan bukan sengketa kepemilikan) ditindaklanjuti unit teknis terkait dengan notifikasi awal maks. 5 HK dan penyelesaian maks. 10 HK.',
        actionLabel: 'Isi Formulir Pengaduan Layanan',
        targetJenis: 'layanan_biasa' as JenisPengaduan,
        serviceId: 's51',
      };
    }
    return null;
  }, [triagePengadilan, triagePidanaPungli, triagePokok]);

  const navItems: Array<{
    id: SubTabId;
    label: string;
    short: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'formulir', label: 'Formulir Aduan', short: 'Formulir', icon: FileText },
    { id: 'triage', label: 'Cek Kewenangan', short: 'Cek Jalur', icon: Compass },
    { id: 'alur', label: 'Alur & SLA Resmi', short: 'Alur & SLA', icon: CalendarClock },
    { id: 'kanal', label: 'Kanal & Dasar Hukum', short: 'Kanal Resmi', icon: BookOpen },
  ];

  return (
    <div className="min-h-[calc(100vh-112px)] bg-[#f4f5f7] pb-20 hc-surface lg:pb-10">
      <div className="mx-auto max-w-[1320px] px-3 pt-4 sm:px-5 lg:pt-6">
        {/* Hero Header */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--action-primary)] text-[#f3d17c]">
                <Scale className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                  Ruang Hukum &amp; Pengaduan Sengketa Tanah
                </h1>
                <p className="mt-0.5 text-sm text-slate-600 hc-muted">
                  Panduan normatif, <em>triage</em> jalur resmi, serta penyusun draf formulir pengaduan sesuai{' '}
                  <strong>Permen ATR/BPN No. 4/2022</strong> &amp; <strong>No. 21/2020</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {onOpenService && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenService('s51')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
                  >
                    <span>Layanan s51 (Pengaduan)</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenService('s54')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
                  >
                    <span>Layanan s54 (Blokir)</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Normative Guardrail Banner */}
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="leading-relaxed">
              <strong>Batas Kewenangan &amp; Privasi (Normatif):</strong> Ruang ini adalah sarana edukasi dan
              penyusunan <em>draf administratif mandiri</em> — <strong>bukan pengadilan, bukan mediator resmi, dan
              tidak berwenang memutus kepemilikan atau membatalkan sertipikat</strong>. Jangan menuliskan NIK, nomor
              sertipikat, atau bukti kepemilikan di papan publik. Seluruh data di formulir ini diproses{' '}
              <strong>lokal di perangkat Anda</strong> (tidak dikirim ke server mana pun).
            </div>
          </div>

          {/* Sub-navigation */}
          <div
            className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
            role="tablist"
            aria-label="Menu Ruang Hukum Sengketa Tanah"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubTab(item.id)}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                      : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 hc-card'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-[#f3d17c]' : 'text-[var(--action-primary)]'}`}
                    aria-hidden="true"
                  />
                  <span className="sm:hidden">{item.short}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SUB-TAB 1: FORMULIR PENGADUAN */}
        {subTab === 'formulir' && (
          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            {/* Left: Form Inputs */}
            <div className="space-y-4 lg:col-span-8">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Formulir Draf Pengaduan Pertanahan
                    </h2>
                    <p className="text-xs text-slate-600 hc-muted">
                      Mengikuti elemen wajib Pasal 4 ayat (2) &amp; (3) Permen ATR/BPN No. 4 Tahun 2022.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={pullFromMainForm}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#9a6f14]" aria-hidden="true" />
                    <span>Tarik Data Formulir Utama</span>
                  </button>
                </div>

                {/* Kategori */}
                <div className="mt-4">
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-700">
                    1. Kategori Pengaduan / Masalah
                  </label>
                  <select
                    value={jenis}
                    onChange={(e) => setJenis(e.target.value as JenisPengaduan)}
                    className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--action-primary)] focus:outline-none"
                  >
                    {(Object.keys(JENIS_META) as JenisPengaduan[]).map((k) => (
                      <option key={k} value={k}>
                        {JENIS_META[k].label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 rounded-md bg-slate-50 p-2.5 text-xs text-slate-700 hc-surface">
                    <strong>Unit Berwenang:</strong> {jenisMeta.unit} · <strong>SLA:</strong> {jenisMeta.slaLabel}
                    <br />
                    {jenisMeta.catatan}
                  </p>
                </div>

                {/* Identitas */}
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Pengadu / Institusi *
                    </label>
                    <input
                      type="text"
                      value={namaPengadu}
                      onChange={(e) => setNamaPengadu(e.target.value)}
                      placeholder="Nama sesuai KTP atau nama lembaga"
                      className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      NIK Pengadu (16 digit) *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={nikPengadu}
                      onChange={(e) => setNikPengadu(e.target.value)}
                      placeholder="Contoh: 3174010101800001"
                      className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 font-mono-num text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      No. Telepon / WhatsApp Aktif *
                    </label>
                    <input
                      type="tel"
                      value={hpPengadu}
                      onChange={(e) => setHpPengadu(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email (Opsional)
                    </label>
                    <input
                      type="email"
                      value={emailPengadu}
                      onChange={(e) => setEmailPengadu(e.target.value)}
                      placeholder="nama@email.com"
                      className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Alamat Lengkap Pengadu *
                    </label>
                    <input
                      type="text"
                      value={alamatPengadu}
                      onChange={(e) => setAlamatPengadu(e.target.value)}
                      placeholder="Jalan, RT/RW, Desa/Kelurahan, Kecamatan, Kab./Kota"
                      className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Tanggal Penyusunan Draf
                    </label>
                    <input
                      type="date"
                      value={tanggalAduan}
                      onChange={(e) => setTanggalAduan(e.target.value)}
                      className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div className="flex items-end pb-1.5">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={isKuasa}
                        onChange={(e) => setIsKuasa(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span>Diajukan melalui Kuasa (wajib surat kuasa asli)</span>
                    </label>
                  </div>
                </div>

                {/* Objek Tanah & Hubungan Hukum */}
                <div className="mt-5 border-t border-slate-200 pt-4">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-700">
                    2. Data Objek Tanah &amp; Hubungan Hukum
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Jenis &amp; Nomor Hak / NIB (bila ada)
                      </label>
                      <input
                        type="text"
                        value={noHakObjek}
                        onChange={(e) => setNoHakObjek(e.target.value)}
                        placeholder="Mis. HM 00123 / NIB 00456"
                        className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nomor Berkas Layanan Terkait (bila ada)
                      </label>
                      <input
                        type="text"
                        value={noBerkasTerkait}
                        onChange={(e) => setNoBerkasTerkait(e.target.value)}
                        placeholder="Mis. No. Berkas 12345/2026"
                        className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Letak / Lokasi Bidang Tanah Objek
                      </label>
                      <input
                        type="text"
                        value={lokasiObjek}
                        onChange={(e) => setLokasiObjek(e.target.value)}
                        placeholder={`Jalan, Kel./Desa, Kec., ${loc.kabKotaLabel}`}
                        className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Hubungan Hukum Pengadu {jenisMeta.perluSyaratKasus ? '*' : '(Opsional)'}
                      </label>
                      <input
                        type="text"
                        value={hubunganHukum}
                        onChange={(e) => setHubunganHukum(e.target.value)}
                        placeholder="Pemegang hak / ahli waris / penggarap / kuasa"
                        className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Pihak Lain Terkait (bila ada)
                      </label>
                      <input
                        type="text"
                        value={pihakTerkait}
                        onChange={(e) => setPihakTerkait(e.target.value)}
                        placeholder="Tetangga batas / pihak bersengketa / instansi"
                        className="min-h-[40px] w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Kronologis */}
                <div className="mt-5 border-t border-slate-200 pt-4">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                    3. Uraian Kronologis &amp; Harapan Tindak Lanjut
                  </h3>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Uraian Singkat Kronologis Kejadian / Kasus *
                  </label>
                  <textarea
                    rows={5}
                    value={kronologis}
                    onChange={(e) => setKronologis(e.target.value)}
                    placeholder="Jelaskan secara runtut: (1) kapan & bagaimana penguasaan/permasalahan dimulai, (2) dokumen/akta/putusan yang dimiliki, (3) upaya komunikasi/mediasi yang sudah ditempuh."
                    className="w-full rounded-md border border-slate-300 p-3 text-sm leading-relaxed"
                  />
                  <label className="mb-1 mt-3 block text-xs font-semibold text-slate-700">
                    Harapan Tindak Lanjut Administratif
                  </label>
                  <textarea
                    rows={2}
                    value={harapanTindakLanjut}
                    onChange={(e) => setHarapanTindakLanjut(e.target.value)}
                    placeholder="Contoh: Klarifikasi data fisik/yuridis, peninjauan batas, fasilitasi mediasi, atau informasi status berkas."
                    className="w-full rounded-md border border-slate-300 p-3 text-sm leading-relaxed"
                  />
                </div>

                {/* Syarat Checklist */}
                <div className="mt-5 border-t border-slate-200 pt-4">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                    4. Ceklis Persyaratan Berkas (Pasal 4 Permen ATR/BPN 4/2022)
                  </h3>
                  <div className="space-y-2 text-xs text-slate-800">
                    <label className="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 hc-surface">
                      <input
                        type="checkbox"
                        checked={chkIdentitas}
                        onChange={(e) => setChkIdentitas(e.target.checked)}
                        className="mt-0.5 h-4 w-4"
                      />
                      <span>
                        Fotokopi identitas diri (KTP/SIM/Paspor) atau akta pendirian badan hukum
                        {jenisMeta.perluSyaratKasus ? ' (Wajib untuk Kasus Pertanahan)' : ''}
                      </span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 hc-surface">
                      <input
                        type="checkbox"
                        checked={chkKuasa}
                        onChange={(e) => setChkKuasa(e.target.checked)}
                        className="mt-0.5 h-4 w-4"
                      />
                      <span>Surat kuasa asli bermeterai cukup (wajib bila pengaduan dikuasakan)</span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 hc-surface">
                      <input
                        type="checkbox"
                        checked={chkBuktiHak}
                        onChange={(e) => setChkBuktiHak(e.target.checked)}
                        className="mt-0.5 h-4 w-4"
                      />
                      <span>Bukti penguasaan / kepemilikan tanah pengadu</span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 hc-surface">
                      <input
                        type="checkbox"
                        checked={chkDataPendukung}
                        onChange={(e) => setChkDataPendukung(e.target.checked)}
                        className="mt-0.5 h-4 w-4"
                      />
                      <span>Data pendukung lain atas tanah objek sengketa/konflik (foto, surat desa, peta, dll.)</span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-2 rounded-md border border-sky-200 bg-sky-50 p-2.5 text-sky-950">
                      <input
                        type="checkbox"
                        checked={perluBlokir}
                        onChange={(e) => setPerluBlokir(e.target.checked)}
                        className="mt-0.5 h-4 w-4"
                      />
                      <span>
                        Tandai pertimbangan permohonan pencatatan blokir sementara (<strong>Permen 13/2017</strong> —
                        diajukan terpisah via layanan <code>s54</code>, berlaku 30 hari kalender untuk perorangan/BH).
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Live Status & Export Panel */}
            <div className="space-y-4 lg:col-span-4">
              <div className="sticky top-20 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Referensi Draf Lokal
                  </div>
                  <div className="mt-0.5 font-mono-num text-base font-extrabold text-[var(--action-primary)]">
                    {draftCode}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 hc-muted">
                    Tujuan: <strong>{loc.kantahName}</strong>
                  </p>
                </div>

                {/* Completeness Status */}
                <div
                  className={`rounded-lg border p-3 text-xs ${
                    isLengkap
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                      : 'border-amber-300 bg-amber-50 text-amber-950'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {isLengkap ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                        <span>Berkas Awal Lengkap</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                        <span>Belum Lengkap ({missingRequirements.length} butir kurang)</span>
                      </>
                    )}
                  </div>
                  {!isLengkap ? (
                    <ul className="mt-2 list-disc space-y-1 pl-4">
                      {missingRequirements.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 leading-relaxed">
                      Draf siap dicetak atau disalin untuk disampaikan ke loket/kanal resmi ATR/BPN.
                    </p>
                  )}
                  <p className="mt-2 border-t border-current/20 pt-2 text-[11px] opacity-90">
                    Catatan Permen 4/2022: bila petugas menyatakan berkas tidak lengkap, pengadu memiliki waktu maks.{' '}
                    <strong>20 hari kerja</strong> untuk melengkapi sebelum pengaduan ditutup.
                  </p>
                </div>

                {/* Normative Agreement */}
                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 hc-surface">
                  <input
                    type="checkbox"
                    checked={persetujuanNormatif}
                    onChange={(e) => setPersetujuanNormatif(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0"
                  />
                  <span>
                    Saya memahami draf ini bersifat <strong>administratif &amp; normatif</strong>, bukan tanda terima
                    resmi ATR/BPN, serta bukan putusan hukum/pengadilan.
                  </span>
                </label>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handlePrintDraft}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--action-primary)] px-4 text-sm font-bold text-white hover:opacity-95 hc-active"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>Cetak / Simpan PDF Draf</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyDraft}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 hc-card"
                  >
                    <ClipboardCopy className="h-4 w-4" aria-hidden="true" />
                    <span>Salin Teks untuk WA / Email</span>
                  </button>
                </div>

                <div className="border-t border-slate-200 pt-3 text-xs text-slate-600 hc-muted">
                  <div className="font-semibold text-slate-800">Butuh formulir resmi lengkap?</div>
                  <p className="mt-1">
                    Anda dapat melanjutkan langsung ke penyusun dokumen resmi di alur utama aplikasi (Surat Kuasa,
                    SPTJM, &amp; Ceklis Loket).
                  </p>
                  {onOpenService && (
                    <button
                      type="button"
                      onClick={() => onOpenService(perluBlokir ? 's54' : 's51')}
                      className="mt-2 inline-flex items-center gap-1 font-bold text-[var(--action-primary)] underline"
                    >
                      <span>{perluBlokir ? 'Buka Layanan Blokir (s54)' : 'Buka Layanan Pengaduan (s51)'}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 2: TRIAGE KEWENANGAN */}
        {subTab === 'triage' && (
          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5 lg:col-span-7">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Cek Kewenangan &amp; Jalur Penanganan Resmi
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 hc-muted">
                  Jawab 3 pertanyaan singkat berikut untuk melihat batas kewenangan normatif antara{' '}
                  <strong>ATR/BPN</strong>, <strong>Pengadilan</strong>, <strong>Kepolisian</strong>, dan{' '}
                  <strong>WBS</strong>.
                </p>
              </div>

              {/* Q1 */}
              <div className="rounded-lg border border-slate-200 p-3.5">
                <div className="text-sm font-bold text-slate-900">
                  1. Apakah objek tanah sedang digugat atau diperiksa di pengadilan?
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {[
                    { v: 'ya', label: 'Ya, sedang berperkara di pengadilan' },
                    { v: 'tidak', label: 'Tidak / belum ada gugatan' },
                  ].map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => setTriagePengadilan(opt.v as 'ya' | 'tidak')}
                      className={`min-h-[40px] rounded-md border px-3 text-xs font-semibold ${
                        triagePengadilan === opt.v
                          ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hc-card'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Q2 */}
              <div className="rounded-lg border border-slate-200 p-3.5">
                <div className="text-sm font-bold text-slate-900">
                  2. Apakah ada dugaan tindak pidana (pemalsuan/mafia tanah) atau pungli pegawai?
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {[
                    { v: 'pungli', label: 'Dugaan pungli / etik pegawai' },
                    { v: 'pidana', label: 'Dugaan pemalsuan / mafia tanah' },
                    { v: 'tidak', label: 'Tidak ada / masalah administrasi atau sengketa hak' },
                  ].map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => setTriagePidanaPungli(opt.v as 'pidana' | 'pungli' | 'tidak')}
                      className={`min-h-[40px] rounded-md border px-3 text-xs font-semibold ${
                        triagePidanaPungli === opt.v
                          ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hc-card'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Q3 */}
              <div className="rounded-lg border border-slate-200 p-3.5">
                <div className="text-sm font-bold text-slate-900">
                  3. Apa pokok permasalahan utama yang ingin diajukan?
                </div>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {[
                    { v: 'layanan', label: 'Keterlambatan / kendala layanan berkas' },
                    { v: 'batas_admin', label: 'Sengketa batas / tumpang tindih / cacat admin' },
                    { v: 'konflik', label: 'Konflik agraria melibatkan banyak pihak' },
                    { v: 'ruang', label: 'Indikasi pelanggaran tata ruang / LSD' },
                  ].map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => setTriagePokok(opt.v as 'layanan' | 'batas_admin' | 'konflik' | 'ruang')}
                      className={`min-h-[44px] rounded-md border px-3 text-left text-xs font-semibold ${
                        triagePokok === opt.v
                          ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hc-card'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Triage Recommendation */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Gavel className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
                  <span>Hasil Arahan Jalur Normatif</span>
                </h3>
                {!triageResult ? (
                  <p className="mt-3 rounded-lg bg-slate-50 p-4 text-xs leading-relaxed text-slate-600 hc-surface">
                    Pilih jawaban pada pertanyaan di sebelah kiri untuk melihat arahan jalur penyelesaian yang sesuai
                    kewenangan peraturan perundang-undangan.
                  </p>
                ) : (
                  <div
                    className={`mt-3 rounded-lg border p-4 text-xs leading-relaxed ${
                      triageResult.tone === 'amber'
                        ? 'border-amber-300 bg-amber-50 text-amber-950'
                        : triageResult.tone === 'red'
                        ? 'border-rose-300 bg-rose-50 text-rose-950'
                        : triageResult.tone === 'sky'
                        ? 'border-sky-300 bg-sky-50 text-sky-950'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-950'
                    }`}
                  >
                    <div className="text-sm font-extrabold">{triageResult.title}</div>
                    <div className="mt-1 font-semibold opacity-80">Dasar: {triageResult.reg}</div>
                    <p className="mt-2">{triageResult.desc}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setJenis(triageResult.targetJenis);
                          setSubTab('formulir');
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3.5 text-xs font-bold text-white"
                      >
                        <span>{triageResult.actionLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {onOpenService && (
                        <button
                          type="button"
                          onClick={() => onOpenService(triageResult.serviceId)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
                        >
                          <span>Buka Layanan {triageResult.serviceId.toUpperCase()}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 hc-surface">
                  <strong>Prinsip Pembagian Kewenangan:</strong>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4">
                    <li>
                      <strong>ATR/BPN</strong> menangani administrasi pertanahan, mediasi non-litigasi, serta
                      pelaksanaan putusan pengadilan.
                    </li>
                    <li>
                      <strong>Pengadilan</strong> berwenang memutus sengketa kepemilikan perdata, keabsahan akta, dan
                      sengketa TUN yang diajukan sebagai gugatan.
                    </li>
                    <li>
                      <strong>Kepolisian/Kejaksaan</strong> menangani unsur pidana (pemalsuan dokumen, penyerobotan,
                      mafia tanah).
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 3: ALUR RESMI & SLA */}
        {subTab === 'alur' && (
          <div className="mt-4 space-y-4">
            {/* SLA Date Estimator */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Simulasi Estimasi Batas Hari Kerja (SLA Permen ATR/BPN 4/2022)
                  </h2>
                  <p className="text-xs text-slate-600 hc-muted">
                    Perhitungan hari kerja Senin–Jumat (belum dikurangi hari libur nasional/cuti bersama).
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal Aduan Diterima
                  </label>
                  <input
                    type="date"
                    value={slaStartDate}
                    onChange={(e) => setSlaStartDate(e.target.value)}
                    className="min-h-[40px] rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    badge: '5 HK',
                    title: 'Distribusi & Notifikasi Awal',
                    date: addBusinessDays(slaStartDate, 5),
                    desc: 'Penerusan ke unit teknis & informasi perkembangan awal kepada pengadu.',
                  },
                  {
                    badge: '10 HK',
                    title: 'Selesai (Non-Pengawasan)',
                    date: addBusinessDays(slaStartDate, 10),
                    desc: 'Batas maksimal penyelesaian pengaduan layanan tidak berkadar pengawasan.',
                  },
                  {
                    badge: '20 HK',
                    title: 'Batas Lengkapi Berkas',
                    date: addBusinessDays(slaStartDate, 20),
                    desc: 'Sejak pemberitahuan berkas kurang. Lewat batas ini pengaduan ditutup.',
                  },
                  {
                    badge: '150 HK',
                    title: 'Selesai (Berkadar Pengawasan)',
                    date: addBusinessDays(slaStartDate, 150),
                    desc: 'Batas maksimal pengaduan berkadar pengawasan (atau sesuai SOP terkait).',
                  },
                ].map((c) => (
                  <div key={c.badge} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 hc-surface">
                    <span className="inline-block rounded bg-[var(--action-primary)] px-2 py-0.5 font-mono-num text-xs font-bold text-[#f3d17c]">
                      {c.badge}
                    </span>
                    <div className="mt-2 text-sm font-bold text-slate-900">{c.title}</div>
                    <div className="mt-1 text-xs font-semibold text-emerald-800">{c.date}</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 hc-muted">{c.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 2-Layer Official Workflow */}
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Layer A */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Lapis A: Pengelolaan Pengaduan (Permen ATR/BPN No. 4/2022)
                </h3>
                <ol className="mt-3 space-y-2.5 text-xs">
                  {[
                    'Pengajuan & Tanda Terima Pengaduan (catat nomor registrasi & daftar kelengkapan).',
                    'Pemeriksaan Kelengkapan Berkas — jika kurang, dikembalikan (batas perbaikan 20 HK).',
                    'Pendistribusian ke Unit Teknis berwenang maks. 5 HK (berjenjang Pusat/Kanwil/Kantah).',
                    'Tindak Lanjut & Notifikasi Awal kepada pengadu maks. 5 HK sejak diterima unit teknis.',
                    'Penyelesaian: 10 HK (non-pengawasan), 150 HK (pengawasan), atau lanjut ke Lapis B (kasus pertanahan).',
                    'Penutupan Aduan: sudah dijawab substantif, dicabut, bukan kewenangan ATR/BPN, atau sedang diperiksa di pengadilan.',
                  ].map((step, i) => (
                    <li key={step} className="flex gap-2.5 rounded-md border border-slate-200 p-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono-num text-xs font-bold text-[var(--action-primary)]">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed text-slate-800">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Layer B */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Lapis B: Penanganan Kasus Pertanahan (Permen ATR/BPN No. 21/2020)
                </h3>
                <ol className="mt-3 space-y-2.5 text-xs">
                  {[
                    'Registrasi & Pengkajian Kasus (input ke JUSTISIA/SKP, klasifikasi Ringan/Sedang/Berat, Telaahan Staf).',
                    'Gelar Kasus Awal internal untuk menentukan langkah penanganan/penelitian.',
                    'Penelitian Data Fisik, Yuridis & Lapangan, lalu Ekspose Hasil Penelitian (Berita Acara).',
                    'Rapat Koordinasi lintas instansi dan/atau Mediasi (bila sepakat → Akta Perdamaian dapat didaftarkan ke PN).',
                    'Gelar Kasus Akhir & Klasifikasi Penyelesaian (K1 / K2 / K3).',
                    'Penyampaian Surat Perkembangan (dokumen fisik, yuridis & internal dikecualikan dari pemberian publik).',
                  ].map((step, i) => (
                    <li key={step} className="flex gap-2.5 rounded-md border border-slate-200 p-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f3d17c]/40 font-mono-num text-xs font-bold text-[var(--action-primary)]">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed text-slate-800">{step}</span>
                    </li>
                  ))}
                </ol>

                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <div className="rounded-md border border-emerald-300 bg-emerald-50 p-2.5 text-[11px] text-emerald-950">
                    <strong className="block">K1 — Selesai</strong>
                    Produk penyelesaian terbit (mis. pembatalan cacat admin atau pelaksanaan putusan pengadilan).
                  </div>
                  <div className="rounded-md border border-sky-300 bg-sky-50 p-2.5 text-[11px] text-sky-950">
                    <strong className="block">K2 — Petunjuk</strong>
                    Surat petunjuk atau usulan penyelesaian berjenjang ke unit terkait.
                  </div>
                  <div className="rounded-md border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                    <strong className="block">K3 — Di Luar Kewenangan</strong>
                    Pemberitahuan bahwa substansi bukan kewenangan Kementerian ATR/BPN.
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 4: KANAL RESMI & DASAR HUKUM */}
        {subTab === 'kanal' && (
          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5 lg:col-span-5">
              <h2 className="text-base font-bold text-slate-900">
                Kanal Pengaduan Resmi Kementerian ATR/BPN
              </h2>
              <p className="text-xs text-slate-600 hc-muted">
                Sesuai Permen ATR/BPN No. 4/2022 &amp; No. 3/2025. Sampaikan dokumen identitas/bukti hak hanya melalui
                kanal resmi berikut (bukan di papan saran publik).
              </p>
              <div className="space-y-2.5 pt-1 text-xs">
                <a
                  href="https://wa.me/6281110680000"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 font-semibold text-emerald-950 hover:bg-emerald-100"
                >
                  <span className="flex items-center gap-2.5">
                    <MessageCircle className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    <span>
                      <strong className="block">WhatsApp Hotline ATR/BPN</strong>
                      <span className="font-mono-num">0811-1068-0000</span>
                    </span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="mailto:surat@atrbpn.go.id"
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-900 hover:bg-slate-100 hc-surface"
                >
                  <span className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
                    <span>
                      <strong className="block">Email Resmi Pengaduan</strong>
                      <span>surat@atrbpn.go.id</span>
                    </span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="https://www.lapor.go.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-900 hover:bg-slate-100 hc-surface"
                >
                  <span className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
                    <span>
                      <strong className="block">SP4N-LAPOR! (Nasional)</strong>
                      <span>https://www.lapor.go.id</span>
                    </span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-700 hc-card">
                  <strong className="flex items-center gap-1.5 text-slate-900">
                    <Info className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
                    <span>Whistleblowing System (WBS) &amp; Loket</span>
                  </strong>
                  <p className="mt-1 leading-relaxed">
                    Untuk pelapor rahasia dugaan pungli/pelanggaran etik gunakan WBS Kementerian ATR/BPN. Untuk
                    penyerahan berkas fisik sengketa/blokir, kunjungi loket{' '}
                    <strong>{loc.kantahName}</strong>.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hc-card sm:p-5 lg:col-span-7">
              <h2 className="text-base font-bold text-slate-900">7 Dasar Hukum Utama</h2>
              <div className="mt-3 space-y-2.5">
                {LEGAL_BASES.map((lb) => (
                  <div key={lb.reg} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs hc-surface">
                    <div className="font-bold text-[var(--action-primary)]">{lb.reg}</div>
                    <div className="font-semibold text-slate-900">{lb.judul}</div>
                    <p className="mt-0.5 leading-relaxed text-slate-700 hc-muted">{lb.peran}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
