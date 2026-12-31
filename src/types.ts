export type MainTabId =
  | 'tab-form'
  | 'tab-calc'
  | 'tab-catalog'
  | 'tab-sketch'
  | 'tab-3d'
  | 'tab-kamus'
  | 'tab-sengketa'
  | 'tab-feedback'
  | 'tab-dashboard'
  | 'tab-validasi';
export type FlowStep = 1 | 2 | 3 | 4;
export type PreviewSubTabId = 'sub-permohonan' | 'sub-ceklis' | 'sub-pendamping';
export type PaperSize = 'f4' | 'a4';
export type FontScale = 'sm' | 'md' | 'lg';
export type MobilePaneId = 'services' | 'form' | 'preview';
export type SketchMode = 'geo' | 'local';
export type BasemapKey = 'google_hybrid' | 'google_streets' | 'esri_sat' | 'osm';

export interface FormDataState {
  nama: string;
  nik: string;
  umur: string;
  agama: string;
  pekerjaan: string;
  hp: string;
  alamat: string;
  provinsi: string;
  kabKota: string;
  kec: string;
  kel: string;
  letak: string;
  noHak: string;
  luas: string;
  nib: string;
  dasarPerolehan: string;
  penggunaan: string;
  tahunKuasai: string;
  perolehDari: string;
  batasU: string;
  batasT: string;
  batasS: string;
  batasB: string;
  saksi1: string;
  saksi2: string;
  tanggal: string;
  namaBH: string;
  jabatan: string;
  npwp: string;
  pihakLain: string;
  noDokPendukung: string;
  jenisHak: string;
  // Kolom kontekstual surat pendamping & identitas bebas tabrakan alias
  ttl: string;
  kewarganegaraan: string;
  email: string;
  noAhu: string;
  aktaBh: string;
  nipKarpeg: string;
  rencanaPenggunaan: string;
  kbli: string;
  noPbt: string;
  tglPbt: string;
  unitLantaiHmsrs: string;
  luasDimohonRekonstruksi: string;
  pihak1Nik: string;
  pihak1Pekerjaan: string;
  pihak1Alamat: string;
  tglDokPendukung: string;
  kronologiPengaduan: string;
  noAiw: string;
  tglAiw: string;
  noSkNazhir: string;
  tglSkNazhir: string;
  nikWakif: string;
  alamatWakif: string;
  nazhirLama: string;
  noSkBwi: string;
  tglSkBwi: string;
  boNama: string;
  boNik: string;
  boAlamat: string;
  boKriteria: string;
  afiliasiNama: string;
  afiliasiAkta: string;
  afiliasiBidangUsaha: string;
  afiliasiTanah: string;
  pejabatHpl: string;
  jabatanHpl: string;
  noHpl: string;
  luasHplInduk: string;
  noPbtInduk: string;
  tglPbtInduk: string;
  nibInduk: string;
  noPpt: string;
  tglPpt: string;
  notarisPpt: string;
  kotaNotaris: string;
  namaPpat: string;
  noSkPpat: string;
  nilaiTransaksi: string;
  nominalBphtbBayar: string;
  kanalBphtb: string;
  tglBayarBphtb: string;
  tanggalLahir?: string;
  statusPerkawinan?: string;
  noKkprl?: string;
  noSuratKuasa?: string;
  tglSuratKuasa?: string;
  kuasaNama?: string;
  kuasaNik?: string;
  kuasaTtl?: string;
  kuasaPekerjaan?: string;
  kuasaAlamat?: string;
  kuasaHp?: string;
  kuasaHubungan?: string;
  kuasaDasarBH?: string;
  kuasaMasaBerlaku?: string;
  kuasaHakSubstitusi?: 'tanpa' | 'dengan';
  // Kolom kontekstual Keringanan PNBP Terutang (Permen ATR/BPN No. 13 Tahun 2026)
  pnbpBentukKeringanan?: string;
  pnbpKategoriWajibBayar?: string;
  pnbpSumberTagihan?: string;
  pnbpNominalTerutang?: string;
  pnbpNoSps?: string;
  pnbpTglJatuhTempo?: string;
  pnbpLayananTerkait?: string;
  pnbpDurasiBulan?: string;
  pnbpFrekuensiCicilan?: string;
  pnbpUraianKesulitan?: string;
}

