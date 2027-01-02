const TABLE = (() => {
  const table = new Uint32Array(256);

  for (let n = 0; n < 256; n += 1) {
    let c = n;

    for (let k = 0; k < 8; k += 1) {
      c = c % 2 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }

  return table;
})();

/** The checksum a zip has for each of its files. */
export const crc32 = (bytes: Uint8Array): number => {
  let c = 0xffffffff;

  for (let i = 0; i < bytes.length; i += 1) {
    c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  }

  return (c ^ 0xffffffff) >>> 0;
};
