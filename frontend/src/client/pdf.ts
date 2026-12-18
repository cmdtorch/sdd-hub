/**
 * The pdf.js seam of the file viewer: loads pdf.js on demand and renders one page into a canvas.
 * Component tests replace this module (pdf.js does not run in jsdom).
 */

export interface PdfDocument {
  numPages: number;
  /** Draws page `number` (from 1) into the canvas, as wide as the canvas's container. */
  renderPage(number: number, canvas: HTMLCanvasElement): Promise<void>;
  destroy(): void;
}

export async function openPdf(data: ArrayBuffer): Promise<PdfDocument> {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  }
  const task = pdfjs.getDocument({ data: new Uint8Array(data) });
  const doc = await task.promise;
  return {
    numPages: doc.numPages,
    async renderPage(number, canvas) {
      const page = await doc.getPage(number);
      const natural = page.getViewport({ scale: 1 });
      const width = canvas.parentElement?.clientWidth || natural.width;
      const scale = (width / natural.width) * (window.devicePixelRatio || 1);
      const viewport = page.getViewport({ scale });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvas, viewport }).promise;
    },
    destroy() {
      void task.destroy();
    },
  };
}
