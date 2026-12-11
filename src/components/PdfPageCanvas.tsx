import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

interface Props {
  blob: Blob;
  pageIndex: number;
  /** Page size in PDF points, reported once the page is loaded. */
  onPageSize?: (size: { width: number; height: number }) => void;
  onPageClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  children?: ReactNode;
}

/** Renders one PDF page to a canvas (pdf.js) with an overlay slot for field markers. */
export default function PdfPageCanvas({ blob, pageIndex, onPageSize, onPageClick, children }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy>();
  const [error, setError] = useState('');
  const sizeCb = useRef(onPageSize);
  sizeCb.current = onPageSize;

  useEffect(() => {
    let cancelled = false;
    let task: pdfjs.PDFDocumentLoadingTask | undefined;
    setDoc(undefined);
    setError('');
    blob
      .arrayBuffer()
      .then((buf) => {
        if (cancelled) return;
        task = pdfjs.getDocument({ data: new Uint8Array(buf) });
        return task.promise;
      })
      .then((d) => d && !cancelled && setDoc(d))
      .catch(() => !cancelled && setError('This PDF could not be displayed.'));
    return () => {
      cancelled = true;
      task?.destroy(); // frees the worker-side document too
    };
  }, [blob]);

  useEffect(() => {
    if (!doc || !canvasRef.current) return;
    let task: pdfjs.RenderTask | undefined;
    let cancelled = false;
    const canvas = canvasRef.current;
    doc.getPage(pageIndex + 1).then((page) => {
      if (cancelled) return;
      // pdf.js applies the page's /Rotate here, so size + clicks are in displayed space (what stampPdf expects)
      const base = page.getViewport({ scale: 1 });
      sizeCb.current?.({ width: base.width, height: base.height });
      const viewport = page.getViewport({ scale: 2 }); // 2x for a sharp page on high-DPI screens
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      task = page.render({ canvas, viewport });
      task.promise.catch(() => {}); // cancelled renders reject; nothing to report
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageIndex]);

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>;

  return (
    <div
      className="relative w-full cursor-crosshair overflow-hidden rounded-lg bg-white shadow ring-1 ring-slate-200"
      style={{ containerType: 'inline-size' }}
      onClick={onPageClick}
    >
      <canvas ref={canvasRef} className="block h-auto w-full" />
      {!doc && <p className="absolute inset-0 grid place-items-center text-slate-500">Loading page…</p>}
      {children}
    </div>
  );
}
