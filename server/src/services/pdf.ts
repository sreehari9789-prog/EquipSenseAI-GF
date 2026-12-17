import PDFDocument from 'pdfkit';
import { MaintenanceReport } from '../types.js';

export function renderReportPdfBuffer(report: MaintenanceReport): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band
    doc.rect(0, 0, doc.page.width, 78).fill('#0B1220');
    doc.fillColor('#FFB020').fontSize(10).font('Helvetica-Bold').text('EQUIPSENSE AI · BLUEPRINT CONTROL ROOM', 50, 22);
    doc.fillColor('#E8EEF8').fontSize(18).font('Helvetica-Bold').text(report.title || report.report_type, 50, 38, { width: 495 });

    doc.fillColor('#334155').fontSize(9).font('Helvetica').text(
      `Report ID: ${report.id}   |   Asset: ${report.equipment_name || 'Plant Fleet'}   |   Generated: ${report.created_at}`,
      50,
      94,
    );
    doc.moveTo(50, 112).lineTo(545, 112).strokeColor('#CBD5E1').stroke();

    let y = 126;
    const lines = report.content.split('\n');

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        y += 6;
        continue;
      }
      if (y > doc.page.height - 70) {
        doc.addPage();
        y = 50;
      }

      if (line.startsWith('# ')) {
        doc.fillColor('#0B1220').fontSize(15).font('Helvetica-Bold').text(line.slice(2), 50, y, { width: 495 });
        y = doc.y + 6;
      } else if (line.startsWith('## ')) {
        y += 4;
        doc.fillColor('#0F766E').fontSize(12).font('Helvetica-Bold').text(line.slice(3), 50, y, { width: 495 });
        y = doc.y + 4;
      } else if (line.startsWith('> ')) {
        doc.fillColor('#B45309').fontSize(9.5).font('Helvetica-Oblique').text(line.slice(2), 58, y, { width: 485 });
        y = doc.y + 6;
      } else {
        const clean = line.replace(/\*\*/g, '').replace(/`/g, '');
        doc.fillColor('#1E293B').fontSize(10).font('Helvetica').text(clean, 50, y, { width: 495, lineGap: 2 });
        y = doc.y + 3;
      }
    }

    doc.end();
  });
}
