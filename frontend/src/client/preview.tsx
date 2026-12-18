import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { clientPreviewUrl } from '../app/paths';
import { EyeIcon } from './icons';

/*
 * The read-only preview of the client pages ("Open as client" on the change page, `?preview=1`):
 * the pages show the link as the client sees it, every option, field and send button is disabled,
 * and no PUT or POST is ever made, so the client's draft stays as it was.
 */

const PreviewContext = createContext(false);

export function ClientPreviewProvider({ preview, children }: { preview: boolean; children: ReactNode }) {
  return <PreviewContext.Provider value={preview}>{children}</PreviewContext.Provider>;
}

/** Whether the client pages show the read-only preview. */
export function useClientPreview(): boolean {
  return useContext(PreviewContext);
}

/** Turns a client address into the one to go to: the preview keeps `?preview=1` across the client pages. */
export function useClientTo(): (path: string) => string {
  const preview = useClientPreview();
  return useCallback((path: string) => (preview ? clientPreviewUrl(path) : path), [preview]);
}

/** The notice on top of every client page of the preview. */
export function PreviewNotice() {
  const { t } = useTranslation();
  return (
    <p className="client-preview-notice" role="note">
      <EyeIcon />
      <span>{t('client.preview.notice')}</span>
    </p>
  );
}
