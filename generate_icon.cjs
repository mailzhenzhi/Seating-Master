const fs = require('fs');
const zlib = require('zlib');

function createPNG() {
  const width = 256;
  const height = 256;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 6;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;
  const ihdr = createChunk('IHDR', ihdrData);

  const rowSize = width * 4 + 1;
  const rawData = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowSize;
    rawData[rowOffset] = 0;
    for (let x = 0; x < width; x++) {
      const p = rowOffset + 1 + x * 4;
      const dx = x - 128;
      const dy = y - 128;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 110) {
        rawData[p] = 37;
        rawData[p + 1] = 99;
        rawData[p + 2] = 235; // blue-600
        rawData[p + 3] = 255;
      } else {
        rawData[p] = 15;
        rawData[p + 1] = 23;
        rawData[p + 2] = 42; // slate-900
        rawData[p + 3] = 255;
      }
    }
  }

  const compressed = zlib.deflateSync(rawData);
  const idat = createChunk('IDAT', compressed);
  const iend = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type);
  const crcBuf = Buffer.alloc(4);
  const crc = calculateCRC(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
}

function calculateCRC(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
  }
  return ~c >>> 0;
}

const crcTable = (() => {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c;
  }
  return table;
})();

if (!fs.existsSync('public')) {
  fs.mkdirSync('public', { recursive: true });
}

const pngBuf = createPNG();
fs.writeFileSync('public/icon.png', pngBuf);
fs.writeFileSync('public/icon.ico', pngBuf);
fs.writeFileSync('public/favicon.ico', pngBuf);
fs.writeFileSync('public/tray-icon.png', pngBuf);
console.log('Successfully generated public/icon.png and icons!');
