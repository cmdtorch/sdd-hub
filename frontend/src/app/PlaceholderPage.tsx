import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';

/** A page whose content later task groups build; it shows the translated title. */
export function PlaceholderPage({ titleKey, subtitleKey }: { titleKey: ParseKeys; subtitleKey?: ParseKeys }) {
  const { t } = useTranslation();
  return (
    <section className="page">
      <div className="page__head">
        <h1 className="page__title">{t(titleKey)}</h1>
        <p className="page__subtitle">{subtitleKey ? t(subtitleKey) : t('common.notBuilt')}</p>
      </div>
    </section>
  );
}
