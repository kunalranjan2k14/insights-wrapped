// Reads the chat text out of a WhatsApp export .zip without loading the whole file.
//
// "Export chat → Include media" zips can be gigabytes of photos. We read only:
//   1. the last ~64 KB (to find the zip's table of contents),
//   2. the table of contents itself,
//   3. the one .txt entry we need,
// each as a slice of the File, so memory stays small however big the zip is.
// Decompression uses the browser's own DecompressionStream, with a hard size cap
// so a malicious "zip bomb" can't fill the phone's memory.

const MAX_TEXT_BYTES = 64 * 1024 * 1024; // far above any real chat text

export class ZipError extends Error {}

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

async function bytes(blob, start, end) {
  return new Uint8Array(await blob.slice(start, end).arrayBuffer());
}

export async function isZip(blob) {
  const b = await bytes(blob, 0, 4);
  return b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}

// Returns the list of entries: { name, method, csize, usize, local }
async function listEntries(blob) {
  const tailStart = Math.max(0, blob.size - 66 * 1024);
  const tail = await bytes(blob, tailStart, blob.size);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (u32(tail, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ZipError('not-zip');
  let count = u16(tail, eocd + 10);
  let cdSize = u32(tail, eocd + 12);
  let cdOffset = u32(tail, eocd + 16);

  // Zip64 (exports over 4 GB): the real numbers sit in a separate record.
  if (cdOffset === 0xffffffff || count === 0xffff) {
    const loc = eocd - 20;
    if (loc < 0 || u32(tail, loc) !== 0x07064b50) throw new ZipError('zip64');
    const z64Offset = Number(new DataView(tail.buffer, tail.byteOffset + loc + 8, 8).getBigUint64(0, true));
    const z = await bytes(blob, z64Offset, z64Offset + 56);
    if (u32(z, 0) !== 0x06064b50) throw new ZipError('zip64');
    const dv = new DataView(z.buffer, z.byteOffset, 56);
    count = Number(dv.getBigUint64(32, true));
    cdSize = Number(dv.getBigUint64(40, true));
    cdOffset = Number(dv.getBigUint64(48, true));
  }
  if (cdSize > 32 * 1024 * 1024) throw new ZipError('too-many-files');

  const cd = await bytes(blob, cdOffset, cdOffset + cdSize);
  const dec = new TextDecoder();
  const entries = [];
  let p = 0;
  for (let n = 0; n < count && p + 46 <= cd.length; n++) {
    if (u32(cd, p) !== 0x02014b50) break;
    const method = u16(cd, p + 10);
    let csize = u32(cd, p + 20);
    let usize = u32(cd, p + 24);
    const nameLen = u16(cd, p + 28);
    const extraLen = u16(cd, p + 30);
    const commentLen = u16(cd, p + 32);
    let local = u32(cd, p + 42);
    const name = dec.decode(cd.subarray(p + 46, p + 46 + nameLen));
    // Zip64 extra field carries sizes/offsets that overflowed 32 bits.
    if (csize === 0xffffffff || usize === 0xffffffff || local === 0xffffffff) {
      let e = p + 46 + nameLen;
      const end = e + extraLen;
      while (e + 4 <= end) {
        const id = u16(cd, e);
        const len = u16(cd, e + 2);
        if (id === 0x0001) {
          const dv = new DataView(cd.buffer, cd.byteOffset + e + 4, len);
          let o = 0;
          if (usize === 0xffffffff) ((usize = Number(dv.getBigUint64(o, true))), (o += 8));
          if (csize === 0xffffffff) ((csize = Number(dv.getBigUint64(o, true))), (o += 8));
          if (local === 0xffffffff) local = Number(dv.getBigUint64(o, true));
          break;
        }
        e += 4 + len;
      }
    }
    entries.push({ name, method, csize, usize, local });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function inflateCapped(blob) {
  const reader = blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_TEXT_BYTES) {
      reader.cancel();
      throw new ZipError('too-big');
    }
    parts.push(value);
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const part of parts) {
    out.set(part, o);
    o += part.length;
  }
  return out;
}

// The chat text inside a WhatsApp export: "_chat.txt" (iPhone) or "WhatsApp Chat with X.txt" (Android).
export async function chatTextFromZip(blob) {
  const entries = await listEntries(blob);
  const texts = entries.filter(
    (e) => /\.txt$/i.test(e.name) && !e.name.startsWith('__MACOSX') && !e.name.endsWith('/')
  );
  const pick =
    texts.find((e) => /(^|\/)_chat\.txt$/i.test(e.name)) ||
    texts.find((e) => /whatsapp chat/i.test(e.name)) ||
    texts[0];
  if (!pick) throw new ZipError('no-chat');
  if (pick.usize > MAX_TEXT_BYTES) throw new ZipError('too-big');

  const head = await bytes(blob, pick.local, pick.local + 30);
  if (u32(head, 0) !== 0x04034b50) throw new ZipError('corrupt');
  const start = pick.local + 30 + u16(head, 26) + u16(head, 28);
  const data = blob.slice(start, start + pick.csize);

  let raw;
  if (pick.method === 0) raw = new Uint8Array(await data.arrayBuffer());
  else if (pick.method === 8) raw = await inflateCapped(data);
  else throw new ZipError('unsupported');
  return { text: new TextDecoder().decode(raw), entryName: pick.name };
}
