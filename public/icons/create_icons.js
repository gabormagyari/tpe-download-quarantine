const fs = require('fs');

// Minimal valid PNG data (1x1 blue pixel, but we'll use it as placeholder)
// These are tiny placeholder icons - replace with real ones for production
const createPNG = (size) => {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  
  // IHDR chunk
  const width = Buffer.alloc(4);
  width.writeUInt32BE(size);
  const height = Buffer.alloc(4);
  height.writeUInt32BE(size);
  const ihdrData = Buffer.concat([width, height, Buffer.from([8, 2, 0, 0, 0])]);
  const ihdrCrc = crc32(Buffer.concat([Buffer.from('IHDR'), ihdrData]));
  const ihdr = Buffer.concat([
    Buffer.from([0, 0, 0, 13]),
    Buffer.from('IHDR'),
    ihdrData,
    ihdrCrc
  ]);
  
  // IDAT chunk - blue pixels
  const rawData = [];
  for (let y = 0; y < size; y++) {
    rawData.push(0); // filter byte
    for (let x = 0; x < size; x++) {
      rawData.push(26, 115, 232); // RGB blue color #1a73e8
    }
  }
  const zlib = require('zlib');
  const compressed = zlib.deflateSync(Buffer.from(rawData));
  const idatCrc = crc32(Buffer.concat([Buffer.from('IDAT'), compressed]));
  const idatLen = Buffer.alloc(4);
  idatLen.writeUInt32BE(compressed.length);
  const idat = Buffer.concat([idatLen, Buffer.from('IDAT'), compressed, idatCrc]);
  
  // IEND chunk
  const iendCrc = crc32(Buffer.from('IEND'));
  const iend = Buffer.concat([Buffer.from([0, 0, 0, 0]), Buffer.from('IEND'), iendCrc]);
  
  return Buffer.concat([signature, ihdr, idat, iend]);
};

// CRC32 implementation
function crc32(data) {
  let crc = 0xffffffff;
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  crc = (crc ^ 0xffffffff) >>> 0;
  const buf = Buffer.alloc(4);
  buf.writeUInt32BE(crc);
  return buf;
}

fs.writeFileSync('icon16.png', createPNG(16));
fs.writeFileSync('icon48.png', createPNG(48));
fs.writeFileSync('icon128.png', createPNG(128));
console.log('Icons created');
