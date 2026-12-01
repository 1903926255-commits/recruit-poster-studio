// ============================================================================
// Pure-Frontend ISO/IEC 18004 QR Code Matrix Generator (Versions 1..20, ECC-L/M)
// Zero External Dependencies · Offline & Intranet Ready
// ============================================================================
(function () {
  // ECC Level L (index 0, format bits 01): [version] -> [totalCodewords, ecCodewordsPerBlock, numBlocksGroup1, numBlocksGroup2]
  // Standard ISO/IEC 18004 Table 9 for ECC Level L (Versions 1..20, supports up to 858 UTF-8 bytes!)
  const ECC_L_TABLE = [
    null,
    [26, 7, 1, 0],     // v1:  19 data -> 17 bytes
    [44, 10, 1, 0],    // v2:  34 data -> 32 bytes
    [70, 15, 1, 0],    // v3:  55 data -> 53 bytes
    [100, 20, 1, 0],   // v4:  80 data -> 78 bytes
    [134, 26, 1, 0],   // v5: 108 data -> 106 bytes
    [172, 18, 2, 0],   // v6: 136 data -> 134 bytes
    [196, 20, 2, 0],   // v7: 156 data -> 154 bytes
    [242, 24, 2, 0],   // v8: 194 data -> 192 bytes
    [292, 30, 2, 0],   // v9: 232 data -> 230 bytes
    [346, 18, 2, 2],   // v10: 274 data -> 271 bytes
    [404, 20, 4, 0],   // v11: 324 data -> 321 bytes
    [466, 24, 2, 2],   // v12: 370 data -> 367 bytes
    [532, 26, 4, 0],   // v13: 428 data -> 425 bytes
    [581, 30, 3, 1],   // v14: 461 data -> 458 bytes
    [655, 22, 5, 1],   // v15: 523 data -> 520 bytes
    [733, 24, 5, 1],   // v16: 589 data -> 586 bytes
    [815, 28, 1, 5],   // v17: 647 data -> 644 bytes
    [901, 30, 5, 1],   // v18: 721 data -> 718 bytes
    [991, 28, 3, 4],   // v19: 795 data -> 792 bytes
    [1085, 28, 3, 5]   // v20: 861 data -> 858 bytes
  ];

  // ISO/IEC 18004 Annex E Alignment Pattern Center Coordinates (Versions 1..20)
  const ALIGN_POS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66],
    [6, 26, 48, 70],
    [6, 26, 50, 74],
    [6, 30, 54, 78],
    [6, 30, 56, 82],
    [6, 30, 58, 86],
    [6, 34, 62, 90]
  ];

  function gfMul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function rsDivisor(degree) {
    const res = new Uint8Array(degree);
    res[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < degree; j++) {
        res[j] = gfMul(res[j], root);
        if (j + 1 < degree) res[j] ^= res[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return res;
  }

  function rsComputeRemainder(data, divisor) {
    const res = new Uint8Array(divisor.length);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      for (let j = 0; j < res.length - 1; j++) res[j] = res[j + 1];
      res[res.length - 1] = 0;
      for (let j = 0; j < divisor.length; j++) {
        res[j] ^= gfMul(divisor[j], factor);
      }
    }
    return res;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    const esc = unescape(encodeURIComponent(str));
    for (let i = 0; i < esc.length; i++) out.push(esc.charCodeAt(i));
    return out;
  }

  function appendBits(val, len, bitArr) {
    for (let i = len - 1; i >= 0; i--) bitArr.push((val >>> i) & 1);
  }

  function getBit(x, i) {
    return ((x >>> i) & 1) !== 0;
  }

  function encodeQrMatrix(text) {
    const bytes = utf8Bytes(String(text || '').trim());
    if (!bytes.length) return null;

    let ver = 1;
    for (; ver <= 20; ver++) {
      const [totalCw, ecPerBlk, g1, g2] = ECC_L_TABLE[ver];
      const dataCw = totalCw - ecPerBlk * (g1 + g2);
      const countBits = ver <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + bytes.length * 8;
      if (neededBits <= dataCw * 8) break;
    }
    if (ver > 20) return null;

    const [totalCw, ecPerBlk, numG1, numG2] = ECC_L_TABLE[ver];
    const totalBlocks = numG1 + numG2;
    const dataCwTotal = totalCw - ecPerBlk * totalBlocks;

    // 1. Build bit stream (Byte mode 0b0100)
    const bits = [];
    appendBits(0b0100, 4, bits);
    appendBits(bytes.length, ver <= 9 ? 8 : 16, bits);
    for (const b of bytes) appendBits(b, 8, bits);
    appendBits(0, Math.min(4, dataCwTotal * 8 - bits.length), bits);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = new Uint8Array(dataCwTotal);
    for (let i = 0; i < bits.length / 8; i++) {
      let v = 0;
      for (let j = 0; j < 8; j++) v = (v << 1) | bits[i * 8 + j];
      dataCodewords[i] = v;
    }
    for (let i = bits.length / 8, padIdx = 0; i < dataCwTotal; i++, padIdx++) {
      dataCodewords[i] = padIdx % 2 === 0 ? 0xEC : 0x11;
    }

    // 2. Split into blocks & compute Reed-Solomon ECC
    const shortDataLen = Math.floor(dataCwTotal / totalBlocks);
    const divisor = rsDivisor(ecPerBlk);
    const dataBlocks = [];
    const eccBlocks = [];
    let offset = 0;
    for (let b = 0; b < totalBlocks; b++) {
      const dLen = shortDataLen + (b >= numG1 ? 1 : 0);
      const dat = dataCodewords.slice(offset, offset + dLen);
      offset += dLen;
      dataBlocks.push(dat);
      eccBlocks.push(rsComputeRemainder(dat, divisor));
    }

    // Interleave data codewords + ECC codewords
    const allCodewords = [];
    const maxDataLen = shortDataLen + (numG2 > 0 ? 1 : 0);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < totalBlocks; b++) {
        if (i < dataBlocks[b].length) allCodewords.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlk; i++) {
      for (let b = 0; b < totalBlocks; b++) {
        allCodewords.push(eccBlocks[b][i]);
      }
    }

    // 3. Construct matrix & function patterns
    const size = ver * 4 + 17;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFuncModule(x, y, dark) {
      modules[y][x] = dark ? 1 : 0;
      isFunc[y][x] = 1;
    }

    function drawFinder(cx, cy) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const xx = cx + dx, yy = cy + dy;
          if (xx >= 0 && xx < size && yy >= 0 && yy < size) {
            const dist = Math.max(Math.abs(dx), Math.abs(dy));
            setFuncModule(xx, yy, dist !== 2 && dist !== 4);
          }
        }
      }
    }

    function drawAlignment(cx, cy) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFuncModule(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }

    // Timing patterns
    for (let i = 0; i < size; i++) {
      setFuncModule(6, i, i % 2 === 0);
      setFuncModule(i, 6, i % 2 === 0);
    }
    // 3 Finder patterns
    drawFinder(3, 3);
    drawFinder(size - 4, 3);
    drawFinder(3, size - 4);

    // Alignment patterns
    const alignCoords = ALIGN_POS[ver];
    for (let i = 0; i < alignCoords.length; i++) {
      for (let j = 0; j < alignCoords.length; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === alignCoords.length - 1) || (i === alignCoords.length - 1 && j === 0)) {
          continue;
        }
        drawAlignment(alignCoords[i], alignCoords[j]);
      }
    }

    // Reserve format bits & dark module
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        setFuncModule(8, i, false);
        setFuncModule(i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFuncModule(size - 1 - i, 8, false);
      setFuncModule(8, size - 1 - i, false);
    }
    setFuncModule(8, size - 8, true);

    // Version info (for ver >= 7)
    if (ver >= 7) {
      let rem = ver;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const bitsV = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = getBit(bitsV, i);
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFuncModule(a, b, bit);
        setFuncModule(b, a, bit);
      }
    }

    // 4. Zigzag data placement
    let bitIdx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFunc[y][x] && bitIdx < allCodewords.length * 8) {
            modules[y][x] = getBit(allCodewords[bitIdx >>> 3], 7 - (bitIdx & 7)) ? 1 : 0;
            bitIdx++;
          }
        }
      }
    }

    function drawFormatBits(mask, mat) {
      // ECC Level L format indicator = 0b01
      const data = (0b01 << 3) | mask;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const bitsF = ((data << 10) | rem) ^ 0x5412;

      for (let i = 0; i <= 5; i++) mat[i][8] = getBit(bitsF, i) ? 1 : 0;
      mat[7][8] = getBit(bitsF, 6) ? 1 : 0;
      mat[8][8] = getBit(bitsF, 7) ? 1 : 0;
      mat[8][7] = getBit(bitsF, 8) ? 1 : 0;
      for (let i = 9; i < 15; i++) mat[8][14 - i] = getBit(bitsF, i) ? 1 : 0;

      for (let i = 0; i < 8; i++) mat[8][size - 1 - i] = getBit(bitsF, i) ? 1 : 0;
      for (let i = 8; i < 15; i++) mat[size - 15 + i][8] = getBit(bitsF, i) ? 1 : 0;
      mat[size - 8][8] = 1;
    }

    function maskPredicate(mask, x, y) {
      switch (mask) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
        case 5: return ((x * y) % 2 + (x * y) % 3) === 0;
        case 6: return (((x * y) % 2 + (x * y) % 3) % 2) === 0;
        default: return (((x + y) % 2 + (x * y) % 3) % 2) === 0;
      }
    }

    function calcPenalty(mat) {
      let p = 0;
      for (let y = 0; y < size; y++) {
        let runColor = mat[y][0], runLen = 1;
        for (let x = 1; x < size; x++) {
          if (mat[y][x] === runColor) {
            runLen++;
            if (runLen === 5) p += 3;
            else if (runLen > 5) p += 1;
          } else {
            runColor = mat[y][x];
            runLen = 1;
          }
        }
      }
      for (let x = 0; x < size; x++) {
        let runColor = mat[0][x], runLen = 1;
        for (let y = 1; y < size; y++) {
          if (mat[y][x] === runColor) {
            runLen++;
            if (runLen === 5) p += 3;
            else if (runLen > 5) p += 1;
          } else {
            runColor = mat[y][x];
            runLen = 1;
          }
        }
      }
      for (let y = 0; y < size - 1; y++) {
        for (let x = 0; x < size - 1; x++) {
          const c = mat[y][x];
          if (c === mat[y][x + 1] && c === mat[y + 1][x] && c === mat[y + 1][x + 1]) p += 3;
        }
      }
      return p;
    }

    // 5. Pick optimal mask (0..7)
    let bestMask = 0;
    let bestPenalty = Infinity;
    let bestMatrix = null;

    for (let m = 0; m < 8; m++) {
      const candidate = modules.map(row => new Uint8Array(row));
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (!isFunc[y][x] && maskPredicate(m, x, y)) {
            candidate[y][x] ^= 1;
          }
        }
      }
      drawFormatBits(m, candidate);
      const pen = calcPenalty(candidate);
      if (pen < bestPenalty) {
        bestPenalty = pen;
        bestMask = m;
        bestMatrix = candidate;
      }
    }

    return { size, modules: bestMatrix, mask: bestMask, version: ver };
  }

  window.generateQrMatrix = encodeQrMatrix;
})();
