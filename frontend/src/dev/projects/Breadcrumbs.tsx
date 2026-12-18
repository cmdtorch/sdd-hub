import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { InHeader } from '../../app/headerSlot';
import { paths } from '../../app/paths';

/** "Hub / Projects / <current>": each part but the last opens its page. */
export function Breadcrumbs({ current }: { current: string }) {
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
        <li>
          <Link to={paths.projects} className="breadcrumbs__link">
            {t('projects.title')}
          </Link>
        </li>
        <li>
          <span className="breadcrumbs__current" aria-current="page">
            {current}
          </span>
        </li>
      </ol>
    </nav>
    </InHeader>
  );
}
