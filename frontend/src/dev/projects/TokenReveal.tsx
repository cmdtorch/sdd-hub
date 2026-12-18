import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { IssuedToken } from './api';
import { KitConnect } from './KitConnect';

export interface TokenRevealProps {
  issued: IssuedToken;
  /** The heading of the reveal (an `h1` on the creation page, an `h3` in the settings). */
  heading: ReactNode;
  /** Buttons or links under the reveal. */
  actions: ReactNode;
}

/** The full token, shown once, with a "Copy" button and the kit connection lines. */
export function TokenReveal({ issued, heading, actions }: TokenRevealProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(issued.token);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="token-reveal">
      {heading}
      <p className="token-reveal__warning">{t('token.onceWarning')}</p>
      <div className="token-box token-box--full">
        <code className="token-box__value" data-testid="full-token">
          {issued.token}
        </code>
        <button type="button" className="button button--small" onClick={() => void copy()}>
          {copied ? t('token.copied') : t('token.copy')}
        </button>
      </div>
      <KitConnect lines={issued.connect} />
      <div className="token-reveal__actions">{actions}</div>
    </div>
  );
}
