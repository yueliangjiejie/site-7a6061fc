// The scan engine: auto crop (edge detection + Otsu threshold), deskew
// (row-projection angle scan), and auto-contrast enhancement. Runs entirely
// in the browser on canvas — files never leave the device.

export type RenderedPage = {
  name: string;
  width: number;
  height: number;
  jpeg: Uint8Array;
  blobUrl: string;
  thumbUrl: string;
  size: number;
  lastModified: number;
};

const EDGE_SAMPLE = 480; // working size for edge detection
const SKEW_SAMPLE = 420; // working size for skew detection
const EDGE_PADDING = 6; // padding kept around the detected box, in EDGE_SAMPLE px, scaled to the sampling canvas
const MIN_OUT = 1000; // output images never come out narrower than this
const MAX_OUT = 1600;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode-failed"));
    };
    img.src = url;
  });
}

function drawScaled(img: HTMLImageElement, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  return c;
}

function grayscale(ctx: CanvasRenderingContext2D, w: number, h: number): Uint8ClampedArray {
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) {
    gray[i] = (data[i * 4] * 299 + data[i * 4 + 1] * 587 + data[i * 4 + 2] * 114) / 1000;
  }
  return gray;
}

function otsu(hist: number[], total: number): number {
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  return threshold;
}

export type Box = { x: number; y: number; w: number; h: number };

/** Find the document inside the photo: gradient energy + Otsu threshold,
 * then keep the bounding box of strong edges. Returns null when nothing
 * coherent is found (the photo IS the document). */
export function detectEdges(img: HTMLImageElement): Box | null {
  const c = drawScaled(img, EDGE_SAMPLE);
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext("2d")!;
  const gray = grayscale(ctx, w, h);

  // gradient energy per pixel
  const energy = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const dx = Math.abs(gray[i + 1] - gray[i - 1]);
      const dy = Math.abs(gray[i + w] - gray[i - w]);
      energy[i] = dx + dy;
    }
  }

  const hist = new Array(256).fill(0);
  for (let i = 0; i < energy.length; i++) {
    hist[Math.min(255, Math.round(energy[i]))]++;
  }
  const t = otsu(hist, energy.length);

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (energy[y * w + x] > t) {
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Weak or degenerate evidence: treat the whole frame as the document.
  const strong = count / (w * h);
  if (maxX < 0 || strong > 0.72 || strong < 0.005) return null;

  // keep a thin padding around the detected box, never an inset that eats
  // real content (page headers, footers, margin notes)
  const padding = Math.round((EDGE_PADDING / EDGE_SAMPLE) * Math.max(w, h));
  let x0 = Math.max(0, minX - padding);
  let y0 = Math.max(0, minY - padding);
  let x1 = Math.min(w - 1, maxX + padding);
  let y1 = Math.min(h - 1, maxY + padding);
  if (x1 - x0 < w * 0.25 || y1 - y0 < h * 0.25) {
    // unreasonably small / degenerate crop: the evidence is not trustworthy,
    // keep the whole frame instead of a hard 4% cut
    return null;
  }
  const sx = img.naturalWidth / w;
  const sy = img.naturalHeight / h;
  return {
    x: Math.round(x0 * sx),
    y: Math.round(y0 * sy),
    w: Math.round((x1 - x0 + 1) * sx),
    h: Math.round((y1 - y0 + 1) * sy),
  };
}

/** Estimate the skew of the text/paper inside a crop, in degrees. */
export function detectSkew(img: HTMLImageElement, box: Box | null): number {
  const c = document.createElement("canvas");
  const srcW = box ? box.w : img.naturalWidth;
  const srcH = box ? box.h : img.naturalHeight;
  const scale = Math.min(1, SKEW_SAMPLE / Math.max(srcW, srcH));
  c.width = Math.max(1, Math.round(srcW * scale));
  c.height = Math.max(1, Math.round(srcH * scale));
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(
    img,
    box ? box.x : 0,
    box ? box.y : 0,
    srcW,
    srcH,
    0,
    0,
    c.width,
    c.height
  );
  const gray = grayscale(ctx, c.width, c.height);
  const w = c.width;
  const h = c.height;

  let bestAngle = 0;
  let bestScore = -1;
  for (let a = -8; a <= 8; a += 0.5) {
    const tan = Math.tan((a * Math.PI) / 180);
    const rows = new Float64Array(h);
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = 0; x < w; x++) {
        // resample down each column: shifting along the column direction
        // lines up horizontal rules and text baselines alike
        const yi = Math.round(y - (x - w / 2) * tan);
        sum += yi >= 0 && yi < h ? gray[yi * w + x] : 255;
      }
      rows[y] = sum / w;
    }
    // sharp row profile = text lines aligned with the horizontal
    let mean = 0;
    for (let y = 0; y < h; y++) mean += rows[y];
    mean /= h;
    let variance = 0;
    for (let y = 0; y < h; y++) variance += (rows[y] - mean) * (rows[y] - mean);
    // equal scores prefer the angle closer to 0 (do not tilt without cause)
    if (variance > bestScore + 1e-9 || (Math.abs(variance - bestScore) <= 1e-9 && Math.abs(a) < Math.abs(bestAngle))) {
      bestScore = variance;
      bestAngle = a;
    }
  }
  return Math.abs(bestAngle) >= 0.5 ? bestAngle : 0;
}

