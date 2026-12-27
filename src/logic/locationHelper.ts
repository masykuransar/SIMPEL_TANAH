import type { FormDataState } from '../types';
import {
  findProvince,
  INDONESIA_CENTER,
  INDONESIA_ZOOM,
  isProvinceOnPulauJawa,
  type IndonesiaRegion,
} from '../data/indonesiaWilayah';

export interface LocationLabels {
  provinsi: string;
  kabKota: string;
  provinsiLabel: string;
  kabKotaLabel: string;
  provinsiUpper: string;
  kabKotaUpper: string;
  shortCity: string;
  kantahName: string;
  kantahShort: string;
  kanwilName: string;
  pemdaName: string;
  region: IndonesiaRegion | 'unknown';
  isPulauJawa: boolean;
  regionLabel: string;
  center: [number, number];
  zoom: number;
  sbmHotelCap: number;
  sbmUangHarianLuarKota: number;
  isSelected: boolean;
  displaySummary: string;
}

export function stripKabKotaPrefix(kabKota: string): string {
  return kabKota
    .replace(/^(Kota\s+Adm\.?\s+|Kabupaten\s+Adm\.?\s+|Kab\.?\s+Adm\.?\s+|Kota\s+|Kabupaten\s+|Kab\.?\s+)/i, '')
    .trim();
}

/**
 * Single source of truth untuk seluruh label wilayah/instansi di aplikasi Sahabat Tanah.
 * Menjaga dokumen, form, peta, dan kalkulator sinkron untuk seluruh Indonesia.
 */
export function resolveLocationLabels(
  form: Partial<Pick<FormDataState, 'provinsi' | 'kabKota' | 'kec' | 'kel'>>
): LocationLabels {
  const provinsi = String(form.provinsi || '').trim();
  const kabKota = String(form.kabKota || '').trim();
  const provEntry = findProvince(provinsi);

  const kabKotaLabel = kabKota || 'Kab./Kota ........................';
  const provinsiLabel = provinsi || '........................';
  const shortCity = kabKota ? stripKabKotaPrefix(kabKota) || kabKota : '........................';

  const region: IndonesiaRegion | 'unknown' = provEntry ? provEntry.region : 'unknown';
  const isPulauJawa = isProvinceOnPulauJawa(provinsi);
  const regionLabel =
    region === 'jawa_bali'
      ? 'Jawa-Bali'
      : region === 'luar_jawa_bali'
      ? 'Luar Jawa-Bali'
      : 'Seluruh Indonesia';

  const displayParts = [kabKota, provinsi].filter(Boolean);

  return {
    provinsi,
    kabKota,
    provinsiLabel,
    kabKotaLabel,
    provinsiUpper: provinsi ? provinsi.toUpperCase() : '........................',
    kabKotaUpper: kabKota ? kabKota.toUpperCase() : 'KAB./KOTA ........................',
    shortCity,
    kantahName: kabKota
      ? `Kantor Pertanahan ${kabKota}`
      : 'Kantor Pertanahan Kab./Kota ........................',
    kantahShort: kabKota ? `Kantah ${kabKota}` : 'Kantah Kab./Kota setempat',
    kanwilName: provinsi
      ? `Kantor Wilayah BPN Provinsi ${provinsi}`
      : 'Kantor Wilayah BPN Provinsi ........................',
    pemdaName: kabKota ? `Pemerintah ${kabKota}` : 'Pemerintah Daerah Kab./Kota setempat',
    region,
    isPulauJawa,
    regionLabel,
    center: provEntry ? provEntry.center : INDONESIA_CENTER,
    zoom: provEntry ? 11 : INDONESIA_ZOOM,
    sbmHotelCap: provEntry ? provEntry.sbmHotelCap : 750000,
    sbmUangHarianLuarKota: provEntry ? provEntry.sbmUangHarianLuarKota : 380000,
    isSelected: Boolean(provinsi || kabKota),
    displaySummary: displayParts.length > 0 ? displayParts.join(', ') : 'Seluruh Indonesia',
  };
}

/**
 * Mengganti frasa instansi/wilayah bawaan dengan label wilayah pilihan pengguna.
 * Aman dipakai karena hanya menyasar frasa kelembagaan/header, bukan nama jalan bebas.
 */
export function localizeInstitutionalText(
  text: string,
  loc: LocationLabels,
  escFn: (s: string) => string = (s) => s
): string {
  if (!text) return text;
  const kab = escFn(loc.kabKotaLabel);
  const prov = escFn(loc.provinsiLabel);
  const kabUp = escFn(loc.kabKotaUpper);
  const provUp = escFn(loc.provinsiUpper);
  const city = escFn(loc.shortCity);
  const kantah = escFn(loc.kantahName);
  const kantahShort = escFn(loc.kantahShort);
  const kanwil = escFn(loc.kanwilName);
  const pemda = escFn(loc.pemdaName);

  return text
    .replace(/KOTA BITUNG, PROVINSI SULAWESI UTARA/g, `${kabUp}, PROVINSI ${provUp}`)
    .replace(/Kota Bitung, Provinsi Sulawesi Utara/g, `${kab}, Provinsi ${prov}`)
    .replace(/Kota Bitung, Sulawesi Utara/g, `${kab}, ${prov}`)
    .replace(/Kantor Pertanahan Kota Bitung/g, kantah)
    .replace(/Kepala Kantah Kota Bitung/g, `Kepala ${kantahShort}`)
    .replace(/Kantah Kota Bitung/g, kantahShort)
    .replace(/Kantor Wilayah BPN Provinsi Sulawesi Utara/g, kanwil)
    .replace(/Kanwil BPN Prov\. Sulawesi Utara/g, kanwil)
    .replace(/Pemerintah Daerah Kota Bitung/g, pemda)
    .replace(/Pemerintah Kota Bitung/g, pemda)
    .replace(/Pemkot Bitung/g, pemda)
    .replace(/\(mis\.\s*KEK Bitung\)/gi, '(KEK/Kawasan Industri)')
    .replace(/mis\.\s*Pulau Lembeh\s*[—-]\s*/gi, 'Wilayah Kepulauan / ')
    .replace(/termasuk Pulau Lembeh/gi, 'termasuk pulau kecil lainnya')
    .replace(/relevan Pesisir\/Lembeh Bitung/gi, 'relevan wilayah pesisir/kepulauan')
    .replace(/Kabupaten\/Kota\s*:\s*Kota Bitung/g, `Kabupaten/Kota : ${kab}`)
    .replace(/Provinsi\s*:\s*Sulawesi Utara/g, `Provinsi : ${prov}`)
    .replace(/Kota Bitung/g, kab)
    .replace(/di – <strong>Bitung<\/strong>/g, `di – <strong>${city}</strong>`)
    .replace(/&nbsp;<strong>Bitung<\/strong>/g, `&nbsp;<strong>${city}</strong>`)
    .replace(/di Bitung(?=<|\s|,|\.)/g, `di ${city}`)
    .replace(/Bitung,\s*(?=[0-9$]|<\/|&|\.|[A-Z])/g, `${city}, `)
    .replace(/SIMPEL PERTANAHAN/g, 'Sahabat Tanah');
}
