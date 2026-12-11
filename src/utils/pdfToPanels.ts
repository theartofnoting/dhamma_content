import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export const MAX_PDF_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB optional original PDF download
export const MAX_PDF_COMIC_PAGES = 40;

export interface PdfConversionOptions {
  maxPages?: number;
  maxWidthPx?: number;
  quality?: number;
  onProgress?: (currentPage: number, totalPages: number) => void;
}

export interface PdfConversionResult {
  pageFiles: File[];
  totalPages: number;
  truncated: boolean;
}

function canvasToImageBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.size > 0) {
          resolve({ blob: webpBlob, ext: "webp" });
          return;
        }
        canvas.toBlob(
          (jpegBlob) => {
            if (jpegBlob && jpegBlob.size > 0) {
              resolve({ blob: jpegBlob, ext: "jpg" });
              return;
            }
            reject(new Error("Failed to encode PDF page image."));
          },
          "image/jpeg",
          quality
        );
      },
      "image/webp",
      quality
    );
  });
}

/**
 * Renders every page of a user-selected PDF comic/guide directly in the browser
 * into crisp, compact WebP image Files ready for multi-panel swipeable viewing.
 */
export async function renderPdfFileToPanelFiles(
  file: File,
  options: PdfConversionOptions = {}
): Promise<PdfConversionResult> {
  const maxPages = options.maxPages ?? MAX_PDF_COMIC_PAGES;
  const maxWidthPx = options.maxWidthPx ?? 1400;
  const quality = options.quality ?? 0.86;

  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  const pagesToRender = Math.min(totalPages, maxPages);
  const pageFiles: File[] = [];

  try {
    for (let pageNum = 1; pageNum <= pagesToRender; pageNum++) {
      options.onProgress?.(pageNum, pagesToRender);
      const page = await pdf.getPage(pageNum);

      const baseViewport = page.getViewport({ scale: 1 });
      const targetScale = Math.min(
        2.2,
        Math.max(1.0, maxWidthPx / Math.max(baseViewport.width, 1))
      );
      const viewport = page.getViewport({ scale: targetScale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        page.cleanup();
        throw new Error("Canvas 2D context is unavailable in this browser.");
      }

      // Fill opaque white backdrop so transparent PDF backgrounds never turn black
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        canvas,
        viewport,
      }).promise;

      const { blob, ext } = await canvasToImageBlob(canvas, quality);
      const paddedNum = String(pageNum).padStart(2, "0");
      const mimeType = ext === "webp" ? "image/webp" : "image/jpeg";
      pageFiles.push(
        new File([blob], `page_${paddedNum}.${ext}`, { type: mimeType })
      );

      // Release page and canvas backing store immediately
      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }

  return {
    pageFiles,
    totalPages,
    truncated: totalPages > maxPages,
  };
}