function autoLevels(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const data = ctx.getImageData(0, 0, w, h);
  const d = data.data;
  const hist = new Array(256).fill(0);
  const step = Math.max(1, Math.floor((w * h) / 40000));
  let n = 0;
  for (let i = 0; i < w * h; i += step) {
    const v = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000;
    hist[Math.round(v)]++;
    n++;
  }
  let acc = 0;
  let low = 0;
  let high = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= n * 0.006) {
      low = v;
      break;
    }
  }
  acc = 0;
  for (let v = 255; v >= 0; v--) {
    acc += hist[v];
    if (acc >= n * 0.006) {
      high = v;
      break;
    }
  }
  if (high - low < 24 || high >= 253) return; // already full-range; do nothing
  const scale = 255 / (high - low);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.max(0, Math.min(255, (d[i] - low) * scale));
    d[i + 1] = Math.max(0, Math.min(255, (d[i + 1] - low) * scale));
    d[i + 2] = Math.max(0, Math.min(255, (d[i + 2] - low) * scale));
  }
  ctx.putImageData(data, 0, 0);
}

export type PageRenderOptions = {
  jpegQuality?: number;
};

/** Render one uploaded photo into a clean scanned page: crop to the detected
 * document, rotate by the detected skew, auto-contrast. */
export async function renderPage(
  file: File,
  options: PageRenderOptions = {}
): Promise<RenderedPage> {
  const img = await loadImage(file);
  const box = detectEdges(img);
  const angle = detectSkew(img, box);

  const cropW = box ? box.w : img.naturalWidth;
  const cropH = box ? box.h : img.naturalHeight;
  const rad = (angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const outW = Math.round(cropW * cos + cropH * sin);
  const outH = Math.round(cropW * sin + cropH * cos);

  // choose the output size: keep it near the original, inside our bounds
  let targetW = Math.min(MAX_OUT, Math.max(MIN_OUT, outW));
  let targetH = Math.round((targetW / outW) * outH);
  if (targetH > MAX_OUT * 2.2) {
    targetH = Math.round(MAX_OUT * 2.2);
    targetW = Math.round((targetH / outH) * outW);
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.save();
  ctx.translate(targetW / 2, targetH / 2);
  ctx.rotate((angle * Math.PI) / 180);
  const drawScale = targetW / outW;
  ctx.scale(drawScale, drawScale);
  // draw the crop at its own size, centered: outW/outH are only the rotated
  // bounding box used for the output scale, never a second crop
  if (box) {
    ctx.drawImage(img, box.x, box.y, box.w, box.h, -cropW / 2, -cropH / 2, cropW, cropH);
  } else {
    ctx.drawImage(img, -cropW / 2, -cropH / 2, cropW, cropH);
  }
  ctx.restore();
  autoLevels(ctx, targetW, targetH);

  const quality = options.jpegQuality ?? 0.86;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("encode-failed"))),
      "image/jpeg",
      quality
    );
  });
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const blobUrl = URL.createObjectURL(blob);

  // small preview for the thumbnail grid
  const tc = document.createElement("canvas");
  const tw = 320;
  tc.width = tw;
  tc.height = Math.max(1, Math.round((tw / targetW) * targetH));
  tc.getContext("2d")!.drawImage(canvas, 0, 0, tc.width, tc.height);
  const thumbUrl = tc.toDataURL("image/jpeg", 0.7);

  return {
    name: file.name,
    width: targetW,
    height: targetH,
    jpeg,
    blobUrl,
    thumbUrl,
    size: file.size,
    lastModified: file.lastModified,
  };
}
