// src/utils/telemetry.ts

export interface SystemTelemetryData {
  timestamp: string;
  platform: string;
  cores: number | string;
  approxMemoryGB: string;
  screenResolution: string;
  viewport: string;
  gpu: string;
  os?: string;
  connectionType: string;
}

/** Browsers report RAM in steps and never above 8 GB, on purpose (privacy). So 8 means "8 GB or more", never "exactly 8". */
export function memoryLabel(gb: unknown): string {
  const n = Number(gb);
  if (!Number.isFinite(n) || n <= 0) return 'Not reported by this browser';
  return n >= 8 ? '8 GB or more (browser limit)' : `About ${n} GB`;
}

export async function collectSystemTelemetry(): Promise<SystemTelemetryData> {
  const nav = navigator as any;
  
  // Extract GPU info securely via WebGL
  let gpuInfo = "Unknown GPU / Restricted";
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl') || 
                canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    
    if (gl) {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        gpuInfo = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      }
    }
  } catch (e) {
    gpuInfo = "Unavailable";
  }

  // exact Windows/macOS version and CPU architecture (Chromium only; others simply skip this)
  let os = '';
  try {
    const uad = nav.userAgentData;
    if (uad?.getHighEntropyValues) {
      const h = await uad.getHighEntropyValues(['platformVersion', 'architecture', 'bitness']);
      const major = parseInt(String(h.platformVersion || '0').split('.')[0], 10);
      const name = uad.platform === 'Windows' ? (major >= 13 ? 'Windows 11' : major > 0 ? 'Windows 10' : 'Windows') : uad.platform || '';
      os = [name, h.architecture ? `${h.architecture}${h.bitness ? '-' + h.bitness : ''}` : ''].filter(Boolean).join(' ');
    }
  } catch { /* not available */ }
  // "ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0)" -> "NVIDIA GeForce GTX 1650"
  gpuInfo = String(gpuInfo).replace(/^ANGLE \((?:[^,]+,\s*)?/i, '').replace(/\s*(Direct3D\d*|OpenGL|Metal|vs_\d_\d|ps_\d_\d).*$/i, '').replace(/\)\s*$/, '').trim() || 'Unknown GPU / Restricted';
  const dpr = window.devicePixelRatio || 1;

  return {
    os,
    timestamp: new Date().toISOString(),
    platform: nav.platform || 'Unknown Platform',
    cores: nav.hardwareConcurrency ? `${nav.hardwareConcurrency} logical` : 'N/A',
    approxMemoryGB: memoryLabel(nav.deviceMemory),
    screenResolution: `${Math.round(window.screen.width * dpr)}x${Math.round(window.screen.height * dpr)}`,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    gpu: gpuInfo,
    connectionType: nav.connection ? nav.connection.effectiveType : 'Unknown',
  };
}