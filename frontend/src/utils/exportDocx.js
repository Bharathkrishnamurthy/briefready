import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { CATEGORY_LABELS } from './formatters.js';

export async function exportSnapshotToDocx(snapshot) {
  const stats = snapshot?.st || { c: 0, u: 0, m: 0, qv: 0, qc: 0 };
  const total = Math.max(1, stats.c + stats.u + stats.m);
  const clearPct = Math.round((stats.c / total) * 100);
  const confirmedReqs = (snapshot?.req || []).filter((r) => r.status === 'confirmed');

  const children = [
    new Paragraph({
      text: 'BRIEFREADY · CLIENT SCOPE SIGN-OFF BRIEF',
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: `BRIEFREADY  ·  CLIENT SCOPE SIGN-OFF BRIEF  (${snapshot?.p || 'General Website'})`,
          bold: true,
          size: 18,
          color: '4338CA',
        }),
      ],
    }),
    new Paragraph({
      text: snapshot?.t || 'Project Brief',
      heading: HeadingLevel.TITLE,
      spacing: { after: 140 },
    }),
    new Paragraph({
      spacing: { after: 220 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '18181B' } },
      children: [
        new TextRun({
          text: `Scope Clarity: ${clearPct}% (${stats.c}/${stats.c + stats.u + stats.m})   |   Verified Quotes: ${stats.qv}/${stats.qc} verbatim   |   Open TBC: ${stats.u + stats.m}`,
          size: 20,
          color: '3F3F46',
        }),
      ],
    }),
    new Paragraph({
      text: `1. Confirmed Scope & Source Evidence (${confirmedReqs.length})`,
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 100 },
    }),
  ];

  if (confirmedReqs.length === 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'No requirements are fully confirmed yet. Please review open questions below before kickoff.',
            italics: true,
            color: '71717A',
          }),
        ],
        spacing: { after: 140 },
      }),
    );
  } else {
    for (const r of confirmedReqs) {
      const cat = CATEGORY_LABELS[r.cat] || r.cat;
      const turnTag = r.turn ? ` [Turn ${r.turn} Reply]` : r.user ? ' [Confirmed in Call]' : '';
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 30 },
          children: [
            new TextRun({ text: 'Confirmed ', bold: true, color: '047857' }),
            new TextRun({ text: `(${cat})${turnTag}: `, color: '52525B', size: 19 }),
            new TextRun({ text: r.title, bold: true }),
          ],
        }),
      );
      if (r.quote) {
        children.push(
          new Paragraph({
            indent: { left: 320 },
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: `"${r.quote}"`,
                italics: true,
                color: '3F3F46',
                size: 19,
              }),
            ],
          }),
        );
      }
    }
  }

  // 2. Project Brief Summary table
  children.push(
    new Paragraph({
      text: '2. Project Brief Summary',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 100 },
    }),
  );

  const briefRows = (snapshot?.bf || []).map(
    (f) =>
      new TableRow({
        children: [
          new TableCell({
            width: { size: 35, type: WidthType.PERCENTAGE },
            children: [new Paragraph({ children: [new TextRun({ text: f.label, bold: true, size: 19 })] })],
          }),
          new TableCell({
            width: { size: 65, type: WidthType.PERCENTAGE },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: f.value || 'To be confirmed',
                    size: 19,
                    italics: !f.ok && (f.value || '').toLowerCase() === 'to be confirmed',
                    color: !f.ok && (f.value || '').toLowerCase() === 'to be confirmed' ? 'BE123C' : '18181B',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
  );
  if (briefRows.length > 0) {
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: briefRows }));
  }

  // 3. Deliverables Checklist
  children.push(
    new Paragraph({
      text: '3. Agreed Deliverables Checklist',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 100 },
    }),
  );
  for (const c of snapshot?.chk || []) {
    const box = c.done ? '[x]' : '[ ]';
    const tag = c.status === 'confirmed' ? 'Confirmed' : 'To be confirmed';
    children.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new TextRun({ text: `${box}  ${c.label}  `, size: 19 }),
          new TextRun({
            text: `(${tag})`,
            bold: true,
            size: 18,
            color: c.status === 'confirmed' ? '047857' : 'BE123C',
          }),
        ],
      }),
    );
  }

  // 4. Open Questions
  if ((snapshot?.qs || []).length > 0) {
    children.push(
      new Paragraph({
        text: `4. Open Questions Awaiting Client Confirmation (${snapshot.qs.length})`,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 100 },
      }),
    );
    snapshot.qs.forEach((q, idx) => {
      children.push(
        new Paragraph({
          spacing: { after: 55 },
          children: [
            new TextRun({ text: `${idx + 1}. [${(q.risk || 'medium').toUpperCase()}] `, bold: true, size: 19 }),
            new TextRun({ text: q.question, size: 19 }),
          ],
        }),
      );
    });
  }

  // 5. Original Request (Verbatim)
  children.push(
    new Paragraph({
      text: '5. Source Messages (Verbatim Record)',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 80 },
    }),
    new Paragraph({
      spacing: { after: 120 },
      children: [new TextRun({ text: snapshot?.src || '', size: 19, color: '3F3F46' })],
    }),
  );
  for (const h of snapshot?.th || []) {
    children.push(
      new Paragraph({
        spacing: { before: 80, after: 20 },
        children: [
          new TextRun({ text: `Turn ${h.turn} Client Reply (Verbatim):`, bold: true, size: 18, color: '4338CA' }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: h.text || '', size: 19, color: '3F3F46' })],
      }),
    );
  }

  // 6. Signature Block
  children.push(
    new Paragraph({
      text: '6. Pre-Kickoff Approval & Sign-Off',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 240, after: 80 },
    }),
    new Paragraph({
      text: 'Items marked "To be confirmed" remain out of scope until clarified in writing.',
      spacing: { after: 160 },
    }),
    new Paragraph({
      spacing: { after: 100 },
      alignment: AlignmentType.LEFT,
      children: [new TextRun({ text: 'Client Name / Title / Signature / Date:  ________________________________________', size: 19 })],
    }),
    new Paragraph({
      spacing: { after: 60 },
      alignment: AlignmentType.LEFT,
      children: [new TextRun({ text: 'Delivery Team Signature / Date:          ________________________________________', size: 19 })],
    }),
  );

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(doc);
  const slug = (snapshot?.t || 'briefready-signoff')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'briefready'}-signoff.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
