import { useTranslation } from 'react-i18next';

/** Padlock of "Visible to administrators only" and "no access to project". */
export function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

/** Pencil of the "Edit" button. */
export function PencilIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Open / Closed badge of a client link. */
export function LinkStatus({ open }: { open: boolean }) {
  const { t } = useTranslation();
  return (
    <span className={`status ${open ? 'status--open' : 'status--closed'}`}>
      {open ? t('admin.links.open') : t('admin.links.closed')}
    </span>
  );
}
