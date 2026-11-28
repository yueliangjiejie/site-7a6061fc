// A small, honest PDF writer: each scanned page becomes a JPEG XObject on an
// A4 sheet (auto, portrait or landscape, with the chosen margin). Pure
// TypeScript, no dependencies — built as byte arrays with a correct xref.

export type PdfPageInput = {
  jpeg: Uint8Array;
  width: number;
  height: number;
};

export type PdfOptions = {
  marginMm: number;
  orientation: "auto" | "portrait" | "landscape";
};

const A4: [number, number] = [595.28, 841.89]; // points
const MM_TO_PT = 72 / 25.4;

type Part = Uint8Array | string;

function enc(s: string): Uint8Array {
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i) & 0xff;
  return bytes;
}

function lengthOf(part: Part): number {
  return typeof part === "string" ? part.length : part.length;
}

function concat(parts: Part[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += lengthOf(p);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    const bytes = typeof p === "string" ? enc(p) : p;
    out.set(bytes, at);
    at += bytes.length;
  }
  return out;
}

function num(v: number): string {
  return (Math.round(v * 100) / 100).toString();
}

function pdfDate(d: Date): string {
  const p = (v: number) => String(v).padStart(2, "0");
  return `D:${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(
    d.getHours()
  )}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function sheetFor(
  imgW: number,
  imgH: number,
  orientation: PdfOptions["orientation"]
): [number, number] {
  if (orientation === "portrait") return A4;
  if (orientation === "landscape") return [A4[1], A4[0]];
  return imgW >= imgH ? [A4[1], A4[0]] : A4;
}

export function composePdf(
  pages: PdfPageInput[],
  options: PdfOptions
): Uint8Array {
  const n = pages.length;
  if (n === 0) throw new Error("no-pages");
  const margin = options.marginMm * MM_TO_PT;
  const now = pdfDate(new Date());

  const header = `%PDF-1.4\n%\xE2\xE3\xCF\xD3\n`;
  const body: Part[] = [header];
  const offsets: number[] = [];
  let at = lengthOf(header);

  const push = (...parts: Part[]): number => {
    const objNum = offsets.length + 1;
    offsets.push(at);
    for (const p of parts) {
      body.push(p);
      at += lengthOf(p);
    }
    return objNum;
  };

  // 1: catalog, 2: pages tree
  push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  const kids = pages.map((_, k) => `${3 + k * 3} 0 R`).join(" ");
  push(
    `2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${n} >>\nendobj\n`
  );

  pages.forEach((p, k) => {
    const pageObjNum = 3 + k * 3;
    const contentObjNum = pageObjNum + 1;
    const imageObjNum = pageObjNum + 2;

    const [pw, ph] = sheetFor(p.width, p.height, options.orientation);
    const availW = Math.max(1, pw - margin * 2);
    const availH = Math.max(1, ph - margin * 2);
    const scale = Math.min(availW / p.width, availH / p.height);
    const drawW = p.width * scale;
    const drawH = p.height * scale;
    const x = (pw - drawW) / 2;
    const y = (ph - drawH) / 2;

    const content = `q\n${num(drawW)} 0 0 ${num(drawH)} ${num(x)} ${num(
      y
    )} cm\n/Im${k} Do\nQ\n`;

    push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(
        pw
      )} ${num(ph)}] /Resources << /XObject << /Im${k} ${imageObjNum} 0 R >> >> /ProcSet [ /PDF /ImageC ] /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
    push(
      `${contentObjNum} 0 obj\n<< /Length ${lengthOf(content)} >>\nstream\n${content}endstream\nendobj\n`
    );
    push(
      `${imageObjNum} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`,
      p.jpeg,
      "\nendstream\nendobj\n"
    );
  });

  const infoObjNum = 3 + n * 3;
  push(
    `${infoObjNum} 0 obj\n<< /Producer (扫描工具 - browser scan) /CreationDate (${now}) /ModDate (${now}) >>\nendobj\n`
  );

  let xref = `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    xref += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  const startxref = at;
  const trailer = `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R /Info ${infoObjNum} 0 R >>\nstartxref\n${startxref}\n%%EOF\n`;

  return concat([...body, xref, trailer]);
}
