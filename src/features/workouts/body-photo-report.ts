import { jsPDF } from 'jspdf';

type Report = {
  startDate: string;
  endDate: string;
  fileName: string;
  analysis: string;
  pairs: { angle: string; before: string; after: string }[];
};

export function saveBodyPhotoReport({ startDate, endDate, fileName, analysis, pairs }: Report) {
  const pdf = new jsPDF({ format: 'a4', compress: true, putOnlyUsedFonts: true });
  const margin = 16;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const bottom = pdf.internal.pageSize.getHeight() - margin;
  const textWidth = pageWidth - margin * 2;
  const heading = 'Relatório de evolução';
  pdf.setProperties({ title: heading, subject: 'Comparação de fotos de evolução · TUUDO' });
  pdf.setFont('helvetica', 'bold').setFontSize(21).text(heading, margin, 24);
  pdf.setFont('helvetica', 'normal').setFontSize(11).text(startDate + ' a ' + endDate, margin, 33);
  pdf.setFont('helvetica', 'bold').setFontSize(14).text('Análise da IA', margin, 48);
  pdf.setFont('helvetica', 'normal').setFontSize(11);
  let y = 56;
  const lines: string[] = pdf.splitTextToSize(analysis, textWidth);
  for (const line of lines) {
    if (y > bottom) {
      pdf.addPage();
      y = margin;
    }
    pdf.text(line, margin, y);
    y += 5.5;
  }

  const gap = 8;
  const columnWidth = (textWidth - gap) / 2;
  const imageHeight = 65;
  y += 8;
  for (const { angle, before, after } of pairs) {
    if (y + imageHeight + 16 > bottom) {
      pdf.addPage();
      y = margin;
    }
    pdf.setFont('helvetica', 'bold').setFontSize(13).text(angle, margin, y);
    const top = y + 5;
    for (const [index, image] of [before, after].entries()) {
      const x = margin + index * (columnWidth + gap);
      const info = pdf.getImageProperties(image);
      const scale = Math.min(columnWidth / info.width, imageHeight / info.height);
      const width = info.width * scale;
      const height = info.height * scale;
      pdf.addImage(image, 'JPEG', x + (columnWidth - width) / 2, top + (imageHeight - height) / 2, width, height);
      const caption = index === 0 ? startDate : endDate;
      pdf.setFont('helvetica', 'normal').setFontSize(10);
      pdf.text(caption, x + columnWidth / 2, top + imageHeight + 5, { align: 'center' });
    }
    y = top + imageHeight + 15;
  }

  pdf.save(fileName);
}
