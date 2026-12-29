declare module 'shpjs' {
  const shp: (input: ArrayBuffer | Uint8Array | { shp?: any; dbf?: any }) => Promise<any>;
  export default shp;
  export function parseShp(shp: any, prj?: any): any;
  export function parseDbf(dbf: any, cpg?: any): any;
}