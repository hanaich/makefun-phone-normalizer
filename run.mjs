// Fastest Phone Normalizer: one pass over the input bytes, no regex, no
// per-line strings. Digits of the current line collect in a tiny fixed
// array; answers are written straight into a preallocated output buffer.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

// Calling-code table from the rules: [code, trunk0?, ...national lengths].
// Encoded as info = lengthMask | (trunk ? 4096 : 0), lengthMask bit L set
// when a national number of L digits is allowed.
const ROWS = [
  [20, 1, 8, 9, 10], [27, 1, 9], [30, 0, 10], [31, 1, 9], [32, 1, 8, 9],
  [33, 1, 9], [34, 0, 9], [39, 0, 6, 7, 8, 9, 10, 11], [40, 1, 9],
  [41, 1, 9], [44, 1, 9, 10], [45, 0, 8], [46, 1, 7, 8, 9], [47, 0, 8],
  [48, 0, 9], [49, 1, 6, 7, 8, 9, 10, 11], [51, 1, 8, 9], [52, 0, 10],
  [55, 1, 10, 11], [56, 0, 9], [60, 1, 8, 9, 10], [61, 1, 9],
  [64, 1, 8, 9, 10], [65, 0, 8], [66, 1, 8, 9], [81, 1, 9, 10],
  [82, 1, 8, 9, 10], [84, 1, 9, 10], [86, 1, 10, 11], [90, 1, 10],
  [91, 1, 10], [92, 1, 9, 10], [94, 1, 9],
  [212, 1, 9], [234, 1, 8, 10], [254, 1, 9], [351, 0, 9],
  [353, 1, 7, 8, 9], [380, 1, 9], [420, 0, 9], [852, 0, 8],
  [886, 1, 8, 9], [966, 1, 9], [971, 1, 8, 9], [972, 1, 8, 9],
];
const T2 = new Int32Array(100).fill(-1);
const T3 = new Int32Array(1000).fill(-1);
for (const row of ROWS) {
  let mask = 0;
  for (let k = 2; k < row.length; k++) mask |= 1 << row[k];
  const info = mask | (row[1] << 12);
  if (row[0] < 100) T2[row[0]] = info;
  else T3[row[0]] = info;
}
const INFO1 = 1 << 10; // +1: no trunk, national length 10
// Byte classes for the scan: 1 digit, 2 LF, 3 noise, 4 plus, 5 letter/#
// (extension tail start), 0 anything else (INVALID). CR counts as noise:
// it only ever stands before the LF of a CR LF line ending.
const CLS = new Uint8Array(128);
for (let c = 48; c <= 57; c++) CLS[c] = 1;
CLS[10] = 2;
for (const c of [32, 9, 45, 46, 47, 40, 41, 13]) CLS[c] = 3;
CLS[43] = 4;
for (let c = 65; c <= 90; c++) CLS[c] = 5;
for (let c = 97; c <= 122; c++) CLS[c] = 5;
CLS[35] = 5;

