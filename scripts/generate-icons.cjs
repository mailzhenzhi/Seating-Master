/**
 * 產生系統圖示腳本 (純 Node.js 零外部二進位依賴，支援 4x4 超取樣抗鋸齒 SSAA)
 * 自動生成：
 * - public/icon.png (256x256)
 * - public/tray-icon.png (64x64)
 * - public/icon.ico (包含 16x16, 32x32, 48x48, 64x64, 256x256 標準 Windows 圖示格式)
 * - public/favicon.ico (包含 16x16, 32x32, 48x48)
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// 點到圓角矩形的簽名距離場 (Signed Distance Field)
function sdRoundedBox(px, py, x, y, w, h, r) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const hx = w / 2 - r;
  const hy = h / 2 - r;
  const dx = Math.abs(px - cx) - hx;
  const dy = Math.abs(py - cy) - hy;
  const outsideDist = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const insideDist = Math.min(Math.max(dx, dy), 0);
  return outsideDist + insideDist - r;
}

// 點到線段 (含圓頭端點) 的距離
function sdSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const l2 = vx * vx + vy * vy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / l2));
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  return Math.hypot(px - projX, py - projY);
}

// Alpha 混色 (將前景 src 疊加至背景 dst，各值範圍 0~255)
function blend(dst, srcR, srcG, srcB, srcA) {
  if (srcA <= 0) return;
  const a = srcA / 255;
  const invA = 1 - a;
  const outA = a + (dst[3] / 255) * invA;
  if (outA <= 0) {
    dst[0] = dst[1] = dst[2] = dst[3] = 0;
    return;
  }
  dst[0] = (srcR * a + dst[0] * (dst[3] / 255) * invA) / outA;
  dst[1] = (srcG * a + dst[1] * (dst[3] / 255) * invA) / outA;
  dst[2] = (srcB * a + dst[2] * (dst[3] / 255) * invA) / outA;
  dst[3] = outA * 255;
}

// 在 32x32 邏輯座標系中取樣單一子像素顏色 (與 AppIcon.tsx 完全一致)
function sampleIconAt32(ux, uy) {
  const rgba = [0, 0, 0, 0];

  // 1. 外層圓角正方形背景 (留極細微邊距避免切邊，圓角 rx = 7)
  const bgDist = sdRoundedBox(ux, uy, 0.8, 0.8, 30.4, 30.4, 6.8);
  if (bgDist > 0.5) {
    return rgba; // 透明外部
  }

  // 主背景漸層：左上 #2563EB (37, 99, 235) -> 中間 #312E81 (49, 46, 129) -> 右下 #0F172A (15, 23, 42)
  const t = Math.max(0, Math.min(1, (ux + uy) / 64));
  let bgR, bgG, bgB;
  if (t < 0.55) {
    const lt = t / 0.55;
    bgR = 37 + (49 - 37) * lt;
    bgG = 99 + (46 - 99) * lt;
    bgB = 235 + (145 - 235) * lt;
  } else {
    const lt = (t - 0.55) / 0.45;
    bgR = 49 + (15 - 49) * lt;
    bgG = 46 + (23 - 46) * lt;
    bgB = 145 + (42 - 145) * lt;
  }

  // 頂部微光澤
  const sheen = Math.max(0, 1 - Math.hypot(ux - 24, uy - 6) / 22) * 0.14;
  bgR = Math.min(255, bgR + 255 * sheen);
  bgG = Math.min(255, bgG + 255 * sheen);
  bgB = Math.min(255, bgB + 255 * sheen);

  const bgAlpha = bgDist < 0 ? 255 : Math.max(0, Math.min(255, (0.5 - bgDist) * 255));
  blend(rgba, bgR, bgG, bgB, bgAlpha);

  // 內部圖案縮放對齊 AppIcon.tsx (約 76% 置中於 32x32 圓角方塊內)
  const scale = 0.78;
  const cx = (ux - 16) / scale + 16;
  const cy = (uy - 16) / scale + 16;

  // 2. 上方黑板區塊 (x=3, y=3, w=26, h=13, rx=2, fill=#064E3B, stroke=#F59E0B, strokeWidth=1.1)
  const bbDist = sdRoundedBox(cx, cy, 3, 3, 26, 13, 2);
  if (bbDist < 0.6) {
    // 綠色板面 #064E3B (6, 78, 59)
    if (bbDist < 0) {
      blend(rgba, 6, 78, 59, 255);
    }
    // 木質金黃邊框 #F59E0B (245, 158, 11)
    const borderDist = Math.abs(bbDist) - 0.55;
    if (borderDist < 0.25) {
      const a = borderDist < 0 ? 255 : Math.max(0, (0.25 - borderDist) * 4 * 255);
      blend(rgba, 245, 158, 11, a);
    }
  }

  // 3. 黑板上的粉筆排座草圖
  // 第一排白粉筆座位 (y=5.5, h=3, w=4, x=6, 12, 18) & 第二排 (y=10, h=3, w=4, x=6, 12, 18)
  const whiteSeats = [
    [6, 5.5], [12, 5.5], [18, 5.5],
    [6, 10],  [12, 10],  [18, 10],
  ];
  for (const [sx, sy] of whiteSeats) {
    const d = sdRoundedBox(cx, cy, sx, sy, 4, 3, 0.5);
    if (d < 0.2) {
      const a = (d < 0 ? 1 : (0.2 - d) / 0.2) * 225;
      blend(rgba, 255, 255, 255, a);
    }
  }

  // 右側黃色講台粉筆塊 (x=24, y=5.5, w=2, h=3, fill=#FBBF24)
  {
    const d = sdRoundedBox(cx, cy, 24, 5.5, 2, 3, 0.5);
    if (d < 0.2) {
      const a = (d < 0 ? 1 : (0.2 - d) / 0.2) * 235;
      blend(rgba, 251, 191, 36, a);
    }
  }

  // 4. 黑板下方粉筆槽條 (x1=3, y1=16, x2=29, y2=16, stroke=#B45309, width=1.3)
  {
    const d = sdSegment(cx, cy, 3, 16, 29, 16) - 0.65;
    if (d < 0.2) {
      const a = (d < 0 ? 1 : (0.2 - d) / 0.2) * 255;
      blend(rgba, 180, 83, 9, a);
    }
  }

  // 5. 下方金屬腳架 (#E2E8F0: 226, 232, 240, strokeWidth=1.3)
  const metalLegs = [
    [7, 20.5, 7, 28.5],     // 左課桌左腳
    [14, 20.5, 14, 28.5],   // 左課桌右腳
    [19.5, 21.5, 19.5, 23], // 右椅背左支架
    [25.5, 21.5, 25.5, 23], // 右椅背右支架
    [18.5, 25, 18.5, 28.5], // 右椅左腳
    [26.5, 25, 26.5, 28.5], // 右椅右腳
  ];
  for (const [x1, y1, x2, y2] of metalLegs) {
    const d = sdSegment(cx, cy, x1, y1, x2, y2) - 0.65;
    if (d < 0.2) {
      const a = (d < 0 ? 1 : (0.2 - d) / 0.2) * 255;
      blend(rgba, 226, 232, 240, a);
    }
  }

  // 6. 課桌桌面 (x=5, y=18, w=11, h=2.5, rx=0.8, fill=#FBBF24)
  {
    const d = sdRoundedBox(cx, cy, 5, 18, 11, 2.5, 0.8);
    if (d < 0.2) {
      const a = (d < 0 ? 1 : (0.2 - d) / 0.2) * 255;
      blend(rgba, 251, 191, 36, a);
    }
  }

  // 7. 學生椅子靠背 (x=18, y=18, w=9, h=3.5, rx=1, fill=#F59E0B)
  {
    const d = sdRoundedBox(cx, cy, 18, 18, 9, 3.5, 1.0);
    if (d < 0.2) {
      const a = (d < 0 ? 1 : (0.2 - d) / 0.2) * 255;
      blend(rgba, 245, 158, 11, a);
    }
  }

  // 8. 學生椅子坐墊 (x=17, y=23, w=11, h=2, rx=0.6, fill=#FBBF24)
  {
    const d = sdRoundedBox(cx, cy, 17, 23, 11, 2, 0.6);
    if (d < 0.2) {
      const a = (d < 0 ? 1 : (0.2 - d) / 0.2) * 255;
      blend(rgba, 251, 191, 36, a);
    }
  }

  return rgba.map((v) => Math.round(Math.max(0, Math.min(255, v))));
}

// 渲染指定尺寸 (size x size) 的 RGBA Buffer，採用 4x4 SSAA 超取樣抗鋸齒
function renderIconRGBA(size) {
  const buf = Buffer.alloc(size * size * 4);
  const ss = 4; // 4x4 subpixels per pixel
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rSum = 0, gSum = 0, bSum = 0, aSum = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const ux = ((x + (sx + 0.5) / ss) / size) * 32;
          const uy = ((y + (sy + 0.5) / ss) / size) * 32;
          const [r, g, b, a] = sampleIconAt32(ux, uy);
          // Premultiplied accumulation for accurate edge blending
          const alphaNorm = a / 255;
          rSum += r * alphaNorm;
          gSum += g * alphaNorm;
          bSum += b * alphaNorm;
          aSum += a;
        }
      }
      const totalSamples = ss * ss;
      const finalA = Math.round(aSum / totalSamples);
      const offset = (y * size + x) * 4;
      if (finalA > 0) {
        const avgAlphaNorm = (aSum / totalSamples) / 255;
        buf[offset] = Math.round(Math.min(255, (rSum / totalSamples) / avgAlphaNorm));
        buf[offset + 1] = Math.round(Math.min(255, (gSum / totalSamples) / avgAlphaNorm));
        buf[offset + 2] = Math.round(Math.min(255, (bSum / totalSamples) / avgAlphaNorm));
        buf[offset + 3] = finalA;
      } else {
        buf[offset] = buf[offset + 1] = buf[offset + 2] = buf[offset + 3] = 0;
      }
    }
  }
  return buf;
}

// CRC32 計算表 (用於標準 PNG Chunk 封裝)
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

// 將 RGBA Buffer 編碼為標準 PNG 二進位檔
function encodePNG(size, rgbaBuf) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth 8
  ihdr[9] = 6; // color type 6 (RGBA)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // 每列前方加上 Filter Byte (0 = None)
  const stride = size * 4;
  const rawScanlines = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    rawScanlines[y * (stride + 1)] = 0;
    rgbaBuf.copy(rawScanlines, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(rawScanlines, { level: 9 });

  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// 將 RGBA Buffer 轉為 Windows ICO 內部標準 32-bit BGRA DIB (BITMAPINFOHEADER + bottom-up 像素 + 1-bit AND Mask)
function encodeDIB(size, rgbaBuf) {
  const headerSize = 40;
  const xorSize = size * size * 4;
  // AND mask 每列必須對齊 4 bytes (32 bits)
  const maskRowBytes = Math.ceil(size / 32) * 4;
  const andSize = maskRowBytes * size;

  const dib = Buffer.alloc(headerSize + xorSize + andSize);
  dib.writeUInt32LE(headerSize, 0);     // biSize
  dib.writeInt32LE(size, 4);            // biWidth
  dib.writeInt32LE(size * 2, 8);        // biHeight (XOR + AND mask 高度加倍)
  dib.writeUInt16LE(1, 12);             // biPlanes
  dib.writeUInt16LE(32, 14);            // biBitCount (32-bit BGRA)
  dib.writeUInt32LE(0, 16);             // biCompression (BI_RGB)
  dib.writeUInt32LE(xorSize + andSize, 20); // biSizeImage

  // 寫入 Bottom-Up BGRA 像素與對應 AND mask
  for (let y = 0; y < size; y++) {
    const srcY = size - 1 - y; // 由下而上
    for (let x = 0; x < size; x++) {
      const srcIdx = (srcY * size + x) * 4;
      const dstIdx = headerSize + (y * size + x) * 4;
      const r = rgbaBuf[srcIdx];
      const g = rgbaBuf[srcIdx + 1];
      const b = rgbaBuf[srcIdx + 2];
      const a = rgbaBuf[srcIdx + 3];

      dib[dstIdx] = b;
      dib[dstIdx + 1] = g;
      dib[dstIdx + 2] = r;
      dib[dstIdx + 3] = a;

      // 若完全透明 (a === 0)，將 AND mask 對應 bit 設為 1
      if (a === 0) {
        const maskByteIdx = headerSize + xorSize + y * maskRowBytes + (x >> 3);
        const maskBit = 7 - (x & 7);
        dib[maskByteIdx] |= (1 << maskBit);
      }
    }
  }

  return dib;
}

// 封裝多重解析度標準 Windows .ico 檔案 (小尺寸採用 DIB，256x256 採用 PNG，完全符合 Microsoft / rcedit 規範)
function encodeICO(sizes, renderedMap) {
  const count = sizes.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);     // Reserved
  header.writeUInt16LE(1, 2);     // Type 1 = ICO
  header.writeUInt16LE(count, 4); // Image count

  const dirEntries = [];
  const payloads = [];
  let currentOffset = 6 + count * 16;

  for (const sz of sizes) {
    const rgba = renderedMap.get(sz);
    const dataBuf = sz >= 256 ? encodePNG(sz, rgba) : encodeDIB(sz, rgba);

    const entry = Buffer.alloc(16);
    entry[0] = sz >= 256 ? 0 : sz; // Width (0 represents 256)
    entry[1] = sz >= 256 ? 0 : sz; // Height (0 represents 256)
    entry[2] = 0;                  // Color palette
    entry[3] = 0;                  // Reserved
    entry.writeUInt16LE(1, 4);     // Color planes
    entry.writeUInt16LE(32, 6);    // Bits per pixel
    entry.writeUInt32LE(dataBuf.length, 8);  // Data size
    entry.writeUInt32LE(currentOffset, 12);  // Data offset

    dirEntries.push(entry);
    payloads.push(dataBuf);
    currentOffset += dataBuf.length;
  }

  return Buffer.concat([header, ...dirEntries, ...payloads]);
}

function main() {
  const publicDir = path.join(__dirname, '..', 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const allSizes = [16, 32, 48, 64, 128, 256];
  const renderedMap = new Map();

  for (const sz of allSizes) {
    renderedMap.set(sz, renderIconRGBA(sz));
  }

  // 1. 輸出 public/icon.png (256x256)
  const iconPng = encodePNG(256, renderedMap.get(256));
  fs.writeFileSync(path.join(publicDir, 'icon.png'), iconPng);

  // 2. 輸出 public/tray-icon.png (64x64)
  const trayPng = encodePNG(64, renderedMap.get(64));
  fs.writeFileSync(path.join(publicDir, 'tray-icon.png'), trayPng);

  // 3. 輸出 public/icon.ico (16, 32, 48, 64, 128, 256 完整多重尺寸，供 Windows .exe 與 Electron 使用)
  const iconIco = encodeICO([16, 32, 48, 64, 128, 256], renderedMap);
  fs.writeFileSync(path.join(publicDir, 'icon.ico'), iconIco);

  // 4. 輸出 public/favicon.ico (16, 32, 48)
  const faviconIco = encodeICO([16, 32, 48], renderedMap);
  fs.writeFileSync(path.join(publicDir, 'favicon.ico'), faviconIco);

  console.log('Successfully generated public/icon.png, public/tray-icon.png, public/icon.ico, public/favicon.ico');
}

main();
