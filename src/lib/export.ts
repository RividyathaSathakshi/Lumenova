import type { LumenovaRecord } from './records';
import { PARAM_BY_KEY } from './urine';
import { entrySummary, KIND_LABEL, type JournalEntry } from './journal';

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

function csvCell(v: unknown) {
  const s = v === undefined || v === null ? '' : String(v);
  // Neutralise spreadsheet formulas and quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** One row per reading, so every parameter keeps its own source. */
export function exportCsv(records: LumenovaRecord[]) {
  const header = ['record_id', 'date_time', 'test', 'method', 'parameter', 'value', 'status_or_category', 'source', 'detection_confidence', 'control_darkness', 'test_darkness', 'tc_ratio', 'notes'];
  const rows: unknown[][] = [];
  for (const r of records) {
    if (r.type === 'urine') {
      const list = r.readings.length ? r.readings : [undefined];
      for (const x of list) {
        rows.push([
          r.id, r.createdAt, 'urine', r.method,
          x ? PARAM_BY_KEY[x.key].name : '', x?.level, x?.tone, x?.source,
          x?.confidence !== undefined ? x.confidence.toFixed(3) : '', '', '', '', r.notes,
        ]);
      }
    } else {
      rows.push([
        r.id, r.createdAt, 'ovulation', r.method, 'LH', '', r.category, r.method,
        '', r.c?.toFixed(3), r.t?.toFixed(3), r.ratio?.toFixed(3), r.notes,
      ]);
    }
  }
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `lumenova-records-${stamp()}.csv`);
}

export async function exportPdf(records: LumenovaRecord[]) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  let y = M;

  const ensure = (h: number) => {
    if (y + h > H - M) {
      doc.addPage();
      y = M;
    }
  };
  const text = (s: string, size: number, opts: { bold?: boolean; colour?: [number, number, number]; indent?: number } = {}) => {
    doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...(opts.colour ?? [40, 51, 47]));
    const lines = doc.splitTextToSize(s, W - M * 2 - (opts.indent ?? 0)) as string[];
    ensure(lines.length * size * 1.35);
    doc.text(lines, M + (opts.indent ?? 0), y);
    y += lines.length * size * 1.35;
  };

  doc.setFillColor(139, 121, 201);
  doc.rect(0, 0, W, 6, 'F');
  text('LUMENOVA', 10, { bold: true, colour: [111, 92, 178] });
  y += 4;
  text('My Records', 22, { bold: true });
  text(`Exported ${new Date().toLocaleString()} · ${records.length} record${records.length === 1 ? '' : 's'}`, 10, { colour: [110, 119, 115] });
  y += 6;
  text('Not a diagnosis. These readings come from test strip photos or manual entry and have not been clinically validated. Please discuss them with a healthcare professional.', 9, { colour: [110, 119, 115] });
  y += 14;

  for (const r of records) {
    ensure(70);
    doc.setDrawColor(231, 227, 241);
    doc.line(M, y - 6, W - M, y - 6);
    y += 8;
    text(`${r.type === 'urine' ? 'Urine test' : 'Ovulation test'} · ${new Date(r.createdAt).toLocaleString()}`, 12, { bold: true });
    text(r.method === 'camera' ? 'Method: camera analysis' : 'Method: entered by hand', 9, { colour: [110, 119, 115] });
    y += 2;
    if (r.type === 'urine') {
      for (const x of r.readings) {
        const conf = x.confidence !== undefined ? `, pad detection confidence ${Math.round(x.confidence * 100)}%` : '';
        text(`• ${PARAM_BY_KEY[x.key].name}: ${x.level} (${x.tone}; ${x.source === 'camera' ? 'camera' : 'entered by you'}${conf})`, 10, { indent: 8 });
      }
      if (!r.readings.length) text('• No readings', 10, { indent: 8 });
    } else {
      text(`• Category: ${r.category}`, 10, { indent: 8 });
      if (r.ratio !== undefined) {
        text(`• Control darkness ${r.c?.toFixed(2)}, test darkness ${r.t?.toFixed(2)}, T/C ratio ${r.ratio.toFixed(2)}`, 10, { indent: 8 });
      }
    }
    if (r.notes) text(`Notes: ${r.notes}`, 10, { indent: 8, colour: [74, 85, 81] });
    y += 12;
  }

  doc.save(`lumenova-records-${stamp()}.pdf`);
}

export function exportJournalCsv(entries: JournalEntry[]) {
  const header = ['date', 'type', 'details', 'note'];
  const rows = entries.map((e) => [e.date, KIND_LABEL[e.kind], entrySummary(e), e.note]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  download(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), `lumenova-journal-${stamp()}.csv`);
}
