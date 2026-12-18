import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import type { FileView } from './api';
import { useFormats } from './format';

function FileIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function useKind() {
  const { t } = useTranslation();
  return (file: Pick<FileView, 'kind' | 'type'>) =>
    file.kind === 'other' ? file.type.toUpperCase() || '—' : t(`change.files.kinds.${file.kind}`);
}

/** "Markdown · 4 KB · service" */
export function useFileMeta() {
  const { t } = useTranslation();
  const formats = useFormats();
  const kind = useKind();
  return (file: Pick<FileView, 'kind' | 'type' | 'size'> & { service?: boolean }) =>
    [kind(file), formats.size(file.size), file.service ? t('change.files.service') : null].filter(Boolean).join(' · ');
}

const MIME: Record<FileView['kind'], string | null> = { pdf: 'application/pdf', image: null, markdown: 'text/markdown', other: null };

type Loaded = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; url: string; text: string | null };

/**
 * The file viewer of the change page: reads the file through the download address and shows a PDF, an image or
 * markdown (without raw HTML); other types only offer the download. The client's FileViewer may replace the body.
 */
export function FileViewerDialog({ file, url, onClose }: { file: FileView; url: string; onClose: () => void }) {
  const { t } = useTranslation();
  const titleId = useId();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (file.kind === 'other') return;
    const controller = new AbortController();
    let objectUrl: string | null = null;
    (async () => {
      try {
        const response = await fetch(url, { credentials: 'same-origin', signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const bytes = await response.arrayBuffer();
        const type = MIME[file.kind] ?? (response.headers.get('Content-Type') || 'application/octet-stream');
        const blob = new Blob([bytes], { type });
        const text = file.kind === 'markdown' ? new TextDecoder().decode(bytes) : null;
        objectUrl = URL.createObjectURL(blob);
        setLoaded({ state: 'ready', url: objectUrl, text });
      } catch (error) {
        if (!controller.signal.aborted) setLoaded({ state: 'failed' });
        void error;
      }
    })();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.kind, url]);

  let body;
  if (file.kind === 'other') body = <p className="muted">{t('change.files.noPreview')}</p>;
  else if (loaded.state === 'loading') body = <p className="muted">{t('common.loading')}</p>;
  else if (loaded.state === 'failed')
    body = (
      <p role="alert" className="notice notice--error">
        {t('change.files.viewFailed')}
      </p>
    );
  else if (file.kind === 'pdf') body = <iframe className="viewer__frame" title={file.path} src={loaded.url} />;
  else if (file.kind === 'image') body = <img className="viewer__image" src={loaded.url} alt={file.path} />;
  else
    body = (
      <div className="viewer__markdown">
        <ReactMarkdown skipHtml>{loaded.text ?? ''}</ReactMarkdown>
      </div>
    );

  return (
    <div className="dialog-backdrop">
      <div className="dialog viewer" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="viewer__head">
          <h2 id={titleId} className="dialog__title mono viewer__title">
            {file.path}
          </h2>
          <div className="viewer__actions">
            <a className="button button--small" href={url} download>
              {t('change.files.download')}
            </a>
            <button ref={closeRef} type="button" className="button button--small" onClick={onClose}>
              {t('change.files.close')}
            </button>
          </div>
        </div>
        <div className="viewer__body">{body}</div>
      </div>
    </div>
  );
}

/** The files of the latest upload: path, type, size, the links that show them; a file not uploaded yet does not open. */
export function FilesPanel({ files, onOpen }: { files: FileView[]; onOpen: (file: FileView) => void }) {
  const { t } = useTranslation();
  const titleId = useId();
  const meta = useFileMeta();
  return (
    <section className="side-card" aria-labelledby={titleId}>
      <h2 id={titleId} className="side-card__title">
        {t('change.files.title')}
      </h2>
      {files.length === 0 ? (
        <p className="muted">{t('change.files.none')}</p>
      ) : (
        <ul className="file-list">
          {files.map((file) => {
            const content = (
              <>
                <span className="file-list__icon">
                  <FileIcon />
                </span>
                <span className="file-list__body">
                  <span className="file-list__path mono">{file.path}</span>
                  <span className="file-list__meta">
                    {meta(file)}
                    {!file.uploaded && (
                      <>
                        {' · '}
                        <span className="file-list__missing">{t('change.files.notUploaded')}</span>
                      </>
                    )}
                  </span>
                  {file.links.map((link) => (
                    <span key={link.id} className="file-list__shown">
                      {t('change.files.shownIn', { name: link.name })}
                    </span>
                  ))}
                </span>
              </>
            );
            return (
              <li key={file.path}>
                {file.uploaded ? (
                  <button type="button" className="file-list__item" onClick={() => onOpen(file)}>
                    {content}
                  </button>
                ) : (
                  <div className="file-list__item file-list__item--disabled">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
