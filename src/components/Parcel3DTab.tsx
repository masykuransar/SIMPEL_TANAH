import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Globe,
  Layers,
  Loader2,
  MapPin,
  Moon,
  Sparkles,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import type { AppState } from '../types';
import { formatAreaCompact, formatLengthCompact } from '../logic/geometry';
import {
  buildGroundTextureCanvas,
  extractParcel3DData,
  fetchOsmContext3D,
  GROUND_BASEMAP_OPTIONS,
  type GroundBasemapMode,
  type LocalPointXZ,
  type OsmContext3D,
} from '../logic/scene3d';
import {
  buildContourSegments3D,
  fetchTerrainGrid3D,
  sampleTerrainHeight,
  type TerrainGrid3D,
} from '../logic/elevation';
import { computeSetbackPolygonMetric, isConcavePolygon, polygonSignedArea } from '../logic/surveyTools';
import { triggerDownload } from '../logic/exporters';

interface Parcel3DTabProps {
  state: AppState;
  onOpen2DMap: () => void;
  onNotify?: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

type TimeOfDayMode = 'day' | 'sunset' | 'night';
type CameraPresetKey = 'overview' | 'focus' | 'topdown' | 'lowangle';

interface LabelAnchor3D {
  id: string;
  label: string;
  category: string;
  color: string;
  x: number;
  y: number;
  z: number;
  coordsText: string;
  metricText: string;
  desc: string;
  focusRadius: number;
}

interface SelectedInfo {
  category: string;
  title: string;
  desc: string;
  coords: string;
  metric: string;
}

function buildShapeFromXZ(pts: LocalPointXZ[]): THREE.Shape | null {
  if (pts.length < 3) return null;
  const shape = new THREE.Shape();
  // Map world (x, z) to shape (x, -z) so rotating mesh by -PI/2 around X yields world (x, height, z)
  shape.moveTo(pts[0].x, -pts[0].z);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i].x, -pts[i].z);
  }
  shape.closePath();
  return shape;
}

function isPointInPolyXZ(x: number, z: number, poly: LocalPointXZ[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersects = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function createRoadRibbonMesh(
  pts: LocalPointXZ[],
  widthM: number,
  sampleY: (x: number, z: number) => number,
  mat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.4) continue;
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    const geo = new THREE.PlaneGeometry(len + widthM * 0.35, widthM);
    const seg = new THREE.Mesh(geo, mat);
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = -Math.atan2(dz, dx);
    seg.position.set(mx, sampleY(mx, mz) + 0.09, mz);
    seg.userData.anchorX = mx;
    seg.userData.anchorZ = mz;
    seg.receiveShadow = true;
    group.add(seg);
  }
  return group;
}

function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      });
    }
  });
}

