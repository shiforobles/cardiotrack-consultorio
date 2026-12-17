// Generador mínimo de PDF de texto (Helvetica, WinAnsi). Sin dependencias.
// Devuelve una cadena latin1: cada carácter es un byte del archivo.
function latin1(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFC')) {
    const code = ch.codePointAt(0) ?? 63;
    if (ch === '\u2013' || ch === '\u2014') out += '-';
    else if (ch === '\u2019' || ch === '\u2018') out += "'";
    else if (ch === '\u201c' || ch === '\u201d') out += '"';
    else if (ch === '\u2022') out += String.fromCharCode(149);
    else if (ch === '\u00b7') out += String.fromCharCode(183);
    else out += code < 256 ? ch : '?';
  }
  return out;
}
function escapePdf(text: string) { return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
export function wrapLines(text: string, width = 92): string[] {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    let line = raw.replace(/\t/g, '  ');
    if (!line) { out.push(''); continue; }
    while (line.length > width) {
      let cut = line.lastIndexOf(' ', width);
      if (cut < width * 0.5) cut = width;
      out.push(line.slice(0, cut));
      line = line.slice(cut).replace(/^ /, '');
    }
    out.push(line);
  }
  return out;
}
export type PdfLine = { text: string; bold?: boolean; size?: number };
export function buildPdf(lines: PdfLine[]): string {
  const perPage = 56, pages: PdfLine[][] = [];
  for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage));
  if (!pages.length) pages.push([{ text: '' }]);
  const objects: string[] = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  const kids: string[] = [];
  pages.forEach((page, i) => {
    const pageId = 5 + i * 2, contentId = pageId + 1;
    kids.push(`${pageId} 0 R`);
    let y = 800, stream = 'BT\n';
    for (const l of page) {
      const size = l.size ?? 10;
      stream += `/${l.bold ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 50 ${y} Tm (${escapePdf(latin1(l.text))}) Tj\n`;
      y -= size + 4;
    }
    stream += `/F1 8 Tf 1 0 0 1 50 30 Tm (${escapePdf(latin1(`Datos ficticios de prueba · página ${i + 1} de ${pages.length}`))}) Tj\nET`;
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  objects[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
  let body = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n';
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) { offsets[id] = body.length; body += `${id} 0 obj\n${objects[id]}\nendobj\n`; }
  const xref = body.length;
  body += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) body += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return body;
}
export function pdfDataUrl(pdf: string) { return 'data:application/pdf;base64,' + btoa(pdf); }
