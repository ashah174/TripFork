import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { linesFromItems } from "./pdflines.js";

// Loaded only when someone picks a PDF (see pdfimport.jsx), because pdf.js is
// large. The legacy build also covers older phones.
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_PAGES = 80;

// Reads the PDF on the person's own device; the file is never uploaded.
export async function readPdfLines(file) {
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });

  try {
    const pdf = await task.promise;
    const lines = [];
    for (let number = 1; number <= Math.min(pdf.numPages, MAX_PAGES); number += 1) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      lines.push(...linesFromItems(content.items, number));
      page.cleanup();
    }
    return lines;
  } finally {
    await task.destroy();
  }
}