export interface SketchPoint {
  x: number; // lon in geo mode, X(m) in local mode
  y: number; // lat in geo mode, Y(m) in local mode
}

export interface PinpointCoord {
  lat: number;
  lon: number;
}

export type SketchLabelScale = 'sm' | 'md' | 'lg';
export type SketchLabelOffset = 'compact' | 'auto' | 'far';

export interface SketchOptions {
  includeBasemap: boolean;
  showEdgeBoundaries: boolean;
  showSideLengths: boolean;
  showCoordTable: boolean;
  showVertexLabels?: boolean;
  labelScale?: SketchLabelScale;
  labelOffset?: SketchLabelOffset;
}

export type CoordinateCrs = 'auto' | 'wgs84' | 'tm3_512' | `tm3_${string}` | 'utm_51n' | 'local';

export interface DividedSubParcel {
  id: string;
  label: string;
  points: SketchPoint[];
  area: number;
  perim: number;
  color: string;
}

export interface GeorefMetadata {
  scaleMode: 'by_area' | 'by_edge' | 'by_map_scale';
  meterPerPixel: number;
  rotationDeg: number;
  flipX: boolean;
  anchorLat: number;
  anchorLon: number;
  appliedAt: string;
}

export interface SketchState {
  mode: SketchMode;
  scaleM: number;
  basemap: BasemapKey;
  points: SketchPoint[];
  pinpoint: PinpointCoord | null;
  edgeBoundaries: Record<number, string>;
  opts: SketchOptions;
  rasterDataUrl: string;
  subParcels?: DividedSubParcel[];
  source?: 'manual' | 'georef_trace';
  georefMeta?: GeorefMetadata | null;
}

export interface TakSnapshot {
  mode: string;
  transMode: string;
  petugas: number;
  hari: number;
  malam: number;
  inapMode: string;
  hotelCap: number;
  rapatOrang: number;
  transpor: number;
  uangHarian: number;
  penginapan: number;
  konsumsiRapat: number;
  total: number;
  diminta: number;
}

export interface AppState {
  activeServiceId: string;
  activeSubTab: PreviewSubTabId;
  activeCompanionKey: string;
  paperSize: PaperSize;
  schemeSelection: Record<string, string>;
  form: FormDataState;
  dynState: Record<string, boolean>;
  manualChecks: Record<string, boolean>;
  takSnapshot: TakSnapshot | null;
  sketch: SketchState;
}

export interface ServiceGroup {
  id: string;
  name: string;
}

export interface ServiceDef {
  id: string;
  group: string;
  name: string;
  sla: string;
  dasar: string;
  baseReqs: string[];
}

export interface SchemeToggle {
  key: string;
  label: string;
  note?: string;
  extraDocs?: string[];
}

export interface SchemeItem {
  id: string;
  label: string;
  sla?: string;
  extraDocs?: string[];
  toggles?: SchemeToggle[];
  note?: string;
  autoCompanions?: string[];
}

export interface ServiceSchemeDef {
  title: string;
  items: SchemeItem[];
}

export interface PnbpRule {
  label: string;
  mult: number;
  batas: string;
  syarat: string;
  maxM2: number | null;
}

export interface CompanionMeta {
  title: string;
  reg: string;
}

export interface AlertItem {
  level: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  text: string;
}

export interface ResolvedToggle {
  key: string;
  label: string;
  note: string;
}

export interface ResolvedServiceConfig {
  service: ServiceDef;
  sla: string;
  tujuanSurat: string;
  tujuanSuratHtml: string;
  outputBadge: string;
  scheme: SchemeItem | null;
  toggles: ResolvedToggle[];
  alerts: AlertItem[];
  requirements: string[];
}

export interface MapServiceProfile {
  label: string;
  tabPreset?: Partial<SketchOptions>;
  focusPin?: boolean;
}

export interface ToastItem {
  id: number;
  msg: string;
  type: 'info' | 'success' | 'warning' | 'danger';
}
