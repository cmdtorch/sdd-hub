import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { clientLinkPath } from '../app/paths';
import type { ClientMaterial, ClientPage } from './api';
import { kindText, sizeText } from './format';
import { CloseIcon, DownloadIcon } from './icons';
import { openPdf, type PdfDocument } from './pdf';
import { useClientTo } from './preview';

type Loaded<T> = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; value: T };

/** Reads a file of the link from its address; `null` kinds are not read. */
function useFileBody<T>(url: string, read: ((response: Response) => Promise<T>) | null): Loaded<T> {
  const [loaded, setLoaded] = useState<Loaded<T>>({ state: 'loading' });
  const readRef = useRef(read);
  readRef.current = read;
  const enabled = read !== null;

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const value = await readRef.current!(response);
        if (!controller.signal.aborted) setLoaded({ state: 'ready', value });
      } catch {
        if (!controller.signal.aborted) setLoaded({ state: 'failed' });
      }
    })();
    return () => controller.abort();
  }, [url, enabled]);

  return loaded;
}

const readPdf = async (response: Response) => openPdf(await response.arrayBuffer());
const readText = (response: Response) => response.text();

/** The pages of a PDF one under another, each drawn by pdf.js into its own canvas. */
function PdfPages({ doc }: { doc: PdfDocument }) {
  const { t } = useTranslation();
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (let number = 1; number <= doc.numPages && !cancelled; number += 1) {
        const canvas = canvases.current[number - 1];
        if (canvas) await doc.renderPage(number, canvas).catch(() => undefined);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doc]);

  useEffect(() => () => doc.destroy(), [doc]);

  return (
    <div className="client-viewer__pages">
      {Array.from({ length: doc.numPages }, (_, index) => (
        <div key={index} className="client-viewer__page">
          <canvas
            ref={(canvas) => {
              canvases.current[index] = canvas;
            }}
            role="img"
            aria-label={t('client.viewer.page', { n: index + 1, total: doc.numPages })}
          />
        </div>
      ))}
    </div>
  );
}

function Failed() {
  const { t } = useTranslation();
  return (
    <p className="client-card-error" role="alert">
      {t('client.viewer.failed')}
    </p>
  );
}

function Loading() {
  const { t } = useTranslation();
  return <p className="client-state__text">{t('common.loading')}</p>;
}

function PdfBody({ material, onPages }: { material: ClientMaterial; onPages: (pages: number) => void }) {
  const loaded = useFileBody(material.url, readPdf);
  const pages = loaded.state === 'ready' ? loaded.value.numPages : null;
  useEffect(() => {
    if (pages !== null) onPages(pages);
  }, [pages, onPages]);
  if (loaded.state === 'loading') return <Loading />;
  if (loaded.state === 'failed') return <Failed />;
  return <PdfPages doc={loaded.value} />;
}

function MarkdownBody({ material }: { material: ClientMaterial }) {
  const loaded = useFileBody(material.url, readText);
  if (loaded.state === 'loading') return <Loading />;
  if (loaded.state === 'failed') return <Failed />;
  return (
    <div className="client-viewer__markdown">
      {/* No raw HTML: markdown only. */}
      <ReactMarkdown skipHtml>{loaded.value}</ReactMarkdown>
    </div>
  );
}

/**
 * `client-attachment-viewer` (U5): a file chosen for the link — PDF pages one under another, an
 * image or rendered markdown — with "Download" and "Close"; other files are offered for download only.
 */
function Viewer({ material, onClose }: { material: ClientMaterial; onClose: () => void }) {
  const { t } = useTranslation();
  const titleId = useId();
  const [pages, setPages] = useState<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const size = sizeText(material.size, t);
  const meta = [kindText(material.kind, t), pages !== null ? t('client.viewer.pages', { count: pages }) : null, size]
    .filter(Boolean)
    .join(' · ');

  let body;
  if (material.kind === 'pdf') body = <PdfBody material={material} onPages={setPages} />;
  else if (material.kind === 'markdown') body = <MarkdownBody material={material} />;
  else if (material.kind === 'image') body = <img className="client-viewer__image" src={material.url} alt={material.name} />;
  else body = <p className="client-viewer__only">{t('client.viewer.downloadOnly')}</p>;

  return (
    <div className="client-viewer-backdrop">
    <main className="client-viewer" aria-labelledby={titleId}>
      <header className="client-viewer__head">
        <span className="client-viewer__handle" aria-hidden="true" />
        <div className="client-viewer__heading">
          <h1 className="client-viewer__title" id={titleId}>
            {material.name}
          </h1>
          <p className="client-viewer__meta">{meta}</p>
        </div>
        <a className="client-icon-button" href={material.url} download={material.name} aria-label={t('client.viewer.download')}>
          <DownloadIcon />
        </a>
        <button type="button" className="client-icon-button client-icon-button--round" onClick={onClose} aria-label={t('client.viewer.close')}>
          <CloseIcon />
        </button>
      </header>
      <div className="client-viewer__body">{body}</div>
    </main>
    </div>
  );
}

function decode(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** `/l/{token}/files/{path}`: the viewer of a file chosen for the link; another path returns to the link page. */
export function ClientFileViewer({ page, token }: { page: ClientPage; token: string }) {
  const navigate = useNavigate();
  const to = useClientTo();
  const path = useParams()['*'] ?? '';
  const material = page.materials.find((m) => m.path === path || m.path === decode(path));
  if (!material) return <Navigate to={to(clientLinkPath(token))} replace />;
  return <Viewer key={material.path} material={material} onClose={() => navigate(to(clientLinkPath(token)))} />;
}
