import { useTranslation } from 'react-i18next';
import { chooseLanguage } from './createI18n';
import { SUPPORTED_LANGUAGES } from './languages';
import './LanguageSwitcher.css';

/** RU / EN / AZ buttons; the choice applies at once and is remembered in this browser. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage ?? i18n.language;
  return (
    <div role="group" aria-label={t('language.switcherLabel')} className={['language-switcher', className].filter(Boolean).join(' ')}>
      {SUPPORTED_LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={current === language}
          className="language-switcher__option"
          onClick={() => void chooseLanguage(i18n, language)}
        >
          {t(`language.${language}`)}
        </button>
      ))}
    </div>
  );
}
