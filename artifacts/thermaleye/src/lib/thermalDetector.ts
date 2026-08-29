/**
 * Processes an 8x8 AMG8833 temperature matrix: renders the smoothed
 * heatmap to a canvas and draws bounding boxes around connected
 * clusters of human-temperature pixels (8-connected flood-fill /
 * connected-component labeling — not a trained model).
 */

// A pixel must be at least this much warmer than the current frame's own
// background (median) to count as a candidate human-temperature spot.
// Using a threshold relative to the room's own ambient reading (rather
// than a fixed absolute range) keeps this working when ambient temperature
// drifts close to skin temperature — a fixed 27.5C floor, for example,
// would flag nearly the whole frame as "hot" in a room already at 28C.
const DELTA_ABOVE_BACKGROUND = 1.5;
// Sanity bounds so obviously non-human heat sources (electronics, sunlight
// through a window) don't qualify even when they're above background.
const ABS_TEMP_MIN = 24.0;
const ABS_TEMP_MAX = 42.0;

// Cluster filtering — tune these to your sensor height/room size
const MIN_CLUSTER_PIXELS = 2;  // ignore single stray hot pixels (noise)
const MAX_CLUSTER_PIXELS = 48; // ignore near-whole-frame "detections" (e.g. sun/heater flooding the FOV)

function computeBackgroundTemp(matrix8x8: number[][]): number {
  const flat = matrix8x8.flat().sort((a, b) => a - b);
  const mid = Math.floor(flat.length / 2);
  return flat.length % 2 !== 0 ? flat[mid] : (flat[mid - 1] + flat[mid]) / 2;
}

export interface ThermalCluster {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  count: number;
  maxTemp: number;
  avgTemp: number;
}

// Inferno-style gradient stops (black -> purple -> red -> orange -> yellow),
// matching the look of the Pi's own cv2.COLORMAP_INFERNO feed.
const INFERNO_STOPS: Array<[number, number, number, number]> = [
  [0.0, 0, 0, 4],
  [0.2, 66, 10, 104],
  [0.4, 147, 38, 103],
  [0.6, 209, 72, 76],
  [0.8, 251, 136, 45],
  [1.0, 252, 255, 164],
];

/** Maps a value already normalized to [0,1] to an RGB color. */
function normalizedToRgb(normalized: number): [number, number, number] {
  const n = Math.max(0, Math.min(1, normalized));
  for (let i = 0; i < INFERNO_STOPS.length - 1; i++) {
    const [p0, r0, g0, b0] = INFERNO_STOPS[i];
    const [p1, r1, g1, b1] = INFERNO_STOPS[i + 1];
    if (n >= p0 && n <= p1) {
      const t = (n - p0) / (p1 - p0);
      return [
        Math.round(r0 + (r1 - r0) * t),
        Math.round(g0 + (g1 - g0) * t),
        Math.round(b0 + (b1 - b0) * t),
      ];
    }
  }
  const [, r, g, b] = INFERNO_STOPS[INFERNO_STOPS.length - 1];
  return [r, g, b];
}

/**
 * Finds connected components of pixels within the human temperature
 * range, using 8-connectivity flood-fill.
 */
function findThermalClusters(matrix8x8: number[][]): ThermalCluster[] {
  const rows = matrix8x8.length;
  const cols = matrix8x8[0].length;
  const visited: boolean[][] = Array.from({ length: rows }, () => new Array(cols).fill(false));

  const background = computeBackgroundTemp(matrix8x8);
  const isHot = (r: number, c: number) => {
    const t = matrix8x8[r][c];
    return t >= ABS_TEMP_MIN && t <= ABS_TEMP_MAX && (t - background) >= DELTA_ABOVE_BACKGROUND;
  };

  const neighbors = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1],
  ];

  const clusters: ThermalCluster[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (visited[r][c] || !isHot(r, c)) continue;

      const queue: Array<[number, number]> = [[r, c]];
      visited[r][c] = true;

      let minX = c, maxX = c, minY = r, maxY = r;
      let count = 0;
      let maxTemp = -Infinity;
      let sumTemp = 0;

      while (queue.length > 0) {
        const [cr, cc] = queue.pop()!;
        const t = matrix8x8[cr][cc];

        count++;
        sumTemp += t;
        if (t > maxTemp) maxTemp = t;
        if (cc < minX) minX = cc;
        if (cc > maxX) maxX = cc;
        if (cr < minY) minY = cr;
        if (cr > maxY) maxY = cr;

        for (const [dr, dc] of neighbors) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (
            nr >= 0 && nr < rows &&
            nc >= 0 && nc < cols &&
            !visited[nr][nc] &&
            isHot(nr, nc)
          ) {
            visited[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }

      clusters.push({ minX, maxX, minY, maxY, count, maxTemp, avgTemp: sumTemp / count });
    }
  }

  return clusters;
}

/**
 * Renders the 8x8 thermal matrix as a smoothed heatmap on `canvas`
 * and draws a bounding box per valid human-sized cluster.
 * Returns the clusters that passed the size filter.
 */
export function processAndRenderThermal(matrix8x8: number[][], canvas: HTMLCanvasElement): ThermalCluster[] {
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  const width = canvas.width;
  const height = canvas.height;

  const offscreenCanvas = document.createElement("canvas");
  offscreenCanvas.width = 8;
  offscreenCanvas.height = 8;
  const offContext = offscreenCanvas.getContext("2d");
  if (!offContext) return [];
  const imgData = offContext.createImageData(8, 8);

  // Normalize colors to this frame's own min/max (like the Pi's original
  // cv2 feed did) instead of a fixed degree range, so contrast stays
  // visible even when the whole room sits in a narrow temperature band.
  const flat = matrix8x8.flat();
  const frameMin = Math.min(...flat);
  const frameMax = Math.max(...flat);
  const frameRange = frameMax - frameMin || 0.1;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const temp = matrix8x8[r][c];
      const pixelIndex = (r * 8 + c) * 4;
      const [red, green, blue] = normalizedToRgb((temp - frameMin) / frameRange);
      imgData.data[pixelIndex] = red;
      imgData.data[pixelIndex + 1] = green;
      imgData.data[pixelIndex + 2] = blue;
      imgData.data[pixelIndex + 3] = 255;
    }
  }

  offContext.putImageData(imgData, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(offscreenCanvas, 0, 0, width, height);

  const clusters = findThermalClusters(matrix8x8)
    .filter(cl => cl.count >= MIN_CLUSTER_PIXELS && cl.count <= MAX_CLUSTER_PIXELS);

  const scaleX = width / 8;
  const scaleY = height / 8;

  ctx.strokeStyle = "#00ff88";
  ctx.lineWidth = 3;
  ctx.fillStyle = "#00ff88";
  ctx.font = "bold 13px monospace";

  for (const cl of clusters) {
    const boxX = cl.minX * scaleX;
    const boxY = cl.minY * scaleY;
    const boxW = (cl.maxX - cl.minX + 1) * scaleX;
    const boxH = (cl.maxY - cl.minY + 1) * scaleY;

    ctx.strokeRect(boxX, boxY, boxW, boxH);

    const label = `LIFE DETECTED — ${cl.maxTemp.toFixed(1)}°C`;
    const labelW = ctx.measureText(label).width + 14;
    const labelY = boxY > 26 ? boxY - 26 : boxY;

    ctx.fillStyle = "#00ff88";
    ctx.fillRect(boxX, labelY, labelW, 26);
    ctx.fillStyle = "#0a0f1e";
    ctx.fillText(label, boxX + 7, labelY + 18);
    ctx.fillStyle = "#00ff88";
  }

  return clusters;
}
