import { Trans, useTranslation } from 'react-i18next';

const DOCTOR_COMMAND = 'node openspec/tooling/bin/doctor.mjs';
const INSTALL_COMMAND = 'npx github:cmdtorch/sdd_kit#v0.10.0 install';

/** "How to connect the kit": the two `export` lines and how to check the connection. */
export function KitConnect({ lines, headingLevel = 3 }: { lines: string[]; headingLevel?: 2 | 3 }) {
  const { t } = useTranslation();
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="kit-connect">
      <Heading className="kit-connect__title">{t('kit.title')}</Heading>
      <pre className="code-block" data-testid="kit-connect">
        <code>{lines.join('\n')}</code>
      </pre>
      <p className="kit-connect__text">{t('kit.profileHint')}</p>
      <p className="kit-connect__label">
        <Trans i18nKey="kit.check" components={{ b: <strong /> }} />
      </p>
      <code className="code-inline">{DOCTOR_COMMAND}</code>
      <p className="kit-connect__label">{t('kit.install')}</p>
      <code className="code-inline">{INSTALL_COMMAND}</code>
    </div>
  );
}

/** The connection lines with a placeholder instead of the token (the full token is never shown again). */
export function maskedConnectLines(hubUrl: string, tokenPlaceholder: string): string[] {
  return [`export SDD_HUB_URL=${hubUrl}`, `export SDD_HUB_TOKEN=${tokenPlaceholder}`];
}
