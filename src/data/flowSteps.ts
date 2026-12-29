import type { FlowStep } from '../types';

export interface FlowStepDef {
  step: FlowStep;
  /** Nama lengkap langkah untuk judul, navigasi lebar, dan pencarian cepat. */
  label: string;
  /** Nama pendek untuk header sempit, kartu ringkas, dan navigasi bawah. */
  shortLabel: string;
  /** Penjelasan satu baris untuk kartu alur pengajuan. */
  description: string;
  /** Keterangan singkat untuk hasil pencarian cepat. */
  hint: string;
}

/** Sumber tunggal definisi 4 langkah pengajuan Sahabat Tanah. */
export const FLOW_STEPS: readonly FlowStepDef[] = [
  {
    step: 1,
    label: 'Pilih Layanan',
    shortLabel: 'Layanan',
    description: 'Pilih layanan & skema',
    hint: 'Cari dan ganti layanan',
  },
  {
    step: 2,
    label: 'Isi Data',
    shortLabel: 'Data',
    description: 'Isi data pemohon & bidang',
    hint: 'Formulir data pemohon & bidang',
  },
  {
    step: 3,
    label: 'Cek Syarat',
    shortLabel: 'Syarat',
    description: 'Ceklis kelengkapan loket',
    hint: 'Ceklis kelengkapan loket',
  },
  {
    step: 4,
    label: 'Cetak Berkas',
    shortLabel: 'Cetak',
    description: 'Ekspor paket berkas resmi',
    hint: 'Pratinjau & ekspor dokumen',
  },
];

export const getFlowStepDef = (step: FlowStep): FlowStepDef =>
  FLOW_STEPS.find((item) => item.step === step) ?? FLOW_STEPS[0];
