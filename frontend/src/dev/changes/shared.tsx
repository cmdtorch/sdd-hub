import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { InHeader } from '../../app/headerSlot';
import { paths } from '../../app/paths';
import './changes.css';

export interface Crumb {
  label: string;
  to?: string;
}

/** "Hub / Projects / <trail…>" ("Hub / <trail…>" without `projects`): like the projects' Breadcrumbs, with more levels (a change, a new link). */
export function TrailBreadcrumbs({ trail, projects = true }: { trail: Crumb[]; /** Show the "Projects" level. */ projects?: boolean }) {
  const { t } = useTranslation();
  return (
    <InHeader>
    <nav className="breadcrumbs" aria-label={t('breadcrumb.label')}>
      <ol className="breadcrumbs__list">
        <li>
          <Link to={paths.projects} className="breadcrumbs__link breadcrumbs__link--root">
            Hub
          </Link>
        </li>
        {projects && (
          <li>
            <Link to={paths.projects} className="breadcrumbs__link">
              {t('projects.title')}
            </Link>
          </li>
        )}
        {trail.map((crumb, index) => (
          <li key={index}>
            {crumb.to && index < trail.length - 1 ? (
              <Link to={crumb.to} className="breadcrumbs__link">
                {crumb.label}
              </Link>
            ) : (
              <span className="breadcrumbs__current" aria-current="page">
                {crumb.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
    </InHeader>
  );
}

/** A segmented filter: "Active 3 | Archived 2 | All 5". */
export function Segmented<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: Array<{ value: T; label: string; count: number }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          className="segmented__item"
          aria-pressed={item.value === value}
          onClick={() => onChange(item.value)}
        >
          {item.label} <span className="segmented__count">{item.count}</span>
        </button>
      ))}
    </div>
  );
}

/** "Active" (green) or "Archived" (grey). */
export function ChangeStatusBadge({ archived }: { archived: boolean }) {
  const { t } = useTranslation();
  return (
    <span className={archived ? 'status-badge status-badge--muted' : 'status-badge status-badge--green'}>
      {archived ? t('changes.status.archived') : t('changes.status.active')}
    </span>
  );
}

export function BranchIcon() {
  return (
    <svg className="icon branch-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M6 3v12m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm12-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 0a9 9 0 0 1-9 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The skeleton of a project page with "Getting changes from the repository…". */
export function ChangesSkeleton({ head = false }: { /** Also the page head: the title, a subtitle and the tabs. */ head?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="skeleton" aria-busy="true">
      {head && (
        <div className="skeleton__head" aria-hidden="true">
          <span className="skeleton__block skeleton__block--title" />
          <span className="skeleton__bar skeleton__bar--subtitle" />
          <div className="skeleton__pills">
            <span className="skeleton__block skeleton__block--pill" />
            <span className="skeleton__block skeleton__block--pill" />
            <span className="skeleton__block skeleton__block--pill skeleton__block--pill-short" />
          </div>
        </div>
      )}
      <div className="skeleton__table" aria-hidden="true">
        {[0, 1, 2].map((row) => (
          <div key={row} className="skeleton__row">
            <span className="skeleton__bar" />
            <span className="skeleton__bar" />
            <span className="skeleton__bar skeleton__bar--short" />
          </div>
        ))}
      </div>
      <p className="muted skeleton__text" role="status">
        {t('changes.loading')}
      </p>
    </div>
  );
}
