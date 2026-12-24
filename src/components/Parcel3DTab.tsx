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

function createRoadRibbonMesh(
  pts: LocalPointXZ[],
  widthM: number,
  yPos: number,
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
    const geo = new THREE.PlaneGeometry(len + widthM * 0.35, widthM);
    const seg = new THREE.Mesh(geo, mat);
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = -Math.atan2(dz, dx);
    seg.position.set((a.x + b.x) / 2, yPos, (a.z + b.z) / 2);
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
  const [showShadows, setShowShadows] = useState(true);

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

  // Refs for Three.js scene and imperative updates
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const labelsHostRef = useRef<HTMLDivElement>(null);
  const basemapMenuRef = useRef<HTMLDivElement>(null);

  const readLatRef = useRef<HTMLSpanElement>(null);
  const readLonRef = useRef<HTMLSpanElement>(null);
  const readDistRef = useRef<HTMLSpanElement>(null);

  const sceneApiRef = useRef<{
    applyTime: (mode: TimeOfDayMode) => void;
    applyPreset: (preset: CameraPresetKey) => void;
    focusPoint: (x: number, y: number, z: number, radius: number) => void;
    setLayerVis: (layer: string, visible: boolean) => void;
    setShadows: (enabled: boolean) => void;
    setGroundTexture: (canvas: HTMLCanvasElement | null, mode: GroundBasemapMode) => void;
    setOsmContext: (ctx: OsmContext3D) => void;
    getMaxTextureSize: () => number;
    capturePng: () => string | null;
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
    const parcelGroup = new THREE.Group();
    const boundaryWallsGroup = new THREE.Group();
    const osmBuildingsGroup = new THREE.Group();
    const osmRoadsGroup = new THREE.Group();
    const gridGroup = new THREE.Group();
    scene.add(
      groundGroup,
      osmRoadsGroup,
      osmBuildingsGroup,
      parcelGroup,
      boundaryWallsGroup,
      gridGroup
    );

    // Track materials that respond to Day / Sunset / Night
    const buildingMats: THREE.MeshStandardMaterial[] = [];
    const parcelGlowMats: THREE.MeshStandardMaterial[] = [];

    // Outer ambient base ground beyond textured tile square
    const outerPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(parcelData.groundSizeM * 3.6, parcelData.groundSizeM * 3.6),
      new THREE.MeshStandardMaterial({ color: 0x3b4754, roughness: 0.96, metalness: 0.0 })
    );
    outerPlane.rotation.x = -Math.PI / 2;
    outerPlane.position.y = -0.25;
    outerPlane.receiveShadow = true;
    groundGroup.add(outerPlane);

    // Main ground square (receives satellite/OSM texture or schematic color)
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x4f7f42,
      roughness: 0.92,
      metalness: 0.02,
    });
    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(parcelData.groundSizeM, parcelData.groundSizeM),
      groundMat
    );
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

        // Crisp glowing cadastral outline at ground + wall top
        const wallHeight = Math.max(1.2, Math.min(3.5, parcelData.parcelSpanM * 0.028));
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
          outlinePtsTop.push(new THREE.Vector3(v.x, wallHeight + 0.16, v.z));

          const dx = next.x - v.x;
          const dz = next.z - v.z;
          const len = Math.hypot(dx, dz);
          if (len > 0.05) {
            const wallPlane = new THREE.Mesh(new THREE.PlaneGeometry(len, wallHeight), wallMat);
            wallPlane.position.set((v.x + next.x) / 2, wallHeight / 2 + 0.16, (v.z + next.z) / 2);
            wallPlane.rotation.y = -Math.atan2(dz, dx);
            boundaryWallsGroup.add(wallPlane);
          }
        });
        // Close loop
        outlinePtsBottom.push(outlinePtsBottom[0].clone());
        outlinePtsTop.push(outlinePtsTop[0].clone());

        const bottomLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(outlinePtsBottom),
          new THREE.LineBasicMaterial({ color: 0xfbbf24 })
        );
        parcelGroup.add(bottomLine);

        const topLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(outlinePtsTop),
          new THREE.LineBasicMaterial({ color: 0xfde68a })
        );
        boundaryWallsGroup.add(topLine);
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
      const spMesh = new THREE.Mesh(spGeo, spMat);
      spMesh.rotation.x = -Math.PI / 2;
      spMesh.position.y = 0.18 + idx * 0.01;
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
    }

    // Apply initial layer visibility
    gridGroup.visible = showGrid;
    osmBuildingsGroup.visible = showBuildings;
    osmRoadsGroup.visible = showRoads;
    boundaryWallsGroup.visible = showBoundaryWalls;

    // =========================================================================
    // CAMERA CONTROLLER (Smooth Orbit / Pan / Pinch-Zoom scaled to parcel)
    // =========================================================================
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

    // Pointer & Touch controls
    let isDragging = false;
    let isPanning = false;
    let lastX = 0;
    let lastY = 0;
    let pinchStartDist = 0;
    let pinchStartRadius = camState.goalRadius;

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();

    const updateReadout = (clientX: number, clientY: number) => {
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
      updateReadout(e.clientX, e.clientY);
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

    host.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    host.addEventListener('contextmenu', onContextMenu);
    host.addEventListener('wheel', onWheel, { passive: false });
    host.addEventListener('touchstart', onTouchStart, { passive: true });
    host.addEventListener('touchmove', onTouchMove, { passive: true });

    // =========================================================================
    // FLOATING 2D-PROJECTED HTML LABELS
    // =========================================================================
    const labelNodes: Array<{ el: HTMLButtonElement; pos: THREE.Vector3 }> = [];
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
        camState.goalTarget.set(item.x, Math.min(item.y, 4), item.z);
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
      labelNodes.push({ el: btn, pos: new THREE.Vector3(item.x, item.y, item.z) });
    });

    const tmpVec = new THREE.Vector3();
    const updateLabels = () => {
      if (!labelsVisibleRef.current) {
        labelsLayer.style.display = 'none';
        return;
      }
      labelsLayer.style.display = 'block';
      const w = host.clientWidth;
      const h = host.clientHeight;
      for (const { el, pos } of labelNodes) {
        tmpVec.copy(pos).project(camera);
        if (tmpVec.z > 1 || tmpVec.x < -1.08 || tmpVec.x > 1.08 || tmpVec.y < -1.08 || tmpVec.y > 1.08) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        } else {
          el.style.left = `${(tmpVec.x * 0.5 + 0.5) * w}px`;
          el.style.top = `${(-tmpVec.y * 0.5 + 0.5) * h}px`;
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
        }
      }
    };

    // =========================================================================
    // IMPERATIVE SCENE API (Time of Day, Presets, Layers, Ground Texture, OSM)
    // =========================================================================
    const applyTime = (mode: TimeOfDayMode) => {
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
        parcelGlowMats.forEach((m) => (m.emissiveIntensity = 1.15));
        renderer.toneMappingExposure = 1.14;
      }
    };
    applyTime(timeOfDay);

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
          emissiveIntensity: timeOfDay === 'night' ? 0.45 : timeOfDay === 'sunset' ? 0.22 : 0.03,
          roughness: 0.48,
          metalness: 0.12,
        });
        buildingMats.push(bodyMat);

        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: b.heightM,
          bevelEnabled: false,
        });
        const mesh = new THREE.Mesh(geo, [roofMat, bodyMat]);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.04;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        osmBuildingsGroup.add(mesh);
      });

      // Real OSM road ribbons
      const roadMat = new THREE.MeshStandardMaterial({
        color: 0x2b323c,
        roughness: 0.9,
        metalness: 0.02,
        transparent: true,
        opacity: 0.72,
      });
      ctx.roads.forEach((r) => {
        osmRoadsGroup.add(createRoadRibbonMesh(r.points, r.widthM, 0.09, roadMat));
      });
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
      getMaxTextureSize: () => renderer.capabilities.maxTextureSize || 2048,
      capturePng: () => {
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      },
    };

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(280, host.clientWidth);
      const h = Math.max(300, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    // Animation loop
    let animId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      const lerp = 0.09;
      camState.theta += (camState.goalTheta - camState.theta) * lerp;
      camState.phi += (camState.goalPhi - camState.phi) * lerp;
      camState.radius += (camState.goalRadius - camState.radius) * lerp;
      camState.target.lerp(camState.goalTarget, lerp);
      applyCameraImmediate();

      if (pinOrb) {
        pinOrb.position.y = 5.6 + Math.sin(t * 2.6) * 0.45;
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

  // Close quick basemap menu on outside click
  useEffect(() => {
    if (!basemapMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (basemapMenuRef.current && !basemapMenuRef.current.contains(e.target as Node)) {
        setBasemapMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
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

  const handleDownloadPng = useCallback(() => {
    const dataUrl = sceneApiRef.current?.capturePng();
    if (!dataUrl) {
      onNotify?.('Kanvas 3D belum siap diunduh.', 'warning');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `visualisasi-3d-bidang-${Date.now()}.png`;
    a.click();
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
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950'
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

      {/* Right Collapsible Layer GIS Panel */}
      <aside className="pointer-events-none absolute top-24 right-3 z-20 flex flex-col items-end gap-2 sm:top-20">
        <button
          type="button"
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
          className="pointer-events-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-400/25 bg-slate-900/80 px-3 text-xs font-semibold text-slate-100 shadow-lg backdrop-blur-md hover:bg-slate-800/90"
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
          <div className="pointer-events-auto flex w-60 flex-col gap-2 rounded-2xl border border-slate-400/25 bg-slate-900/85 p-3 text-xs text-slate-200 shadow-xl backdrop-blur-md">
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
                        className={`inline-flex min-h-[30px] items-center justify-between gap-1 rounded-lg px-2 text-left text-[11px] font-semibold transition-colors ${
                          bm.id === 'schematic' ? 'col-span-2 justify-center' : ''
                        } ${
                          active
                            ? 'bg-amber-400 text-slate-950'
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
                className="h-3.5 w-3.5 cursor-pointer accent-amber-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between hover:text-white">
              <span>Label Patok &amp; Sisi</span>
              <input
                type="checkbox"
                checked={showLabels}
                onChange={(e) => setShowLabels(e.target.checked)}
                className="h-3.5 w-3.5 cursor-pointer accent-amber-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between hover:text-white">
              <span>Dinding Batas 3D</span>
              <input
                type="checkbox"
                checked={showBoundaryWalls}
                onChange={(e) => setShowBoundaryWalls(e.target.checked)}
                className="h-3.5 w-3.5 cursor-pointer accent-amber-400"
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
                    className="h-3.5 w-3.5 cursor-pointer accent-amber-400"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between hover:text-white">
                  <span>Jalan Sekitar</span>
                  <input
                    type="checkbox"
                    checked={showRoads}
                    onChange={(e) => setShowRoads(e.target.checked)}
                    className="h-3.5 w-3.5 cursor-pointer accent-amber-400"
                  />
                </label>
              </>
            )}
            <label className="flex cursor-pointer items-center justify-between hover:text-white">
              <span>Bayangan 3D</span>
              <input
                type="checkbox"
                checked={showShadows}
                onChange={(e) => setShowShadows(e.target.checked)}
                className="h-3.5 w-3.5 cursor-pointer accent-amber-400"
              />
            </label>

            <div className="mt-1 border-t border-slate-700/80 pt-2">
              <button
                type="button"
                onClick={onOpen2DMap}
                className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-2.5 text-xs font-semibold text-amber-300 hover:bg-slate-700"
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
      </aside>

      {/* Selected Vertex / Edge / Sub-Parcel Info Card */}
      {selectedInfo && (
        <div className="pointer-events-auto absolute bottom-20 left-3 z-20 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-400/25 bg-slate-900/85 p-3.5 text-white shadow-xl backdrop-blur-md">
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
                  className="absolute bottom-[calc(100%+8px)] left-0 z-30 w-60 rounded-2xl border border-slate-400/25 bg-slate-900/95 p-1.5 text-xs text-slate-100 shadow-2xl"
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
                              ? 'bg-amber-400 text-slate-950 font-bold'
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
                                active ? 'text-slate-900/80 font-medium' : 'text-slate-400'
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
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`min-h-[34px] whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-amber-400 text-slate-950'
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
              onClick={handleDownloadPng}
              title="Simpan tampilan 3D sebagai gambar PNG"
              className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold text-emerald-300 hover:bg-slate-700/60"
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
        </div>
      </div>
    </section>
  );
};

export default Parcel3DTab;
