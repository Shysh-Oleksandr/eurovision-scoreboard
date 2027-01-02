/**
 * A zip that only puts files together: pictures don't get smaller by
 * compressing them again. Names are UTF-8. Up to 4 GB and 65,535 files.
 */
export interface ZipFile {
  name: string;
  blob: Blob;
  /** CRC-32 of the blob: worked out while it's at hand, reading all of them
   * again takes WebKit long. */
  crc: number;
}

const LIMIT = 0xffffffff;
const VERSION = 20;
/** Bit 11: the names are UTF-8. */
const UTF8 = 0x0800;

/** A zip's times are local, in steps of two seconds, from 1980 on. */
const dosTime = (at: Date) => ({
  time:
    at.getHours() * 2048 +
    at.getMinutes() * 32 +
    Math.floor(at.getSeconds() / 2),
  date:
    Math.max(0, at.getFullYear() - 1980) * 512 +
    (at.getMonth() + 1) * 32 +
    at.getDate(),
});

/** Little-endian numbers, each with its size in bytes. */
const pack = (...fields: [value: number, bytes: 2 | 4][]): ArrayBuffer => {
  const view = new DataView(
    new ArrayBuffer(fields.reduce((sum, [, bytes]) => sum + bytes, 0)),
  );
  let at = 0;

  fields.forEach(([value, bytes]) => {
    if (bytes === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += bytes;
  });

  return view.buffer;
};

export function storedZip(
  files: readonly ZipFile[],
  now: Date = new Date(),
): Blob {
  const { time, date } = dosTime(now);
  const parts: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;

  files.forEach(({ name, blob, crc }) => {
    const bytes = new TextEncoder().encode(name);
    const shared: [number, 2 | 4][] = [
      [VERSION, 2],
      [UTF8, 2],
      // Stored, not compressed.
      [0, 2],
      [time, 2],
      [date, 2],
      [crc, 4],
      [blob.size, 4],
      [blob.size, 4],
      [bytes.length, 2],
      [0, 2],
    ];
    const header = pack([0x04034b50, 4], ...shared);
    const entry = pack(
      [0x02014b50, 4],
      [VERSION, 2],
      ...shared,
      // No comment, the first disk, no attributes.
      [0, 2],
      [0, 2],
      [0, 2],
      [0, 4],
      [offset, 4],
    );

    parts.push(header, bytes, blob);
    directory.push(entry, bytes);
    offset += header.byteLength + bytes.length + blob.size;
    directorySize += entry.byteLength + bytes.length;
  });
  if (offset + directorySize > LIMIT) throw new Error('zip-too-large');

  return new Blob(
    [
      ...parts,
      ...directory,
      pack(
        [0x06054b50, 4],
        [0, 2],
        [0, 2],
        [files.length, 2],
        [files.length, 2],
        [directorySize, 4],
        [offset, 4],
        [0, 2],
      ),
    ],
    { type: 'application/zip' },
  );
}
