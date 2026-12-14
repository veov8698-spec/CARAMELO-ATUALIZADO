/**
 * Gerador puro e offline de Matriz QR Code ISO-18004 (Modo Byte, Nível ECC L, Versões 2 a 5).
 * Suporta URLs de até 106 bytes para escanear direto pela câmera do celular na rede local ou produção.
 */

interface QrVersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecCodewords: number;
  alignPos: number;
}

const VERSION_SPECS: QrVersionSpec[] = [
  { version: 2, size: 25, dataCodewords: 34, ecCodewords: 10, alignPos: 18 },
  { version: 3, size: 29, dataCodewords: 55, ecCodewords: 15, alignPos: 22 },
  { version: 4, size: 33, dataCodewords: 80, ecCodewords: 20, alignPos: 26 },
  { version: 5, size: 37, dataCodewords: 108, ecCodewords: 26, alignPos: 30 },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(ecCount: number): number[] {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeRsRemainder(data: number[], ecCount: number): number[] {
  const gen = buildRsGenerator(ecCount);
  const res = new Array(data.length + ecCount).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];

  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

function computeFormatBits(maskPattern: number): number {
  // ECC Level L = 01
  const data = (0b01 << 3) | (maskPattern & 7);
  let rem = data << 10;
  const gen = 0b10100110111;
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= gen << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text));
  const spec =
    VERSION_SPECS.find((v) => bytes.length + 2 <= v.dataCodewords) ??
    VERSION_SPECS[VERSION_SPECS.length - 1];

  const safeBytes = bytes.slice(0, spec.dataCodewords - 2);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode: Byte (0100), Count (8 bits para versões 2..5)
  pushBits(0b0100, 4);
  pushBits(safeBytes.length, 8);
  for (const b of safeBytes) pushBits(b, 8);

  const totalDataBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let cw = 0;
    for (let b = 0; b < 8; b++) cw = (cw << 1) | bits[i + b];
    codewords.push(cw);
  }
  let padIdx = 0;
  while (codewords.length < spec.dataCodewords) {
    codewords.push(padIdx % 2 === 0 ? 0xec : 0x11);
    padIdx++;
  }

  const ec = computeRsRemainder(codewords, spec.ecCodewords);
  const allCodewords = [...codewords, ...ec];
  const allBits: number[] = [];
  for (const cw of allCodewords) {
    for (let b = 7; b >= 0; b--) allBits.push((cw >> b) & 1);
  }

  const n = spec.size;
  const mod: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
  const isFunc: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    mod[r][c] = dark;
    isFunc[r][c] = true;
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const ring =
          dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
        setFunc(r, c, inside && ring);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment pattern (Versões 2..5 têm 1 alinhamento em (alignPos, alignPos))
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
      setFunc(spec.alignPos + dr, spec.alignPos + dc, dark);
    }
  }

  // Dark module
  setFunc(n - 8, 8, true);

  // Reserva área de Format Info
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, n - 1 - i, false);
    if (i < 7) setFunc(n - 1 - i, 8, false);
  }

  // Preenche bits em zigue-zague
  let bitIdx = 0;
  let upward = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step;
      for (let cOff = 0; cOff < 2; cOff++) {
        const c = col - cOff;
        if (!isFunc[r][c]) {
          mod[r][c] = bitIdx < allBits.length ? allBits[bitIdx] === 1 : false;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }

  // Avalia as 8 máscaras padrão e escolhe a de menor penalidade
  const applyMaskAndScore = (maskId: number): { grid: boolean[][]; score: number } => {
    const g = mod.map((row) => row.slice());
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (isFunc[r][c]) continue;
        let invert = false;
        switch (maskId) {
          case 0: invert = (r + c) % 2 === 0; break;
          case 1: invert = r % 2 === 0; break;
          case 2: invert = c % 3 === 0; break;
          case 3: invert = (r + c) % 3 === 0; break;
          case 4: invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; break;
          case 5: invert = ((r * c) % 2) + ((r * c) % 3) === 0; break;
          case 6: invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; break;
          default: invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; break;
        }
        if (invert) g[r][c] = !g[r][c];
      }
    }

    const fmt = computeFormatBits(maskId);
    for (let i = 0; i < 6; i++) g[8][i] = ((fmt >> i) & 1) === 1;
    g[8][7] = ((fmt >> 6) & 1) === 1;
    g[8][8] = ((fmt >> 7) & 1) === 1;
    g[7][8] = ((fmt >> 8) & 1) === 1;
    for (let i = 9; i < 15; i++) g[14 - i][8] = ((fmt >> i) & 1) === 1;

    for (let i = 0; i < 8; i++) g[8][n - 1 - i] = ((fmt >> (14 - i)) & 1) === 1;
    for (let i = 0; i < 7; i++) g[n - 7 + i][8] = ((fmt >> (6 - i)) & 1) === 1;
    g[n - 8][8] = true;

    // Penalidade rápida (runs >= 5 + balanceamento)
    let score = 0;
    let darkCount = 0;
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 0; c < n; c++) {
        if (g[r][c]) darkCount++;
        if (c > 0) {
          if (g[r][c] === g[r][c - 1]) run++;
          else {
            if (run >= 5) score += 3 + (run - 5);
            run = 1;
          }
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (g[r][c] === g[r - 1][c]) run++;
        else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    const pct = (darkCount * 100) / (n * n);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return { grid: g, score };
  };

  let best = applyMaskAndScore(0);
  for (let m = 1; m < 8; m++) {
    const candidate = applyMaskAndScore(m);
    if (candidate.score < best.score) best = candidate;
  }

  return best.grid;
}
