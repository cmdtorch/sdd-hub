import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../i18n';

/** The top of the client pages: the Hub mark and the RU / EN / AZ switcher. */
export function ClientHeader() {
  const { t } = useTranslation();
  return (
    <header className="client-header">
      <span className="client-header__brand">
        <span className="client-header__logo" aria-hidden="true">
          H
        </span>
        <span className="client-header__name">{t('client.home')}</span>
      </span>
      <LanguageSwitcher />
    </header>
  );
}