export const Parcel3DTab: React.FC<Parcel3DTabProps> = ({
  state,
  onOpen2DMap,
  onNotify,
}) => {
  const [useDemoPreview, setUseDemoPreview] = useState(false);

  const parcelData = useMemo(
    () => extractParcel3DData(state, useDemoPreview),
    [state, useDemoPreview]
  );

  // If user actually plots points later, exit demo mode automatically
  useEffect(() => {
    if (useDemoPreview && (state.sketch.points.length >= 3 || state.sketch.pinpoint)) {
      setUseDemoPreview(false);
    }
  }, [useDemoPreview, state.sketch.points.length, state.sketch.pinpoint]);

  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayMode>('day');
  const [activePreset, setActivePreset] = useState<CameraPresetKey | null>('overview');
  const [basemapMode, setBasemapMode] = useState<GroundBasemapMode>('google_hybrid');
  const [basemapMenuOpen, setBasemapMenuOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );

  // Layer toggles
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showBuildings, setShowBuildings] = useState(true);
  const [showRoads, setShowRoads] = useState(true);
  const [showBoundaryWalls, setShowBoundaryWalls] = useState(true);
  const [showStrata, setShowStrata] = useState(false);
  const [showShadows, setShowShadows] = useState(true);

  // 3D Terrain & Topographic Contours
  const [showTerrain3D, setShowTerrain3D] = useState(true);
  const [showContours, setShowContours] = useState(true);
  const [terrainExag, setTerrainExag] = useState<number>(1.5);
  const [terrainGrid, setTerrainGrid] = useState<TerrainGrid3D | null>(null);
  const [terrainLoading, setTerrainLoading] = useState(false);

  // 3D GSB Setback & Building Massing Simulator
  const [showSimBuilding, setShowSimBuilding] = useState(false);
  const [simGsbM, setSimGsbM] = useState<number>(3);
  const [simFloors, setSimFloors] = useState<number>(2);
  const [simRoofStyle, setSimRoofStyle] = useState<'hip' | 'flat'>('hip');

  // Async loading status & WebGL fallback
  const [basemapLoading, setBasemapLoading] = useState(false);
  const [osmStatus, setOsmStatus] = useState<'idle' | 'loading' | 'ready' | 'empty'>('idle');
  const [osmBuildingCount, setOsmBuildingCount] = useState(0);
  const [webglError, setWebglError] = useState('');
  const [selectedInfo, setSelectedInfo] = useState<SelectedInfo | null>(null);

  const activeBasemapOption = useMemo(
    () =>
      GROUND_BASEMAP_OPTIONS.find((opt) => opt.id === basemapMode) ?? GROUND_BASEMAP_OPTIONS[0],
    [basemapMode]
  );

  const simGsbSummary = useMemo(() => {
    if (!parcelData || parcelData.vertices.length < 3) return null;
    const metricPts = parcelData.vertices.map((v) => ({ x: v.x, y: -v.z }));
    const totalArea = Math.abs(polygonSignedArea(metricPts));
    const isConcave = isConcavePolygon(metricPts);
    const setbacks = metricPts.map((_, idx) => (idx === 0 ? simGsbM : Math.min(simGsbM, 1.5)));
    const inset = computeSetbackPolygonMetric(metricPts, setbacks);
    const buildArea = inset.length >= 3 ? Math.abs(polygonSignedArea(inset)) : 0;
    const kdb = totalArea > 0 ? Math.min(100, (buildArea / totalArea) * 100) : 0;
    return { inset, buildArea, kdb, isConcave };
  }, [parcelData, simGsbM]);

  // Refs for Three.js scene and imperative updates
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const labelsHostRef = useRef<HTMLDivElement>(null);
  const basemapMenuRef = useRef<HTMLDivElement>(null);

  const readLatRef = useRef<HTMLSpanElement>(null);
  const readLonRef = useRef<HTMLSpanElement>(null);
  const readDistRef = useRef<HTMLSpanElement>(null);
  const readElevRef = useRef<HTMLSpanElement>(null);

  const sceneApiRef = useRef<{
    applyTime: (mode: TimeOfDayMode) => void;
    applyPreset: (preset: CameraPresetKey) => void;
    focusPoint: (x: number, y: number, z: number, radius: number) => void;
    setLayerVis: (layer: string, visible: boolean) => void;
    setShadows: (enabled: boolean) => void;
    setGroundTexture: (canvas: HTMLCanvasElement | null, mode: GroundBasemapMode) => void;
    setOsmContext: (ctx: OsmContext3D) => void;
    applyTerrain: (grid: TerrainGrid3D | null, enabled: boolean, exag: number, contoursOn: boolean) => void;
    applySimBuilding: (cfg: {
      enabled: boolean;
      gsbM: number;
      floors: number;
      roofStyle: 'hip' | 'flat';
    }) => void;
    applyStrata: (enabled: boolean) => void;
    getMaxTextureSize: () => number;
    capturePngBlob: () => Promise<Blob | null>;
  } | null>(null);

  const labelsVisibleRef = useRef(showLabels);
  labelsVisibleRef.current = showLabels;

  // Build interactive label anchors from parcel data
  const labelAnchors = useMemo<LabelAnchor3D[]>(() => {
    if (!parcelData) return [];
    const items: LabelAnchor3D[] = [];
    const baseRadius = Math.max(45, parcelData.parcelSpanM * 0.9);

    parcelData.vertices.forEach((v) => {
      const dist = Math.hypot(v.x, v.z);
      items.push({
        id: `v-${v.index}`,
        label: v.label,
        category: 'Patok Batas Bidang',
        color: '#f59e0b',
        x: v.x,
        y: 3.4,
        z: v.z,
        coordsText:
          v.lat !== null && v.lon !== null
            ? `${v.lat.toFixed(6)}, ${v.lon.toFixed(6)}`
            : `X ${v.x.toFixed(1)} m, Z ${v.z.toFixed(1)} m`,
        metricText: `${dist.toFixed(1)} m dari pusat`,
        desc: `Titik sudut patok batas ${v.label} hasil ploting bidang tanah pada skala 1:1 meter lokal.`,
        focusRadius: Math.max(28, baseRadius * 0.55),
      });
    });

    parcelData.edges.forEach((e) => {
      const nextIdx = (e.index + 1) % parcelData.vertices.length;
      const midCoords = parcelData.isGeo
        ? parcelData.projector.localToLatLon(e.midX, e.midZ)
        : null;
      items.push({
        id: `e-${e.index}`,
        label: `${formatLengthCompact(e.lengthM)} (${e.cardinal})`,
        category: `Sisi Batas ${e.cardinal}`,
        color: '#38bdf8',
        x: e.midX,
        y: 2.1,
        z: e.midZ,
        coordsText: midCoords
          ? `${midCoords.lat.toFixed(6)}, ${midCoords.lon.toFixed(6)}`
          : `Tengah sisi P${e.index + 1}–P${nextIdx + 1}`,
        metricText: formatLengthCompact(e.lengthM),
        desc: `Sisi batas P${e.index + 1} → P${nextIdx + 1} (${e.cardinal}): ${
          e.boundaryText || 'Belum diisi nama tetangga batas'
        }.`,
        focusRadius: Math.max(32, baseRadius * 0.65),
      });
    });

    parcelData.subParcels.forEach((sp) => {
      const spCoords = parcelData.isGeo
        ? parcelData.projector.localToLatLon(sp.centroid.x, sp.centroid.z)
        : null;
      items.push({
        id: `sp-${sp.id}`,
        label: `${sp.label} · ${formatAreaCompact(sp.areaM2)}`,
        category: 'Hasil Bagi Bidang',
        color: sp.color || '#34d399',
        x: sp.centroid.x,
        y: 3.8,
        z: sp.centroid.z,
        coordsText: spCoords
          ? `${spCoords.lat.toFixed(6)}, ${spCoords.lon.toFixed(6)}`
          : 'Koordinat Lokal',
        metricText: `${formatAreaCompact(sp.areaM2)} · K ${formatLengthCompact(sp.perimM)}`,
        desc: `Sub-bidang ${sp.label} hasil pemecahan / pemisahan bidang dengan luas ${formatAreaCompact(
          sp.areaM2
        )}.`,
        focusRadius: Math.max(36, baseRadius * 0.7),
      });
    });

    if (parcelData.pinpoint) {
      items.push({
        id: 'pinpoint',
        label: 'Pinpoint Lokasi',
        category: 'Penandaan Lokasi (Radius 10 m)',
        color: '#ef4444',
        x: parcelData.pinpoint.x,
        y: 7.5,
        z: parcelData.pinpoint.z,
        coordsText: `${parcelData.pinpoint.lat.toFixed(6)}, ${parcelData.pinpoint.lon.toFixed(6)}`,
        metricText: `ΔPusat ${Math.hypot(parcelData.pinpoint.x, parcelData.pinpoint.z).toFixed(1)} m`,
        desc: 'Titik Pinpoint bidang tanah dengan cincin toleransi radius 10 meter sesuai standar penandaan lokasi.',
        focusRadius: Math.max(35, baseRadius * 0.65),
      });
    }

    return items;
  }, [parcelData]);

  // Main Three.js WebGL Scene lifecycle
  useEffect(() => {
    if (!parcelData || !canvasHostRef.current || !labelsHostRef.current) return;

    const host = canvasHostRef.current;
    const labelsLayer = labelsHostRef.current;
    host.innerHTML = '';
    labelsLayer.innerHTML = '';
    setWebglError('');
    setSelectedInfo(null);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglError(
        'Browser atau perangkat ini tidak mendukung WebGL 3D. Anda tetap dapat menggunakan Peta 2D.'
      );
      return;
    }

    const initW = Math.max(300, host.clientWidth);
    const initH = Math.max(320, host.clientHeight);
    renderer.setSize(initW, initH);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = showShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9bd0f5);
    scene.fog = new THREE.Fog(
      0xb9dcf4,
      parcelData.groundSizeM * 0.72,
      parcelData.groundSizeM * 2.4
    );

    const camera = new THREE.PerspectiveCamera(46, initW / initH, 0.5, 4500);

    // Lighting (matches monas_3d_kit aesthetic)
    const hemiLight = new THREE.HemisphereLight(0xdff0ff, 0x3b4d36, 0.75);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5e0, 1.32);
    sunLight.position.set(180, 290, 150);
    sunLight.castShadow = showShadows;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 1400;
    const shadowHalf = Math.min(480, Math.max(160, parcelData.groundSizeM * 0.45));
    sunLight.shadow.camera.left = -shadowHalf;
    sunLight.shadow.camera.right = shadowHalf;
    sunLight.shadow.camera.top = shadowHalf;
    sunLight.shadow.camera.bottom = -shadowHalf;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.32);
    rimLight.position.set(-240, 120, -210);
    scene.add(rimLight);

    // Scene Layer Groups
    const groundGroup = new THREE.Group();
    const contourGroup = new THREE.Group();
    const parcelGroup = new THREE.Group();
    const boundaryWallsGroup = new THREE.Group();
    const simBuildingGroup = new THREE.Group();
    const osmBuildingsGroup = new THREE.Group();
    const osmRoadsGroup = new THREE.Group();
    const gridGroup = new THREE.Group();
    const strataGroup = new THREE.Group();
    scene.add(
      groundGroup,
      contourGroup,
      osmRoadsGroup,
      osmBuildingsGroup,
      parcelGroup,
      boundaryWallsGroup,
      simBuildingGroup,
      gridGroup,
      strataGroup
    );

    // Track materials that respond to Day / Sunset / Night
    const buildingMats: THREE.MeshStandardMaterial[] = [];
    const parcelGlowMats: THREE.MeshStandardMaterial[] = [];
    const simWindowMats: THREE.MeshStandardMaterial[] = [];

    // Active terrain state inside Three.js closure
    let currentTerrainGrid: TerrainGrid3D | null = null;
    let currentTerrainEnabled = false;
    let currentTerrainExag = 1;
    const terrainYAt = (x: number, z: number): number =>
      currentTerrainEnabled && currentTerrainGrid
        ? sampleTerrainHeight(currentTerrainGrid, x, z, currentTerrainExag)
        : 0;

    // Outer ambient base ground beyond textured tile square
    const outerPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(parcelData.groundSizeM * 3.6, parcelData.groundSizeM * 3.6),
      new THREE.MeshStandardMaterial({ color: 0x3b4754, roughness: 0.96, metalness: 0.0 })
    );
    outerPlane.rotation.x = -Math.PI / 2;
    outerPlane.position.y = -0.25;
    outerPlane.receiveShadow = true;
    groundGroup.add(outerPlane);

    // Main ground square (48×48 subdivided mesh supporting real 3D terrain relief + HD 2K texture)
    const groundGeo = new THREE.PlaneGeometry(parcelData.groundSizeM, parcelData.groundSizeM, 48, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x4f7f42,
      roughness: 0.92,
      metalness: 0.02,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = 0;
    groundMesh.receiveShadow = true;
    groundGroup.add(groundMesh);

    // Metric coordinate grid + Red North indicator cone
    const gridHelper = new THREE.GridHelper(
      parcelData.gridSizeM,
      parcelData.gridDivisions,
      0xfbbf24,
      0x94a3b8
    );
    gridHelper.position.y = 0.06;
    const gridMats = Array.isArray(gridHelper.material)
      ? gridHelper.material
      : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.34;
    });
    gridGroup.add(gridHelper);

    const northDist = Math.min(parcelData.groundSizeM * 0.44, Math.max(40, parcelData.parcelSpanM * 0.95));
    const northScale = Math.max(0.4, Math.min(1.3, parcelData.parcelSpanM / 90));
    const northCone = new THREE.Mesh(
      new THREE.ConeGeometry(5.5 * northScale, 15 * northScale, 4),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    northCone.rotation.x = -Math.PI / 2;
    northCone.position.set(0, 0.7, -northDist);
    gridGroup.add(northCone);

    // =========================================================================
    // BUILD 3D PARCEL, BOUNDARY WALLS, PATOK STAKES, SUB-PARCELS & PINPOINT
    // =========================================================================
    // References for per-vertex / per-anchor terrain draping
    let parcelFillMesh: THREE.Mesh | null = null;
    let parcelBottomLine: THREE.Line | null = null;
    let parcelTopLine: THREE.Line | null = null;
    let parcelWallHeight = 2.0;
    const parcelWallPlanes: Array<{ mesh: THREE.Mesh; mx: number; mz: number }> = [];
    const parcelStakeGroups: Array<{ group: THREE.Group; x: number; z: number }> = [];
    const subParcelGroups: Array<{
      mesh: THREE.Mesh;
      outline: THREE.Line;
      pts: LocalPointXZ[];
      baseY: number;
    }> = [];
    let pinGroupRef: { group: THREE.Group; x: number; z: number } | null = null;

    if (parcelData.vertices.length >= 3) {
      const mainShape = buildShapeFromXZ(parcelData.vertices);
      if (mainShape) {
        // Translucent base fill on parcel footprint
        const fillGeo = new THREE.ShapeGeometry(mainShape);
        const fillMat = new THREE.MeshStandardMaterial({
          color: parcelData.subParcels.length > 0 ? 0x0f766e : 0x10b981,
          transparent: true,
          opacity: parcelData.subParcels.length > 0 ? 0.14 : 0.32,
          roughness: 0.7,
          metalness: 0.05,
          side: THREE.DoubleSide,
        });
        const fillMesh = new THREE.Mesh(fillGeo, fillMat);
        fillMesh.rotation.x = -Math.PI / 2;
        fillMesh.position.y = 0.16;
        fillMesh.receiveShadow = true;
        parcelGroup.add(fillMesh);
        parcelFillMesh = fillMesh;

        // Crisp glowing cadastral outline at ground + wall top
        parcelWallHeight = Math.max(1.2, Math.min(3.5, parcelData.parcelSpanM * 0.028));
        const wallMat = new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xd97706,
          emissiveIntensity: 0.25,
          transparent: true,
          opacity: 0.42,
          roughness: 0.25,
          metalness: 0.2,
          side: THREE.DoubleSide,
        });
        parcelGlowMats.push(wallMat);

        const outlinePtsBottom: THREE.Vector3[] = [];
        const outlinePtsTop: THREE.Vector3[] = [];

        parcelData.vertices.forEach((v, idx) => {
          const next = parcelData.vertices[(idx + 1) % parcelData.vertices.length];
          outlinePtsBottom.push(new THREE.Vector3(v.x, 0.22, v.z));
          outlinePtsTop.push(new THREE.Vector3(v.x, parcelWallHeight + 0.16, v.z));

          const dx = next.x - v.x;
          const dz = next.z - v.z;
          const len = Math.hypot(dx, dz);
          if (len > 0.05) {
            const mx = (v.x + next.x) / 2;
            const mz = (v.z + next.z) / 2;
            const wallPlane = new THREE.Mesh(new THREE.PlaneGeometry(len, parcelWallHeight), wallMat);
            wallPlane.position.set(mx, parcelWallHeight / 2 + 0.16, mz);
            wallPlane.rotation.y = -Math.atan2(dz, dx);
            boundaryWallsGroup.add(wallPlane);
            parcelWallPlanes.push({ mesh: wallPlane, mx, mz });
          }
        });
        // Close loop
        outlinePtsBottom.push(outlinePtsBottom[0].clone());
        outlinePtsTop.push(outlinePtsTop[0].clone());

        parcelBottomLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(outlinePtsBottom),
          new THREE.LineBasicMaterial({ color: 0xfbbf24 })
        );
        parcelGroup.add(parcelBottomLine);

        parcelTopLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(outlinePtsTop),
          new THREE.LineBasicMaterial({ color: 0xfde68a })
        );
        boundaryWallsGroup.add(parcelTopLine);
      }

      // Corner Survey Boundary Stakes (Patok BPN)
      const stakeScale = Math.max(0.65, Math.min(1.8, parcelData.parcelSpanM / 55));
      const concreteMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.45,
        metalness: 0.05,
      });
      const capMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0xb45309,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.4,
      });
      parcelGlowMats.push(capMat);

      const postGeo = new THREE.BoxGeometry(0.55 * stakeScale, 1.9 * stakeScale, 0.55 * stakeScale);
      const capGeo = new THREE.BoxGeometry(0.68 * stakeScale, 0.35 * stakeScale, 0.68 * stakeScale);

      parcelData.vertices.forEach((v) => {
        const stake = new THREE.Group();
        const post = new THREE.Mesh(postGeo, concreteMat);
        post.position.y = 0.95 * stakeScale;
        post.castShadow = true;
        post.receiveShadow = true;
        stake.add(post);

        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 1.95 * stakeScale;
        cap.castShadow = true;
        stake.add(cap);

        stake.position.set(v.x, 0.08, v.z);
        parcelGroup.add(stake);
        parcelStakeGroups.push({ group: stake, x: v.x, z: v.z });
      });
    }

    // Divided Sub-Parcels (Hasil Bagi Bidang)
    parcelData.subParcels.forEach((sp, idx) => {
      const spShape = buildShapeFromXZ(sp.points);
      if (!spShape) return;
      const colorHex = new THREE.Color(sp.color || '#10b981');
      const spGeo = new THREE.ExtrudeGeometry(spShape, {
        depth: 0.48,
        bevelEnabled: false,
      });
      const spMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.52,
        roughness: 0.45,
        metalness: 0.1,
      });
      const baseY = 0.18 + idx * 0.01;
      const spMesh = new THREE.Mesh(spGeo, spMat);
      spMesh.rotation.x = -Math.PI / 2;
      spMesh.position.y = baseY;
      spMesh.castShadow = true;
      spMesh.receiveShadow = true;
      parcelGroup.add(spMesh);

      const edgePts = sp.points.map((p) => new THREE.Vector3(p.x, 0.72, p.z));
      edgePts.push(edgePts[0].clone());
      const spOutline = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(edgePts),
        new THREE.LineBasicMaterial({ color: 0xffffff })
      );
      parcelGroup.add(spOutline);
      subParcelGroups.push({ mesh: spMesh, outline: spOutline, pts: sp.points, baseY });
    });

    // Pinpoint Beacon + 10-Meter Radius Ring
    let pinOrb: THREE.Mesh | null = null;
    if (parcelData.pinpoint) {
      const pinGroup = new THREE.Group();
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 5.2, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
      );
      stem.position.y = 2.6;
      stem.castShadow = true;
      pinGroup.add(stem);

      const orbMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.5,
        roughness: 0.2,
        metalness: 0.3,
      });
      parcelGlowMats.push(orbMat);
      pinOrb = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 14), orbMat);
      pinOrb.position.y = 5.6;
      pinOrb.castShadow = true;
      pinGroup.add(pinOrb);

      // 10m validation radius ring
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(9.6, 10.2, 48),
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.24;
      pinGroup.add(ring);

      pinGroup.position.set(parcelData.pinpoint.x, 0, parcelData.pinpoint.z);
      parcelGroup.add(pinGroup);
      pinGroupRef = { group: pinGroup, x: parcelData.pinpoint.x, z: parcelData.pinpoint.z };
    }

    // Apply initial layer visibility
    gridGroup.visible = showGrid;
    osmBuildingsGroup.visible = showBuildings;
    osmRoadsGroup.visible = showRoads;
    boundaryWallsGroup.visible = showBoundaryWalls;

    // =========================================================================
    // CAMERA CONTROLLER (Smooth Orbit / Pan / Pinch-Zoom scaled to parcel)
    // =========================================================================
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const baseDist = Math.max(52, parcelData.parcelSpanM * 1.95);
    const presets: Record<
      CameraPresetKey,
      { theta: number; phi: number; radius: number; target: [number, number, number] }
    > = {
      overview: { theta: 0.68, phi: 0.98, radius: baseDist, target: [0, 2, 0] },
      focus: { theta: 0.52, phi: 1.15, radius: Math.max(32, baseDist * 0.56), target: [0, 3, 0] },
      topdown: {
        theta: 0.001,
        phi: 0.05,
        radius: Math.max(65, parcelData.parcelSpanM * 2.25),
        target: [0, 0, 0],
      },
      lowangle: { theta: 1.25, phi: 1.38, radius: Math.max(38, baseDist * 0.72), target: [0, 4, 0] },
    };

    const camState = {
      theta: presets.overview.theta,
      phi: presets.overview.phi,
      radius: presets.overview.radius,
      target: new THREE.Vector3(0, 2, 0),
      goalTheta: presets.overview.theta,
      goalPhi: presets.overview.phi,
      goalRadius: presets.overview.radius,
      goalTarget: new THREE.Vector3(0, 2, 0),
    };

    const minRadius = Math.max(14, parcelData.parcelSpanM * 0.22);
    const maxRadius = Math.max(480, parcelData.groundSizeM * 1.55);

    const applyCameraImmediate = () => {
      const sinPhi = Math.sin(camState.phi);
      camera.position.set(
        camState.target.x + camState.radius * sinPhi * Math.sin(camState.theta),
        camState.target.y + camState.radius * Math.cos(camState.phi),
        camState.target.z + camState.radius * sinPhi * Math.cos(camState.theta)
      );
      camera.lookAt(camState.target);
    };
    applyCameraImmediate();

    // Cached viewport dimensions updated only by ResizeObserver (avoids layout thrashing in rAF)
    let viewW = Math.max(280, host.clientWidth);
    let viewH = Math.max(300, host.clientHeight);

    // Pointer & Touch controls
    let isDragging = false;
    let isPanning = false;
    let lastX = 0;
    let lastY = 0;
    let pinchStartDist = 0;
    let pinchStartRadius = camState.goalRadius;
    let lastReadoutTs = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();

    const updateReadout = (clientX: number, clientY: number) => {
      const now = performance.now();
      if (now - lastReadoutTs < 40) return;
      lastReadoutTs = now;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects([groundMesh, outerPlane]);
      if (hits.length > 0) {
        const pt = hits[0].point;
        const dist = Math.hypot(pt.x, pt.z);
        if (parcelData.isGeo) {
          const { lat, lon } = parcelData.projector.localToLatLon(pt.x, pt.z);
          if (readLatRef.current) readLatRef.current.textContent = lat.toFixed(6);
          if (readLonRef.current) readLonRef.current.textContent = lon.toFixed(6);
        } else {
          if (readLatRef.current) readLatRef.current.textContent = `${(-pt.z).toFixed(1)} m`;
          if (readLonRef.current) readLonRef.current.textContent = `${pt.x.toFixed(1)} m`;
        }
        if (readDistRef.current) readDistRef.current.textContent = `${dist.toFixed(1)} m`;
        if (readElevRef.current) {
          if (currentTerrainGrid) {
            const absElev =
              currentTerrainGrid.originElevationM +
              sampleTerrainHeight(currentTerrainGrid, pt.x, pt.z, 1);
            readElevRef.current.textContent = `${absElev.toFixed(0)} mdpl`;
          } else {
            readElevRef.current.textContent = '-';
          }
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest('[data-3d-label="true"]')) return;
      isDragging = true;
      isPanning = e.button === 2 || e.shiftKey;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.target === renderer.domElement) {
        updateReadout(e.clientX, e.clientY);
      }
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      if (isPanning) {
        const panSpeed = camState.goalRadius * 0.0014;
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        const right = new THREE.Vector3()
          .crossVectors(forward, new THREE.Vector3(0, 1, 0))
          .normalize();
        camState.goalTarget.addScaledVector(right, -dx * panSpeed);
        camState.goalTarget.addScaledVector(forward, dy * panSpeed);
      } else {
        camState.goalTheta -= dx * 0.0065;
        camState.goalPhi = Math.max(0.05, Math.min(1.5, camState.goalPhi - dy * 0.006));
      }
    };

    const onPointerUp = () => {
      isDragging = false;
      isPanning = false;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      camState.goalRadius = Math.max(
        minRadius,
        Math.min(maxRadius, camState.goalRadius * factor)
      );
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        isDragging = false;
        pinchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        pinchStartRadius = camState.goalRadius;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDist > 0) {
        const dNow = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const ratio = pinchStartDist / Math.max(10, dNow);
        camState.goalRadius = Math.max(
          minRadius,
          Math.min(maxRadius, pinchStartRadius * ratio)
        );
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStartDist = 0;
      }
    };

    host.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    host.addEventListener('contextmenu', onContextMenu);
    host.addEventListener('wheel', onWheel, { passive: false });
    host.addEventListener('touchstart', onTouchStart, { passive: true });
    host.addEventListener('touchmove', onTouchMove, { passive: true });
    host.addEventListener('touchend', onTouchEnd, { passive: true });
    host.addEventListener('touchcancel', onTouchEnd, { passive: true });

    // =========================================================================
    // FLOATING 2D-PROJECTED HTML LABELS
    // =========================================================================
    const labelNodes: Array<{ el: HTMLButtonElement; pos: THREE.Vector3; baseY: number }> = [];
    labelAnchors.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset['3dLabel'] = 'true';
      btn.className =
        'absolute -translate-x-1/2 -translate-y-full pointer-events-auto cursor-pointer whitespace-nowrap rounded-full border border-slate-400/30 bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md transition-transform hover:scale-105 flex items-center gap-1.5';
      const dot = document.createElement('span');
      dot.className = 'inline-block h-2 w-2 shrink-0 rounded-full';
      dot.style.backgroundColor = item.color;
      dot.style.boxShadow = `0 0 8px ${item.color}`;
      const text = document.createElement('span');
      text.textContent = item.label;
      btn.appendChild(dot);
      btn.appendChild(text);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const ty = terrainYAt(item.x, item.z);
        camState.goalTarget.set(item.x, ty + Math.min(item.y, 4), item.z);
        camState.goalRadius = item.focusRadius;
        camState.goalPhi = 1.08;
        setActivePreset(null);
        setSelectedInfo({
          category: item.category,
          title: item.label,
          desc: item.desc,
          coords: item.coordsText,
          metric: item.metricText,
        });
      });
      labelsLayer.appendChild(btn);
      labelNodes.push({ el: btn, pos: new THREE.Vector3(item.x, item.y, item.z), baseY: item.y });
    });

    const tmpVec = new THREE.Vector3();
    const updateLabels = () => {
      if (!labelsVisibleRef.current) {
        labelsLayer.style.display = 'none';
        return;
      }
      labelsLayer.style.display = 'block';
      for (const { el, pos } of labelNodes) {
        tmpVec.copy(pos).project(camera);
        if (tmpVec.z > 1 || tmpVec.x < -1.08 || tmpVec.x > 1.08 || tmpVec.y < -1.08 || tmpVec.y > 1.08) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          el.tabIndex = -1;
          el.setAttribute('aria-hidden', 'true');
        } else {
          el.style.left = `${(tmpVec.x * 0.5 + 0.5) * viewW}px`;
          el.style.top = `${(-tmpVec.y * 0.5 + 0.5) * viewH}px`;
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
          el.tabIndex = 0;
          el.removeAttribute('aria-hidden');
        }
      }
    };

    // =========================================================================
    // IMPERATIVE SCENE API (Time of Day, Presets, Layers, Ground Texture, OSM)
    // =========================================================================
    let currentTimeMode: TimeOfDayMode = timeOfDay;

    const applyTime = (mode: TimeOfDayMode) => {
      currentTimeMode = mode;
      if (mode === 'day') {
        (scene.background as THREE.Color).setHex(0x9bd0f5);
        if (scene.fog) scene.fog.color.setHex(0xb9dcf4);
        hemiLight.color.setHex(0xdff0ff);
        hemiLight.groundColor.setHex(0x3b4d36);
        hemiLight.intensity = 0.75;
        sunLight.color.setHex(0xfff5e0);
        sunLight.intensity = 1.32;
        sunLight.position.set(180, 290, 150);
        rimLight.intensity = 0.32;
        buildingMats.forEach((m) => (m.emissiveIntensity = 0.03));
        simWindowMats.forEach((m) => (m.emissiveIntensity = 0.04));
        parcelGlowMats.forEach((m) => (m.emissiveIntensity = 0.28));
        renderer.toneMappingExposure = 1.04;
      } else if (mode === 'sunset') {
        (scene.background as THREE.Color).setHex(0xd97757);
        if (scene.fog) scene.fog.color.setHex(0xc96b59);
        hemiLight.color.setHex(0xfde68a);
        hemiLight.groundColor.setHex(0x312e81);
        hemiLight.intensity = 0.58;
        sunLight.color.setHex(0xff9e5e);
        sunLight.intensity = 1.48;
        sunLight.position.set(-280, 95, 140);
        rimLight.intensity = 0.28;
        buildingMats.forEach((m) => (m.emissiveIntensity = 0.24));
        simWindowMats.forEach((m) => (m.emissiveIntensity = 0.4));
        parcelGlowMats.forEach((m) => (m.emissiveIntensity = 0.65));
        renderer.toneMappingExposure = 1.0;
      } else {
        (scene.background as THREE.Color).setHex(0x0b1222);
        if (scene.fog) scene.fog.color.setHex(0x0f172a);
        hemiLight.color.setHex(0x334155);
        hemiLight.groundColor.setHex(0x0f172a);
        hemiLight.intensity = 0.42;
        sunLight.color.setHex(0x93c5fd);
        sunLight.intensity = 0.48;
        sunLight.position.set(-160, 240, -190);
        rimLight.intensity = 0.28;
        buildingMats.forEach((m) => (m.emissiveIntensity = 0.46));
        simWindowMats.forEach((m) => (m.emissiveIntensity = 0.85));
        parcelGlowMats.forEach((m) => (m.emissiveIntensity = 1.15));
        renderer.toneMappingExposure = 1.14;
      }
    };
    applyTime(currentTimeMode);

    const setGroundTexture = (canvas: HTMLCanvasElement | null, mode: GroundBasemapMode) => {
      if (groundMat.map) {
        groundMat.map.dispose();
        groundMat.map = null;
      }
      if (canvas && mode !== 'schematic') {
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        groundMat.map = tex;
        const isBrightMap =
          mode === 'google_street' || mode === 'google_terrain' || mode === 'osm';
        groundMat.color.setHex(isBrightMap ? 0xeef2f6 : 0xffffff);
      } else {
        groundMat.color.setHex(0x4f7f42);
      }
      groundMat.needsUpdate = true;
    };

    const seatOsmOnTerrain = () => {
      osmBuildingsGroup.children.forEach((child) => {
        const ax = typeof child.userData.anchorX === 'number' ? child.userData.anchorX : 0;
        const az = typeof child.userData.anchorZ === 'number' ? child.userData.anchorZ : 0;
        child.position.y = terrainYAt(ax, az) + 0.04;
      });
      osmRoadsGroup.children.forEach((roadGroup) => {
        roadGroup.children.forEach((seg) => {
          const ax = typeof seg.userData.anchorX === 'number' ? seg.userData.anchorX : 0;
          const az = typeof seg.userData.anchorZ === 'number' ? seg.userData.anchorZ : 0;
          seg.position.y = terrainYAt(ax, az) + 0.09;
        });
      });
    };

    const setOsmContext = (ctx: OsmContext3D) => {
      // Clear previous OSM geometry
      while (osmBuildingsGroup.children.length > 0) {
        const c = osmBuildingsGroup.children.pop()!;
        disposeObjectTree(c);
      }
      while (osmRoadsGroup.children.length > 0) {
        const c = osmRoadsGroup.children.pop()!;
        disposeObjectTree(c);
      }
      buildingMats.length = 0;

      // Extrude real OSM building footprints
      const buildingPalette = [0xcbd5e1, 0xe2e8f0, 0x94a3b8, 0xb8c4d4, 0xd6d3cd];
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 });

      ctx.buildings.forEach((b, idx) => {
        const shape = buildShapeFromXZ(b.points);
        if (!shape) return;
        const bodyMat = new THREE.MeshStandardMaterial({
          color: b.isLandmark ? 0xf1f5f9 : buildingPalette[idx % buildingPalette.length],
          emissive: 0xfbbf24,
          emissiveIntensity:
            currentTimeMode === 'night' ? 0.46 : currentTimeMode === 'sunset' ? 0.24 : 0.03,
          roughness: 0.48,
          metalness: 0.12,
        });
        buildingMats.push(bodyMat);

        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: b.heightM,
          bevelEnabled: false,
        });
        const mesh = new THREE.Mesh(geo, [roofMat, bodyMat]);
        const bx = b.points.reduce((a, p) => a + p.x, 0) / b.points.length;
        const bz = b.points.reduce((a, p) => a + p.z, 0) / b.points.length;
        mesh.userData.anchorX = bx;
        mesh.userData.anchorZ = bz;
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = terrainYAt(bx, bz) + 0.04;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        osmBuildingsGroup.add(mesh);
      });

      // Real OSM road ribbons draped per segment
      const roadMat = new THREE.MeshStandardMaterial({
        color: 0x2b323c,
        roughness: 0.9,
        metalness: 0.02,
        transparent: true,
        opacity: 0.72,
      });
      ctx.roads.forEach((r) => {
        const rg = createRoadRibbonMesh(r.points, r.widthM, terrainYAt, roadMat);
        osmRoadsGroup.add(rg);
      });

      seatOsmOnTerrain();
    };

    // Track simulated house anchor + GSB line for terrain re-draping
    let simHouseAnchor: { group: THREE.Group; cx: number; cz: number } | null = null;
    let simGsbMeshRef: { mesh: THREE.Mesh; pts: LocalPointXZ[] } | null = null;
    let simGsbLineRef: { line: THREE.Line; pts: LocalPointXZ[] } | null = null;

    const drapeSimBuildingOnTerrain = () => {
      if (simHouseAnchor) {
        simHouseAnchor.group.position.y =
          terrainYAt(simHouseAnchor.cx, simHouseAnchor.cz) + 0.16;
      }
      if (simGsbMeshRef) {
        const maxCornerY = simGsbMeshRef.pts.reduce(
          (acc, p) => Math.max(acc, terrainYAt(p.x, p.z)),
          -Infinity
        );
        simGsbMeshRef.mesh.position.y = (Number.isFinite(maxCornerY) ? maxCornerY : 0) + 0.21;
      }
      if (simGsbLineRef) {
        const pos = simGsbLineRef.line.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const pt = simGsbLineRef.pts[i % simGsbLineRef.pts.length];
          pos.setY(i, terrainYAt(pt.x, pt.z) + 0.28);
        }
        pos.needsUpdate = true;
      }
    };

    // Real 3D Terrain Mesh Deformation + Per-Vertex Parcel, Stake, Wall, OSM & Label Draping
    const applyTerrain = (
      grid: TerrainGrid3D | null,
      enabled: boolean,
      exag: number,
      contoursOn: boolean
    ) => {
      currentTerrainGrid = grid;
      currentTerrainEnabled = enabled && Boolean(grid);
      currentTerrainExag = exag;

      const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
      let minY = 0;
      for (let i = 0; i < posAttr.count; i++) {
        const wx = posAttr.getX(i);
        const wz = -posAttr.getY(i);
        const h = terrainYAt(wx, wz);
        if (h < minY) minY = h;
        posAttr.setZ(i, h);
      }
      posAttr.needsUpdate = true;
      groundGeo.computeVertexNormals();
      groundGeo.computeBoundingSphere();

      outerPlane.position.y = minY - 0.6;
      gridHelper.position.y = terrainYAt(0, 0) + 0.08;
      northCone.position.y = terrainYAt(0, -northDist) + 0.8;

      // Drape parcel outline, boundary walls, fill, stakes, sub-parcels, and pinpoint onto real slope
      if (parcelData.vertices.length >= 3) {
        let maxVertY = -Infinity;
        for (const v of parcelData.vertices) {
          const vy = terrainYAt(v.x, v.z);
          if (vy > maxVertY) maxVertY = vy;
        }
        if (parcelFillMesh) {
          parcelFillMesh.position.y = (Number.isFinite(maxVertY) ? maxVertY : 0) + 0.16;
        }
        if (parcelBottomLine) {
          const bPos = parcelBottomLine.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < bPos.count; i++) {
            const v = parcelData.vertices[i % parcelData.vertices.length];
            bPos.setY(i, terrainYAt(v.x, v.z) + 0.24);
          }
          bPos.needsUpdate = true;
        }
        if (parcelTopLine) {
          const tPos = parcelTopLine.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < tPos.count; i++) {
            const v = parcelData.vertices[i % parcelData.vertices.length];
            tPos.setY(i, terrainYAt(v.x, v.z) + parcelWallHeight + 0.18);
          }
          tPos.needsUpdate = true;
        }
        for (const wp of parcelWallPlanes) {
          wp.mesh.position.y = terrainYAt(wp.mx, wp.mz) + parcelWallHeight / 2 + 0.16;
        }
        for (const st of parcelStakeGroups) {
          st.group.position.y = terrainYAt(st.x, st.z) + 0.08;
        }
      }

      for (const sp of subParcelGroups) {
        const spMaxY = sp.pts.reduce((acc, p) => Math.max(acc, terrainYAt(p.x, p.z)), -Infinity);
        sp.mesh.position.y = (Number.isFinite(spMaxY) ? spMaxY : 0) + sp.baseY;
        const oPos = sp.outline.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < oPos.count; i++) {
          const pt = sp.pts[i % sp.pts.length];
          oPos.setY(i, terrainYAt(pt.x, pt.z) + 0.72);
        }
        oPos.needsUpdate = true;
      }

      if (pinGroupRef) {
        pinGroupRef.group.position.y = terrainYAt(pinGroupRef.x, pinGroupRef.z);
      }

      // Update floating 2D HTML label anchors to follow terrain slope
      for (const node of labelNodes) {
        node.pos.y = node.baseY + terrainYAt(node.pos.x, node.pos.z);
      }

      seatOsmOnTerrain();
      drapeSimBuildingOnTerrain();

      // Rebuild 3D Contour Lines draped across terrain
      while (contourGroup.children.length > 0) {
        const c = contourGroup.children.pop()!;
        disposeObjectTree(c);
      }
      if (currentTerrainEnabled && grid && contoursOn) {
        const segs = buildContourSegments3D(grid, exag);
        const minorPts: number[] = [];
        const majorPts: number[] = [];
        for (const s of segs) {
          const arr = s.isMajor ? majorPts : minorPts;
          arr.push(s.x1, s.y1, s.z1, s.x2, s.y2, s.z2);
        }
        if (minorPts.length > 0) {
          const gMinor = new THREE.BufferGeometry();
          gMinor.setAttribute('position', new THREE.Float32BufferAttribute(minorPts, 3));
          contourGroup.add(
            new THREE.LineSegments(
              gMinor,
              new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.45 })
            )
          );
        }
        if (majorPts.length > 0) {
          const gMajor = new THREE.BufferGeometry();
          gMajor.setAttribute('position', new THREE.Float32BufferAttribute(majorPts, 3));
          contourGroup.add(
            new THREE.LineSegments(
              gMajor,
              new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 })
            )
          );
        }
      }
    };

    // 3D GSB Setback Footprint + Composite Multi-Part Architectural Building Simulator
    const applySimBuilding = (cfg: {
      enabled: boolean;
      gsbM: number;
      floors: number;
      roofStyle: 'hip' | 'flat';
    }) => {
      while (simBuildingGroup.children.length > 0) {
        const c = simBuildingGroup.children.pop()!;
        disposeObjectTree(c);
      }
      simWindowMats.length = 0;
      simHouseAnchor = null;
      simGsbMeshRef = null;
      simGsbLineRef = null;

      if (!cfg.enabled || parcelData.vertices.length < 3) return;

      const metricPts = parcelData.vertices.map((v) => ({ x: v.x, y: -v.z }));
      const setbacks = metricPts.map((_, idx) =>
        idx === 0 ? Math.max(0, cfg.gsbM) : Math.min(Math.max(0, cfg.gsbM), 1.5)
      );
      const inset = computeSetbackPolygonMetric(metricPts, setbacks);
      if (inset.length < 3) return;

      const insetXZ: LocalPointXZ[] = inset.map((p) => ({ x: p.x, z: -p.y }));
      const gsbShape = buildShapeFromXZ(insetXZ);
      if (gsbShape) {
        // Translucent rose GSB setback zone + outline
        const gsbMesh = new THREE.Mesh(
          new THREE.ShapeGeometry(gsbShape),
          new THREE.MeshStandardMaterial({
            color: 0xf43f5e,
            transparent: true,
            opacity: 0.24,
            roughness: 0.8,
            side: THREE.DoubleSide,
          })
        );
        gsbMesh.rotation.x = -Math.PI / 2;
        gsbMesh.position.y = 0.21;
        simBuildingGroup.add(gsbMesh);
        simGsbMeshRef = { mesh: gsbMesh, pts: insetXZ };

        const gsbEdgePts = insetXZ.map((p) => new THREE.Vector3(p.x, terrainYAt(p.x, p.z) + 0.28, p.z));
        gsbEdgePts.push(gsbEdgePts[0].clone());
        const gsbLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(gsbEdgePts),
          new THREE.LineBasicMaterial({ color: 0xfb7185 })
        );
        simBuildingGroup.add(gsbLine);
        simGsbLineRef = { line: gsbLine, pts: insetXZ };
      }

      // Compute inscribed footprint strictly contained inside GSB polygon
      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      for (const p of insetXZ) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      const cx = insetXZ.reduce((a, p) => a + p.x, 0) / insetXZ.length;
      const cz = insetXZ.reduce((a, p) => a + p.z, 0) / insetXZ.length;
      let bW = Math.min(28, (maxX - minX) * 0.72);
      let bD = Math.min(28, (maxZ - minZ) * 0.72);

      // Shrink proportionally until all 4 house corners stay strictly inside the GSB setback polygon
      for (let iter = 0; iter < 12; iter++) {
        const hw = bW / 2;
        const hd = bD / 2;
        const allInside =
          isPointInPolyXZ(cx - hw, cz - hd, insetXZ) &&
          isPointInPolyXZ(cx + hw, cz - hd, insetXZ) &&
          isPointInPolyXZ(cx + hw, cz + hd, insetXZ) &&
          isPointInPolyXZ(cx - hw, cz + hd, insetXZ);
        if (allInside || Math.min(bW, bD) <= 2.2) break;
        bW *= 0.88;
        bD *= 0.88;
      }
      if (Math.min(bW, bD) < 2.0) {
        drapeSimBuildingOnTerrain();
        return;
      }

      const floorH = 3.2;
      const totalH = Math.max(1, Math.min(4, cfg.floors)) * floorH;

      const house = new THREE.Group();
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86, metalness: 0.05 });
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.58, metalness: 0.04 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.12 });
      const winMat = new THREE.MeshStandardMaterial({
        color: 0x1e3a5f,
        emissive: 0xf59e0b,
        emissiveIntensity:
          currentTimeMode === 'night' ? 0.85 : currentTimeMode === 'sunset' ? 0.4 : 0.04,
        roughness: 0.14,
        metalness: 0.55,
      });
      // Track strictly in simWindowMats (never mix with OSM buildingMats to avoid leaked references)
      simWindowMats.push(winMat);

      // 1. Concrete Foundation Plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.5, 0.55, bD + 0.5), plinthMat);
      plinth.position.y = 0.275;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      house.add(plinth);

      // 2. Floor-by-floor body + window ribbon + horizontal slab cornice
      for (let f = 0; f < cfg.floors; f++) {
        const baseY = 0.55 + f * floorH;
        const body = new THREE.Mesh(new THREE.BoxGeometry(bW, floorH - 0.16, bD), wallMat);
        body.position.y = baseY + (floorH - 0.16) / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        house.add(body);

        // Recessed glazed window band
        const winBand = new THREE.Mesh(
          new THREE.BoxGeometry(bW + 0.08, floorH * 0.42, bD * 0.72),
          winMat
        );
        winBand.position.y = baseY + floorH * 0.52;
        house.add(winBand);

        const winBandCross = new THREE.Mesh(
          new THREE.BoxGeometry(bW * 0.72, floorH * 0.42, bD + 0.08),
          winMat
        );
        winBandCross.position.y = baseY + floorH * 0.52;
        house.add(winBandCross);

        // Floor slab trim band
        const slab = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.36, 0.2, bD + 0.36), trimMat);
        slab.position.y = baseY + floorH - 0.06;
        slab.castShadow = true;
        house.add(slab);
      }

      // 3. Roof Assembly (Tropical Hip/Limasan or Modern Flat Parapet)
      const roofBaseY = 0.55 + totalH;
      if (cfg.roofStyle === 'hip') {
        const eaves = new THREE.Mesh(
          new THREE.BoxGeometry(bW + 1.2, 0.18, bD + 1.2),
          trimMat
        );
        eaves.position.y = roofBaseY + 0.09;
        eaves.castShadow = true;
        house.add(eaves);

        const roofH = Math.max(1.8, Math.min(4.2, Math.min(bW, bD) * 0.28));
        const roofGeo = new THREE.ConeGeometry(Math.hypot(bW + 1.1, bD + 1.1) * 0.5, roofH, 4);
        const roofMat = new THREE.MeshStandardMaterial({
          color: 0x9a3412,
          roughness: 0.68,
          metalness: 0.08,
        });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(
          (bW + 1.1) / (Math.hypot(bW + 1.1, bD + 1.1) * 0.707),
          1,
          (bD + 1.1) / (Math.hypot(bW + 1.1, bD + 1.1) * 0.707)
        );
        roof.position.y = roofBaseY + 0.18 + roofH / 2;
        roof.castShadow = true;
        roof.receiveShadow = true;
        house.add(roof);
      } else {
        // Modern flat roof parapet + dark membrane deck
        const parapet = new THREE.Mesh(
          new THREE.BoxGeometry(bW + 0.4, 0.75, bD + 0.4),
          trimMat
        );
        parapet.position.y = roofBaseY + 0.375;
        parapet.castShadow = true;
        house.add(parapet);

        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.6, bW - 0.4), 0.12, Math.max(0.6, bD - 0.4)),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 })
        );
        deck.position.y = roofBaseY + 0.72;
        house.add(deck);
      }

      house.position.set(cx, terrainYAt(cx, cz) + 0.16, cz);
      simBuildingGroup.add(house);
      simHouseAnchor = { group: house, cx, cz };
      drapeSimBuildingOnTerrain();
    };

    const applyStrata = (enabled: boolean) => {
      while (strataGroup.children.length > 0) {
        const c = strataGroup.children.pop()!;
        disposeObjectTree(c);
      }
      if (!enabled || parcelData.vertices.length < 3) return;
      const step = Math.max(2, Math.round(parcelData.parcelSpanM / 6));
      const size = parcelData.groundSizeM;
      const levels = 4;
      for (let i = 1; i <= levels; i++) {
        const y = i * step;
        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(size, size),
          new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.1, side: THREE.DoubleSide })
        );
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = y;
        strataGroup.add(plane);
      }
    };

    sceneApiRef.current = {
      applyTime,
      applyPreset: (key) => {
        const p = presets[key];
        if (!p) return;
        camState.goalTheta = p.theta;
        camState.goalPhi = p.phi;
        camState.goalRadius = p.radius;
        camState.goalTarget.set(p.target[0], p.target[1], p.target[2]);
      },
      focusPoint: (x, y, z, radius) => {
        camState.goalTarget.set(x, y, z);
        camState.goalRadius = radius;
      },
      setLayerVis: (layer, visible) => {
        if (layer === 'grid') gridGroup.visible = visible;
        if (layer === 'buildings') osmBuildingsGroup.visible = visible;
        if (layer === 'roads') osmRoadsGroup.visible = visible;
        if (layer === 'walls') boundaryWallsGroup.visible = visible;
      },
      setShadows: (enabled) => {
        renderer.shadowMap.enabled = enabled;
        sunLight.castShadow = enabled;
        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.material) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => (m.needsUpdate = true));
          }
        });
      },
      setGroundTexture,
      setOsmContext,
      applyTerrain,
      applySimBuilding,
      applyStrata,
      getMaxTextureSize: () => renderer.capabilities.maxTextureSize || 2048,
      capturePngBlob: () => {
        renderer.render(scene, camera);
        return new Promise<Blob | null>((resolve) =>
          renderer.domElement.toBlob((b) => resolve(b), 'image/png')
        );
      },
    };

    // Resize observer (updates cached viewW/viewH once per resize)
    const resizeObserver = new ResizeObserver(() => {
      viewW = Math.max(280, host.clientWidth);
      viewH = Math.max(300, host.clientHeight);
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();
      renderer.setSize(viewW, viewH);
    });
    resizeObserver.observe(host);

    // Animation loop (respects prefers-reduced-motion)
    let animId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      const lerp = prefersReducedMotion ? 1 : 0.09;
      camState.theta += (camState.goalTheta - camState.theta) * lerp;
      camState.phi += (camState.goalPhi - camState.phi) * lerp;
      camState.radius += (camState.goalRadius - camState.radius) * lerp;
      camState.target.lerp(camState.goalTarget, lerp);
      applyCameraImmediate();

      if (pinOrb) {
        pinOrb.position.y = prefersReducedMotion ? 5.6 : 5.6 + Math.sin(t * 2.6) * 0.45;
      }

      updateLabels();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      host.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      host.removeEventListener('contextmenu', onContextMenu);
      host.removeEventListener('wheel', onWheel);
      host.removeEventListener('touchstart', onTouchStart);
      host.removeEventListener('touchmove', onTouchMove);
      host.removeEventListener('touchend', onTouchEnd);
      host.removeEventListener('touchcancel', onTouchEnd);
      sceneApiRef.current = null;
      disposeObjectTree(scene);
      renderer.dispose();
      host.innerHTML = '';
      labelsLayer.innerHTML = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parcelData, labelAnchors]);

  // Sync Time of Day
  useEffect(() => {
    sceneApiRef.current?.applyTime(timeOfDay);
  }, [timeOfDay]);

  // Sync Layer Visibility & Shadows
  useEffect(() => {
    sceneApiRef.current?.setLayerVis('grid', showGrid);
  }, [showGrid]);
  useEffect(() => {
    sceneApiRef.current?.setLayerVis('buildings', showBuildings);
  }, [showBuildings]);
  useEffect(() => {
    sceneApiRef.current?.setLayerVis('roads', showRoads);
  }, [showRoads]);
  useEffect(() => {
    sceneApiRef.current?.setLayerVis('walls', showBoundaryWalls);
  }, [showBoundaryWalls]);
  useEffect(() => {
    sceneApiRef.current?.setShadows(showShadows);
  }, [showShadows]);

  // Fetch high-detail elevation grid (AWS Terrain Tiles Terrarium 25×25, fallback Open-Meteo 9×9)
  useEffect(() => {
    if (!parcelData || !parcelData.isGeo) {
      setTerrainGrid(null);
      setTerrainLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setTerrainLoading(true);
    void fetchTerrainGrid3D(
      parcelData.originLat,
      parcelData.originLon,
      parcelData.groundSizeM,
      ctrl.signal
    ).then((grid) => {
      if (ctrl.signal.aborted) return;
      setTerrainGrid(grid);
      setTerrainLoading(false);
    });
    return () => ctrl.abort();
  }, [parcelData]);

  // Apply 3D terrain relief & contours whenever grid, settings, or scene rebuilds
  useEffect(() => {
    sceneApiRef.current?.applyTerrain(terrainGrid, showTerrain3D, terrainExag, showContours);
  }, [terrainGrid, showTerrain3D, terrainExag, showContours, parcelData]);

  // Apply 3D GSB setback + simulated architectural building
  useEffect(() => {
    sceneApiRef.current?.applySimBuilding({
      enabled: showSimBuilding,
      gsbM: simGsbM,
      floors: simFloors,
      roofStyle: simRoofStyle,
    });
  }, [showSimBuilding, simGsbM, simFloors, simRoofStyle, parcelData]);

  useEffect(() => {
    sceneApiRef.current?.applyStrata(showStrata);
  }, [showStrata, parcelData]);

  // Close quick basemap menu on outside click or Escape key
  useEffect(() => {
    if (!basemapMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (basemapMenuRef.current && !basemapMenuRef.current.contains(e.target as Node)) {
        setBasemapMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBasemapMenuOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [basemapMenuOpen]);

  // Load HD Google / Esri / OSM ground texture whenever parcelData or basemapMode changes
  useEffect(() => {
    if (!parcelData) return;
    if (!parcelData.isGeo || basemapMode === 'schematic') {
      sceneApiRef.current?.setGroundTexture(null, 'schematic');
      setBasemapLoading(false);
      return;
    }

    const ctrl = new AbortController();
    setBasemapLoading(true);
    const maxTex = sceneApiRef.current?.getMaxTextureSize() ?? 2048;

    void buildGroundTextureCanvas(
      parcelData.originLat,
      parcelData.originLon,
      parcelData.groundSizeM,
      basemapMode,
      ctrl.signal,
      maxTex
    ).then((canvas) => {
      if (ctrl.signal.aborted) return;
      sceneApiRef.current?.setGroundTexture(canvas, basemapMode);
      setBasemapLoading(false);
    });

    return () => ctrl.abort();
  }, [parcelData, basemapMode]);

  // Load real OSM 3D buildings & roads around the plotted parcel (geo mode only)
  useEffect(() => {
    if (!parcelData || !parcelData.isGeo) {
      setOsmStatus('idle');
      setOsmBuildingCount(0);
      return;
    }

    const ctrl = new AbortController();
    setOsmStatus('loading');
    const radius = Math.min(280, Math.max(180, parcelData.parcelSpanM * 2.2));

    void fetchOsmContext3D(
      parcelData.originLat,
      parcelData.originLon,
      radius,
      ctrl.signal
    ).then((ctx) => {
      if (ctrl.signal.aborted) return;
      sceneApiRef.current?.setOsmContext(ctx);
      setOsmBuildingCount(ctx.buildings.length);
      setOsmStatus(ctx.source === 'overpass' ? 'ready' : 'empty');
    });

    return () => ctrl.abort();
  }, [parcelData]);

  const handleSelectPreset = useCallback((key: CameraPresetKey) => {
    setActivePreset(key);
    sceneApiRef.current?.applyPreset(key);
  }, []);

  const handleDownloadPng = useCallback(async () => {
    const blob = await sceneApiRef.current?.capturePngBlob();
    if (!blob) {
      onNotify?.('Kanvas 3D belum siap diunduh.', 'warning');
      return;
    }
    triggerDownload(blob, `visualisasi-3d-bidang-${Date.now()}.png`);
    onNotify?.('Gambar Visualisasi 3D (.png) berhasil diunduh.', 'success');
  }, [onNotify]);

  // Empty State when no parcel or pinpoint is plotted yet
  if (!parcelData) {
    return (
      <section
        aria-label="Visualisasi 3D Bidang"
        className="mx-auto max-w-2xl px-4 pt-8 pb-24 lg:pb-12"
      >
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm hc-card">
          <div className="flex items-start gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 hc-surface">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--action-primary)] text-[#f3d17c]">
              <Box className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                Visualisasi 3D Bidang Tanah
              </h1>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 hc-muted">
                Render otomatis hasil ploting bidang dari Peta 2D menjadi tampilan 3D interaktif
                berskala 1:1 lengkap dengan basemap Google HD, patok batas, dan bangunan sekitar (OSM).
              </p>
            </div>
          </div>

          <div className="space-y-4 p-5 text-sm text-slate-700">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 hc-card">
              <div className="font-semibold text-slate-900">
                Belum ada bidang tanah atau titik pinpoint yang diplot
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 hc-muted">
                Silakan plot minimal 3 titik sudut poligon (atau 1 titik Pinpoint) di menu{' '}
                <strong>Peta, Bagi Bidang &amp; Bhumi</strong> terlebih dahulu, lalu kembali ke
                sini untuk melihat lokasi Anda dalam 3D — atau buka pratinjau contoh 3D sekarang.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpen2DMap}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--action-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
              >
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buka Peta 2D &amp; Plot Bidang</span>
              </button>
              <button
                type="button"
                onClick={() => setUseDemoPreview(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 hc-card"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-[#9a6f14]" aria-hidden="true" />
                <span>Pratinjau Contoh 3D</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={viewportRef}
      aria-label="Visualisasi 3D Bidang"
      className="relative h-[calc(100dvh-168px)] min-h-[460px] w-full overflow-hidden bg-[#0f172a] select-none lg:h-[calc(100vh-112px)]"
    >
      {/* Three.js WebGL Canvas Mount */}
      <div
        ref={canvasHostRef}
        className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
      />

      {/* Floating 2D-Projected Labels */}
      <div
        ref={labelsHostRef}
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      />

      {/* WebGL Error Fallback */}
      {webglError && (
        <div
          role="alert"
          className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/90 p-6 text-center text-white"
        >
          <div className="max-w-md space-y-3 rounded-xl border border-slate-700 bg-slate-800 p-5">
            <div className="text-base font-bold">WebGL 3D Tidak Tersedia</div>
            <p className="text-xs leading-relaxed text-slate-300">{webglError}</p>
            <button
              type="button"
              onClick={onOpen2DMap}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-amber-400 px-4 text-sm font-bold text-slate-950"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>Kembali ke Peta 2D</span>
            </button>
          </div>
        </div>
      )}

      {/* Top HUD: Title Badge + Time of Day Toggle */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-wrap items-start justify-between gap-2">
        {/* Title & Parcel Metrics */}
        <div className="pointer-events-auto max-w-md rounded-2xl border border-slate-400/25 bg-slate-900/75 px-3.5 py-2.5 text-white shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
            <h1 className="truncate text-sm font-semibold tracking-tight sm:text-base">
              3D Bidang: {parcelData.title}
            </h1>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-300 sm:text-xs">
            {parcelData.subtitle}
            {parcelData.areaM2 > 0 && (
              <>
                {' '}
                ·{' '}
                <span className="font-mono-num font-semibold text-amber-300">
                  {formatAreaCompact(parcelData.areaM2)}
                </span>{' '}
                (K {formatLengthCompact(parcelData.perimM)})
              </>
            )}
          </p>
          {(basemapLoading || osmStatus === 'loading' || parcelData.sourceKind === 'demo_sample') && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
              {(basemapLoading || osmStatus === 'loading') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/90 px-2 py-0.5 text-sky-300">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  <span>
                    {basemapLoading
                      ? `Memuat ${activeBasemapOption.label}...`
                      : 'Memuat bangunan 3D OSM...'}
                  </span>
                </span>
              )}
              {parcelData.sourceKind === 'demo_sample' && (
                <button
                  type="button"
                  onClick={onOpen2DMap}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 font-semibold text-amber-300 hover:bg-amber-400/30"
                >
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  <span>Plot Lokasi Asli di Peta 2D</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Time of Day Toggle */}
        <div
          role="group"
          aria-label="Waktu pencahayaan 3D"
          className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-slate-400/25 bg-slate-900/75 p-1 shadow-xl backdrop-blur-md"
        >
          {(
            [
              { id: 'day', label: 'Siang', icon: Sun },
              { id: 'sunset', label: 'Senja', icon: Sunset },
              { id: 'night', label: 'Malam', icon: Moon },
            ] as Array<{
              id: TimeOfDayMode;
              label: string;
              icon: React.ComponentType<{ className?: string }>;
            }>
          ).map((item) => {
            const Icon = item.icon;
            const active = timeOfDay === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTimeOfDay(item.id)}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950 hc-active'
                    : 'text-slate-200 hover:bg-slate-700/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Collapsible Layer GIS Panel (div role="region" avoids hc-mode aside black-block override) */}
      <div
        role="region"
        aria-label="Panel Layer GIS 3D"
        className="pointer-events-none absolute top-32 right-3 bottom-40 z-20 flex flex-col items-end gap-2 sm:top-20 sm:bottom-20"
      >
        <button
          type="button"
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
          className="pointer-events-auto inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-400/25 bg-slate-900/80 px-3 text-xs font-semibold text-slate-100 shadow-lg backdrop-blur-md hover:bg-slate-800/90"
        >
          <Layers className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
          <span>Layer GIS</span>
          {panelOpen ? (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {panelOpen && (
          <div className="workspace-scroll pointer-events-auto flex max-h-full w-60 flex-col gap-2 overflow-y-auto rounded-2xl border border-slate-400/25 bg-slate-900/85 p-3 text-xs text-slate-200 shadow-xl backdrop-blur-md">
            {parcelData.isGeo && (
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span>Basemap Peta 3D</span>
                  {activeBasemapOption.hd && (
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                      HD 2K
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {GROUND_BASEMAP_OPTIONS.map((bm) => {
                    const active = basemapMode === bm.id;
                    return (
                      <button
                        key={bm.id}
                        type="button"
                        aria-pressed={active}
                        title={bm.description}
                        onClick={() => setBasemapMode(bm.id)}
                        className={`inline-flex min-h-[32px] items-center justify-between gap-1 rounded-lg px-2 text-left text-[11px] font-semibold transition-colors ${
                          bm.id === 'schematic' ? 'col-span-2 justify-center' : ''
                        } ${
                          active
                            ? 'bg-amber-400 text-slate-950 hc-active'
                            : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        <span className="truncate">{bm.shortLabel}</span>
                        {bm.hd && (
                          <span
                            className={`shrink-0 rounded px-1 py-0.2 text-[9px] font-bold ${
                              active
                                ? 'bg-slate-950/20 text-slate-950'
                                : 'bg-sky-500/20 text-sky-300'
                            }`}
                          >
                            HD
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Tampilan Spasial
            </div>

            <label className="flex cursor-pointer items-center justify-between hover:text-white">
              <span>Grid Koordinat</span>
              <input
                type="checkbox"
                checked={showGrid}
                onChange={(e) => setShowGrid(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-amber-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between hover:text-white">
              <span>Label Patok &amp; Sisi</span>
              <input
                type="checkbox"
                checked={showLabels}
                onChange={(e) => setShowLabels(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-amber-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between hover:text-white">
              <span>Dinding Batas 3D</span>
              <input
                type="checkbox"
                checked={showBoundaryWalls}
                onChange={(e) => setShowBoundaryWalls(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-amber-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between hover:text-white">
              <span>Strata Elevasi</span>
              <input
                type="checkbox"
                checked={showStrata}
                onChange={(e) => setShowStrata(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-amber-400"
              />
            </label>
            {parcelData.isGeo && (
              <>
                <label className="flex cursor-pointer items-center justify-between hover:text-white">
                  <span>
                    Bangunan OSM{osmBuildingCount > 0 ? ` (${osmBuildingCount})` : ''}
                  </span>
                  <input
                    type="checkbox"
                    checked={showBuildings}
                    onChange={(e) => setShowBuildings(e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-amber-400"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between hover:text-white">
                  <span>Jalan Sekitar</span>
                  <input
                    type="checkbox"
                    checked={showRoads}
                    onChange={(e) => setShowRoads(e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-amber-400"
                  />
                </label>
              </>
            )}
            {parcelData.isGeo && (
              <>
                <label className="flex cursor-pointer items-center justify-between hover:text-white">
                  <span>
                    Kontur 3D
                    {terrainGrid ? ` (${terrainGrid.originElevationM.toFixed(0)} mdpl)` : ''}
                  </span>
                  <input
                    type="checkbox"
                    checked={showTerrain3D}
                    onChange={(e) => setShowTerrain3D(e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-amber-400"
                  />
                </label>
                {showTerrain3D && (
                  <div className="space-y-1.5 rounded-lg bg-slate-800/70 p-2">
                    <label className="flex cursor-pointer items-center justify-between text-[11px] text-slate-300">
                      <span>Garis Kontur</span>
                      <input
                        type="checkbox"
                        checked={showContours}
                        onChange={(e) => setShowContours(e.target.checked)}
                        className="h-3.5 w-3.5 cursor-pointer accent-amber-400"
                      />
                    </label>
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Skala Elevasi</span>
                      <div className="flex gap-1">
                        {[1, 1.5, 2.5].map((ex) => (
                          <button
                            key={ex}
                            type="button"
                            aria-pressed={terrainExag === ex}
                            onClick={() => setTerrainExag(ex)}
                            className={`rounded px-1.5 py-0.5 font-mono-num font-bold ${
                              terrainExag === ex
                                ? 'bg-amber-400 text-slate-950 hc-active'
                                : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                            }`}
                          >
                            {ex}×
                          </button>
                        ))}
                      </div>
                    </div>
                    {terrainLoading && (
                      <div className="text-[10px] text-sky-300">Memuat elevasi AWS Terrarium...</div>
                    )}
                    {terrainGrid && (
                      <div className="space-y-0.5 text-[10px] text-slate-300">
                        <div className="font-mono-num">
                          ΔTinggi area: {terrainGrid.reliefM.toFixed(1)} m
                        </div>
                        <div className="text-[9px] text-slate-400">
                          Sumber:{' '}
                          {terrainGrid.source === 'aws_terrarium'
                            ? `AWS Terrarium (${terrainGrid.gridN}×${terrainGrid.gridN})`
                            : `Open-Meteo DEM (${terrainGrid.gridN}×${terrainGrid.gridN})`}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* 3D GSB Setback & Building Massing Simulator */}
            {parcelData.vertices.length >= 3 && (
              <div className="border-t border-slate-700/70 pt-2">
                <label className="flex cursor-pointer items-center justify-between font-semibold text-amber-200 hover:text-amber-100">
                  <span>Simulasi Bangunan &amp; GSB</span>
                  <input
                    type="checkbox"
                    checked={showSimBuilding}
                    onChange={(e) => setShowSimBuilding(e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-rose-400"
                  />
                </label>
                {showSimBuilding && (
                  <div className="mt-1.5 space-y-1.5 rounded-lg bg-slate-800/80 p-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="parcel3d-sim-gsb" className="text-slate-300">
                        GSB (m)
                      </label>
                      <input
                        id="parcel3d-sim-gsb"
                        name="simGsbM"
                        type="number"
                        min={0}
                        max={15}
                        step={0.5}
                        value={simGsbM}
                        aria-label="Jarak Garis Sempadan Bangunan dalam meter"
                        onChange={(e) => setSimGsbM(Math.max(0, Number(e.target.value) || 0))}
                        className="h-7 w-14 rounded border border-slate-600 bg-slate-900 px-1.5 text-right font-mono-num text-white"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-300">Lantai</span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4].map((fl) => (
                          <button
                            key={fl}
                            type="button"
                            aria-pressed={simFloors === fl}
                            onClick={() => setSimFloors(fl)}
                            className={`h-7 w-7 rounded font-mono-num text-[11px] font-bold ${
                              simFloors === fl
                                ? 'bg-amber-400 text-slate-950 hc-active'
                                : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                            }`}
                          >
                            {fl}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-300">Atap</span>
                      <div className="flex gap-1">
                        {(
                          [
                            { id: 'hip', label: 'Limasan' },
                            { id: 'flat', label: 'Datar' },
                          ] as const
                        ).map((rf) => (
                          <button
                            key={rf.id}
                            type="button"
                            aria-pressed={simRoofStyle === rf.id}
                            onClick={() => setSimRoofStyle(rf.id)}
                            className={`rounded px-2 py-1 text-[10px] font-bold ${
                              simRoofStyle === rf.id
                                ? 'bg-amber-400 text-slate-950 hc-active'
                                : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                            }`}
                          >
                            {rf.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {simGsbSummary && (
                      <div className="space-y-0.5 border-t border-slate-700 pt-1 font-mono-num text-[10px] text-rose-300">
                        <div>
                          Area Bangun: {formatAreaCompact(simGsbSummary.buildArea)} · KDB{' '}
                          {simGsbSummary.kdb.toFixed(0)}%
                        </div>
                        {simGsbSummary.isConcave && (
                          <div className="font-sans text-[10px] text-amber-300">
                            Catatan: bentuk bidang cekung (L/U), GSB indikatif.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-between hover:text-white">
              <span>Bayangan 3D</span>
              <input
                type="checkbox"
                checked={showShadows}
                onChange={(e) => setShowShadows(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-amber-400"
              />
            </label>

            <div className="mt-1 border-t border-slate-700/80 pt-2">
              <button
                type="button"
                onClick={onOpen2DMap}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-2.5 text-xs font-semibold text-amber-300 hover:bg-slate-700"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit Ploting di Peta 2D</span>
              </button>
            </div>

            <div className="text-[10px] leading-relaxed text-slate-400">
              Drag: Putar · Scroll/Pinch: Zoom · Klik kanan: Geser · Klik label untuk fokus.
            </div>
          </div>
        )}
      </div>

      {/* Selected Vertex / Edge / Sub-Parcel Info Card */}
      {selectedInfo && (
        <div className="pointer-events-auto absolute bottom-36 left-3 z-20 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-400/25 bg-slate-900/85 p-3.5 text-white shadow-xl backdrop-blur-md sm:bottom-20">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                {selectedInfo.category}
              </div>
              <h2 className="mt-0.5 text-sm font-semibold text-white">{selectedInfo.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedInfo(null)}
              aria-label="Tutup info"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{selectedInfo.desc}</p>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">Koordinat</div>
              <div className="font-mono-num truncate text-slate-100" title={selectedInfo.coords}>
                {selectedInfo.coords}
              </div>
            </div>
            <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">Dimensi / Jarak</div>
              <div className="font-mono-num truncate text-amber-300">{selectedInfo.metric}</div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom HUD: Camera Presets + Quick Basemap Switcher + Snapshot + Live Coordinate Readout */}
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-20 flex flex-col items-stretch justify-between gap-2 sm:flex-row sm:items-end">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {/* Quick Basemap Selector Popover (accessible even when Layer GIS drawer is closed) */}
          {parcelData.isGeo && (
            <div ref={basemapMenuRef} className="relative">
              {basemapMenuOpen && (
                <div
                  role="menu"
                  aria-label="Pilih Basemap 3D"
                  className="absolute bottom-[calc(100%+8px)] left-0 z-30 w-60 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-400/25 bg-slate-900/95 p-1.5 text-xs text-slate-100 shadow-2xl"
                >
                  <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Pilih Basemap 3D
                  </div>
                  <div className="space-y-0.5">
                    {GROUND_BASEMAP_OPTIONS.map((bm) => {
                      const active = basemapMode === bm.id;
                      return (
                        <button
                          key={bm.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            setBasemapMode(bm.id);
                            setBasemapMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${
                            active
                              ? 'bg-amber-400 font-bold text-slate-950 hc-active'
                              : 'text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate">{bm.shortLabel}</span>
                              {bm.hd && (
                                <span
                                  className={`rounded px-1 text-[9px] font-bold ${
                                    active
                                      ? 'bg-slate-950/20 text-slate-950'
                                      : 'bg-sky-500/20 text-sky-300'
                                  }`}
                                >
                                  HD
                                </span>
                              )}
                            </div>
                            <div
                              className={`truncate text-[10px] ${
                                active ? 'font-medium text-slate-900/80' : 'text-slate-400'
                              }`}
                            >
                              {bm.description}
                            </div>
                          </div>
                          {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setBasemapMenuOpen((v) => !v)}
                aria-expanded={basemapMenuOpen}
                aria-haspopup="menu"
                title="Ganti basemap peta 3D"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-slate-400/25 bg-slate-900/82 px-3 text-xs font-semibold text-white shadow-xl backdrop-blur-md hover:bg-slate-800/90"
              >
                <Globe className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span className="max-w-[120px] truncate">{activeBasemapOption.shortLabel}</span>
                {activeBasemapOption.hd && (
                  <span className="rounded bg-sky-500/25 px-1 py-0.5 text-[9px] font-bold text-sky-300">
                    HD
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform ${
                    basemapMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          )}

          {/* Camera Presets + PNG Capture */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-slate-400/25 bg-slate-900/78 p-1 shadow-xl backdrop-blur-md">
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'focus', label: 'Fokus Bidang' },
                { id: 'topdown', label: 'Top-Down GIS' },
                { id: 'lowangle', label: 'Sudut Rendah' },
              ] as Array<{ id: CameraPresetKey; label: string }>
            ).map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`min-h-[36px] whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-amber-400 text-slate-950 hc-active'
                      : 'text-slate-200 hover:bg-slate-700/60'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-slate-600/80" />
            <button
              type="button"
              onClick={() => void handleDownloadPng()}
              title="Simpan tampilan 3D sebagai gambar PNG"
              className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold text-emerald-300 hover:bg-slate-700/60"
            >
              <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>PNG</span>
            </button>
          </div>
        </div>

        {/* Live Coordinate Inspector */}
        <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border border-slate-400/25 bg-slate-900/78 px-3 py-2 font-mono-num text-[11px] text-white shadow-xl backdrop-blur-md sm:justify-start">
          <span className="inline-flex items-center gap-1 text-red-400" title="Panah merah mengarah ke Utara">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>U</span>
          </span>
          <div>
            <span className="text-slate-400">{parcelData.isGeo ? 'Lat:' : 'Y:'}</span>{' '}
            <span ref={readLatRef} className="text-emerald-300">
              {parcelData.isGeo ? parcelData.originLat.toFixed(6) : '0.0 m'}
            </span>
          </div>
          <div>
            <span className="text-slate-400">{parcelData.isGeo ? 'Lon:' : 'X:'}</span>{' '}
            <span ref={readLonRef} className="text-emerald-300">
              {parcelData.isGeo ? parcelData.originLon.toFixed(6) : '0.0 m'}
            </span>
          </div>
          <div className="hidden sm:block">
            <span className="text-slate-400">ΔPusat:</span>{' '}
            <span ref={readDistRef} className="text-amber-300">
              0.0 m
            </span>
          </div>
          {parcelData.isGeo && (
            <div className="hidden md:block">
              <span className="text-slate-400">Elev:</span>{' '}
              <span ref={readElevRef} className="text-sky-300">
                {terrainGrid ? `${terrainGrid.originElevationM.toFixed(0)} mdpl` : '-'}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default Parcel3DTab;
