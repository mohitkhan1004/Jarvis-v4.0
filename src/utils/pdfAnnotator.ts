import { PDFDocument, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
// @ts-ignore
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface AnnotationTarget {
  text: string;
  color?: string; // hex color or named color
}

export async function annotatePdf(
  base64Pdf: string, 
  targets: AnnotationTarget[]
): Promise<string> {
  const base64Data = base64Pdf.replace(/^data:application\/pdf;base64,/, '');
  const binaryString = atob(base64Data);
  const pdfBytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    pdfBytes[i] = binaryString.charCodeAt(i);
  }
  
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes });
  const pdfDoc = await loadingTask.promise;
  
  const pdfLibDoc = await PDFDocument.load(pdfBytes);
  const pages = pdfLibDoc.getPages();
  const numPages = pdfDoc.numPages;

  let matchFound = false;

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pdfLibPage = pages[pageNum - 1];

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const str = item.str.toLowerCase();
      
      for (const target of targets) {
        if (str.includes(target.text.toLowerCase()) && target.text.trim().length >= 2) {
          matchFound = true;
          const transform = item.transform; 
          const tx = transform[4];
          const ty = transform[5]; 
          const fontHeight = Math.abs(transform[3]); 
          const fontWidth = item.width;

          let r = 1, g = 0.92, b = 0.23; 
          if (target.color === 'red') { r = 1; g = 0.4; b = 0.4; }
          if (target.color === 'green') { r = 0.4; g = 1; b = 0.4; }
          if (target.color === 'blue') { r = 0.4; g = 0.8; b = 1; }

          pdfLibPage.drawRectangle({
            x: tx - 2,
            y: ty - 2,
            width: fontWidth + 4,
            height: fontHeight + 4,
            color: rgb(r, g, b),
            opacity: 0.45,
          });
          
          pdfLibPage.drawRectangle({
            x: tx - 6,
            y: ty - 2,
            width: 3,
            height: fontHeight + 4,
            color: rgb(r - 0.1, g - 0.2, b - 0.1),
            opacity: 1,
          });
        }
      }
    }
  }

  const modifiedPdfBytes = await pdfLibDoc.save();
  let binary = '';
  const len = modifiedPdfBytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(modifiedPdfBytes[i]);
  }
  const modifiedBase64 = btoa(binary);
  return `data:application/pdf;base64,${modifiedBase64}`;
}
