import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { clientPreviewUrl } from '../../app/paths';
import { ConfirmDialog } from '../projects/ConfirmDialog';
import type { LinkView } from './api';
import { useFormats } from './format';

function CopyButton({ text }: { text: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button type="button" className="button button--small" onClick={copy}>
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M9 9h10v10H9zM5 15V5h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
      {copied ? t('change.links.copied') : t('change.links.copy')}
    </button>
  );
}

function LinkCard({ link, onClose }: { link: LinkView; onClose: (link: LinkView) => void }) {
  const { t } = useTranslation();
  const formats = useFormats();
  const titleId = useId();
  const open = link.status === 'open';
  const progress = link.total ? Math.round((link.sent / link.total) * 100) : 0;
  return (
    <article className={open ? 'link-card' : 'link-card link-card--closed'} aria-labelledby={titleId}>
      <div className="link-card__head">
        <h3 id={titleId} className="link-card__name">
          {link.name}
        </h3>
        <span className={open ? 'status-badge status-badge--green' : 'status-badge status-badge--muted'}>
          {open ? t('change.links.open') : t('change.links.closed')}
        </span>
      </div>
      <div className="link-card__row">
        <span>{t('change.links.sent', { sent: link.sent, total: link.total })}</span>
        <span>
          {open
            ? t('change.links.until', { date: formats.dayMonthShort(link.expiresAt) })
            : t('change.links.closedOn', { date: formats.dayMonthShort(link.closedAt ?? link.expiresAt) })}
        </span>
      </div>
      {open && (
        <>
          <div className="progress" aria-hidden="true">
            <span className="progress__bar" style={{ width: `${progress}%` }} />
          </div>
          <p className="link-card__meta">
            {link.lastSentAt
              ? t('change.links.lastSent', { date: formats.dayMonthTime(link.lastSentAt), count: link.attachments })
              : t('change.links.noSends', { count: link.attachments })}
          </p>
          <div className="link-card__address">
            <span className="link-card__url mono" title={link.url}>
              {link.url}
            </span>
            <CopyButton text={link.url} />
          </div>
          <div className="link-card__actions">
            {/* The read-only preview of the client page: nothing can be changed or sent there. */}
            <a className="link" href={clientPreviewUrl(link.url)} target="_blank" rel="noopener noreferrer">
              {t('change.links.openAsClient')}
            </a>
            <button type="button" className="text-button text-button--danger" onClick={() => onClose(link)}>
              {t('change.links.close')}
            </button>
          </div>
        </>
      )}
    </article>
  );
}

/** The links of a change: status, "Sent N of M", the open-until date, the address with Copy, "Open as client" and close. */
export function LinksPanel({
  links,
  newLinkTo,
  onCloseLink,
}: {
  links: LinkView[];
  /** The new link form, or null when links cannot be created. */
  newLinkTo: string | null;
  onCloseLink: (link: LinkView) => Promise<void>;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const [closing, setClosing] = useState<LinkView | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    if (!closing) return;
    setBusy(true);
    setFailed(false);
    try {
      await onCloseLink(closing);
      setClosing(null);
    } catch {
      setFailed(true);
      setClosing(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="side-card" aria-labelledby={titleId}>
      <div className="side-card__head">
        <h2 id={titleId} className="side-card__title">
          {t('change.links.title')}
        </h2>
        {newLinkTo && (
          <Link to={newLinkTo} className="button button--small button--icon" aria-label={t('change.links.add')}>
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </Link>
        )}
      </div>
      {failed && (
        <p role="alert" className="notice notice--error">
          {t('change.links.closeFailed')}
        </p>
      )}
      {links.length === 0 ? (
        <p className="muted">{t('change.links.none')}</p>
      ) : (
        <div className="link-list">
          {links.map((link) => (
            <LinkCard key={link.id} link={link} onClose={setClosing} />
          ))}
        </div>
      )}
      {closing && (
        <ConfirmDialog
          title={t('change.links.confirmTitle', { name: closing.name })}
          text={t('change.links.confirmText')}
          confirmLabel={t('change.links.confirm')}
          danger
          busy={busy}
          onConfirm={confirm}
          onCancel={() => setClosing(null)}
        />
      )}
    </section>
  );
}
