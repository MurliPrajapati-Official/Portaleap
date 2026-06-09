import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

// @ts-ignore - Import PDF worker as static asset URL via Vite loader to avoid CDN supply-chain dependencies
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

interface PdfViewerProps {
  url: string;
  pageNumber?: number;
  onLoad?: (dimensions: { width: number; height: number; numPages: number }) => void;
}

export function PdfViewer({ url, pageNumber = 1, onLoad }: PdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let renderTask: any;
    let active = true;
    
    async function renderPdf() {
      if (!canvasRef.current || !url) return;
      try {
        setLoading(true);
        setErrorMsg(null);

        // Fetch PDF as array buffer to bypass pdf.js cross-origin issues and get detailed logs
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`Failed to download PDF (HTTP ${response.status}: ${response.statusText})`);
        }
        const arrayBuffer = await response.arrayBuffer();

        if (!active) return;

        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        const page = await pdf.getPage(pageNumber);
        
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (!context) return;
        
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        if (onLoad) {
          onLoad({ width: viewport.width, height: viewport.height, numPages: pdf.numPages });
        }

        const renderContext: any = {
          canvasContext: context,
          viewport: viewport
        };
        
        renderTask = page.render(renderContext);
        await renderTask.promise;
      } catch (e: any) {
        console.error("Error rendering PDF:", e);
        if (active) {
          setErrorMsg(e.message || "Failed to render PDF. This may be due to a CORS policy restriction or connection error.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    renderPdf();

    return () => {
      active = false;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [url, pageNumber]);

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#f5f5f7', borderRadius: '8px', overflow: 'hidden' }}>
      {loading && (
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: '#1d1d1f', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <div style={{ border: '2px solid rgba(0,0,0,0.1)', borderTop: '2px solid #0071e3', borderRadius: '50%', width: '24px', height: '24px', animation: 'spin 1s linear infinite' }}></div>
          <span style={{ fontSize: '14px', fontWeight: 500 }}>Loading PDF...</span>
        </div>
      )}
      
      {errorMsg && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', textAlign: 'center', background: '#fff' }}>
          <span style={{ fontSize: '32px', marginBottom: '12px' }}>⚠️</span>
          <h4 style={{ color: '#ff2047', margin: '0 0 8px 0', fontSize: '16px', fontWeight: 600 }}>Unable to Load PDF</h4>
          <p style={{ color: '#a1a4a5', fontSize: '13px', maxWidth: '320px', lineHeight: 1.5, margin: 0 }}>{errorMsg}</p>
          <div style={{ marginTop: '16px', background: 'rgba(59, 158, 255, 0.05)', border: '1px solid rgba(59, 158, 255, 0.1)', borderRadius: '6px', padding: '10px 14px', fontSize: '12px', color: '#3b9eff', maxWidth: '360px' }}>
            <strong>Developer Tip:</strong> Ensure that your Supabase Storage Bucket CORS settings allow requests from `http://localhost:5173`.
          </div>
        </div>
      )}

      <canvas ref={canvasRef} style={{ display: errorMsg ? 'none' : 'block', width: '100%', height: '100%' }} />

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}} />
    </div>
  );
}