// Tail b[i..e) must be exactly: marker (x, ext, ext., extension, #,
// any letter case), blanks, 1-6 digits, blanks, end.
function tailOk(b, i, e) {
  const c = b[i];
  let p;
  if (c === 35 || (c | 32) === 120) {
    p = i + 1; // # or x
  } else if ((c | 32) === 101) {
    // e: must continue "xt", then "ension", ".", or blanks/digits
    if (i + 2 >= e || (b[i + 1] | 32) !== 120 || (b[i + 2] | 32) !== 116)
      return false;
    if (i + 3 < e && (b[i + 3] | 32) === 101) {
      if (
        i + 8 >= e ||
        (b[i + 4] | 32) !== 110 ||
        (b[i + 5] | 32) !== 115 ||
        (b[i + 6] | 32) !== 105 ||
        (b[i + 7] | 32) !== 111 ||
        (b[i + 8] | 32) !== 110
      )
        return false;
      p = i + 9; // extension
    } else if (i + 3 < e && b[i + 3] === 46) {
      p = i + 4; // ext.
    } else {
      p = i + 3; // ext
    }
  } else {
    return false;
  }
  while (p < e && (b[p] === 32 || b[p] === 9)) p++;
  let cnt = 0;
  while (p < e && b[p] >= 48 && b[p] <= 57) {
    p++;
    cnt++;
  }
  if (cnt < 1 || cnt > 6) return false;
  while (p < e && (b[p] === 32 || b[p] === 9)) p++;
  return p === e;
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const names = readdirSync(inDir);
let name = names[0];
for (const nm of names) if (nm.endsWith(".in")) { name = nm; break; }
const buf = readFileSync(inDir + "/" + name);
const len = buf.length;
let out = Buffer.allocUnsafe(len + (len >> 2) + 64);
let op = 0;
const d = new Uint8Array(20); // digits of current line (values 0-9)

let i = 0;
while (i < len) {
  let n = 0; // digit count
  let plus = 0;
  let bad = 0;
  let consumed = 0; // i already sits just past this line's LF (or at EOF)
  // Scan the number part of one line; i ends just past its LF (or at EOF).
  for (;;) {
    if (i >= len) { consumed = 1; break; }
    const c = buf[i];
    const t = CLS[c];
    if (t === 1) {
      d[n++] = c - 48;
      i++;
      if (n > 18) { bad = 1; break; } // longer than any valid number
    } else if (t === 3) {
      i++; // noise
    } else if (t === 2) {
      i++;
      consumed = 1;
      break;
    } else if (t === 4) {
      if (plus || n > 0) { bad = 1; break; }
      plus = 1;
      i++;
    } else if (t === 5) {
      // Extension tail: validate to end of line, then the line is done.
      let e = i;
      while (e < len && buf[e] !== 10) e++;
      const lf = e < len ? e : -1;
      if (e > i && buf[e - 1] === 13) e--; // CR of a CR LF ending
      if (!tailOk(buf, i, e)) bad = 1;
      i = lf < 0 ? len : lf + 1;
      consumed = 1;
      break;
    } else {
      bad = 1;
      break;
    }
  }
  if (bad && !consumed) {
    // Skip whatever is left of this line.
    while (i < len && buf[i] !== 10) i++;
    if (i < len) i++;
  }
  if (op + 24 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger, 0, 0, op);
    out = bigger;
  }

  // Decide the line from its digits (steps 3-7 of the rules).
  let s = 0; // index in d where the calling code starts
  let nanp = 0;
  if (!bad && n > 0 && !plus) {
    if (d[0] === 0) {
      if (n >= 2 && d[1] === 0) s = 2; // 00
      else if (n >= 3 && d[1] === 1 && d[2] === 1) s = 3; // 011
      else bad = 1; // trunk 0 with no country
    } else if (n === 10 && d[0] >= 2) {
      nanp = 1; // ten digits, first 2-9: North American national number
    }
  }
  if (bad || n === 0) {
    out[op] = 73; out[op + 1] = 78; out[op + 2] = 86; out[op + 3] = 65;
    out[op + 4] = 76; out[op + 5] = 73; out[op + 6] = 68; out[op + 7] = 10;
    op += 8;
    continue;
  }
  if (nanp) {
    out[op++] = 43;
    out[op++] = 49;
    for (let k = 0; k < 10; k++) out[op++] = d[k] + 48;
    out[op++] = 10;
    continue;
  }
  const rem = n - s;
  let info = -1;
  let clen = 0;
  let code = 0;
  if (rem >= 1 && d[s] === 1) {
    info = INFO1;
    clen = 1;
    code = 1;
  } else if (rem >= 2) {
    const v2 = d[s] * 10 + d[s + 1];
    info = T2[v2];
    if (info >= 0) {
      clen = 2;
      code = v2;
    } else if (rem >= 3) {
      const v3 = v2 * 10 + d[s + 2];
      info = T3[v3];
      clen = 3;
      code = v3;
    }
  }
  if (info < 0) {
    out[op] = 73; out[op + 1] = 78; out[op + 2] = 86; out[op + 3] = 65;
    out[op + 4] = 76; out[op + 5] = 73; out[op + 6] = 68; out[op + 7] = 10;
    op += 8;
    continue;
  }
  let ns = s + clen; // national part start
  if ((info & 4096) !== 0 && ns < n && d[ns] === 0) ns++; // drop one trunk 0
  const nat = n - ns;
  if (
    nat > 11 ||
    (info & (1 << nat)) === 0 ||
    (d[ns] === 0 && code !== 39) || // Italy keeps its 0
    (code === 1 && d[ns] < 2)
  ) {
    out[op] = 73; out[op + 1] = 78; out[op + 2] = 86; out[op + 3] = 65;
    out[op + 4] = 76; out[op + 5] = 73; out[op + 6] = 68; out[op + 7] = 10;
    op += 8;
    continue;
  }
  out[op++] = 43; // +
  for (let k = s; k < s + clen; k++) out[op++] = d[k] + 48;
  for (let k = ns; k < n; k++) out[op++] = d[k] + 48;
  out[op++] = 10;
}

writeFileSync(
  outDir + "/" + (name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out"),
  out.subarray(0, op),
);
