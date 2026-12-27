import type { AppState, SketchPoint } from '../types';

const DATA_IMAGE = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;
const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);
const plain = (v: unknown): string => String(v ?? '').replace(/[<>"']/g, '');

const points = (list: unknown): SketchPoint[] =>
  Array.isArray(list)
    ? list
        .filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
        .map((p) => ({ x: Number(p.x), y: Number(p.y) }))
    : [];

/** Bersihkan state yang berasal dari luar (impor JSON / localStorage). */
export function sanitizeState(state: AppState): AppState {
  const sk = state.sketch;
  const form = Object.fromEntries(
    Object.entries(state.form).map(([k, v]) => [k, String(v ?? '')])
  ) as unknown as AppState['form'];

  const tak = state.takSnapshot;
  const takSnapshot = tak
    ? {
        ...tak,
        mode: plain(tak.mode),
        transMode: plain(tak.transMode),
        inapMode: plain(tak.inapMode),
        petugas: num(tak.petugas),
        hari: num(tak.hari),
        malam: num(tak.malam),
        hotelCap: num(tak.hotelCap),
        rapatOrang: num(tak.rapatOrang),
        transpor: num(tak.transpor),
        uangHarian: num(tak.uangHarian),
        penginapan: num(tak.penginapan),
        konsumsiRapat: num(tak.konsumsiRapat),
        total: num(tak.total),
        diminta: num(tak.diminta),
      }
    : null;

  return {
    ...state,
    form,
    takSnapshot,
    paperSize: state.paperSize === 'a4' ? 'a4' : 'f4',
    sketch: {
      ...sk,
      points: points(sk.points),
      rasterDataUrl: DATA_IMAGE.test(sk.rasterDataUrl || '') ? sk.rasterDataUrl : '',
      subParcels: (Array.isArray(sk.subParcels) ? sk.subParcels : []).map((s) => ({
        id: plain(s?.id),
        label: plain(s?.label),
        points: points(s?.points),
        area: num(s?.area),
        perim: num(s?.perim),
        color: HEX_COLOR.test(String(s?.color)) ? s.color : '#6d28d9',
      })),
    },
  };
}
