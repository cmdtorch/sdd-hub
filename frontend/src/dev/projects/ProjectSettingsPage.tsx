import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { projectKey, projectsApi, projectsKey, type IssuedToken, type Project } from './api';
import { ConfirmDialog } from './ConfirmDialog';
import { KitConnect, maskedConnectLines } from './KitConnect';
import { MembersSection } from './MembersSection';
import { useCurrentProject } from './ProjectLayout';
import { TokenReveal } from './TokenReveal';

function KeyIcon() {
  return (
    <svg className="icon icon--large" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M14.5 9.5 20 4m-2 2 2 2m-5.5 1.5a4.5 4.5 0 1 1-6.4 6.4 4.5 4.5 0 0 1 6.4-6.4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9M18 3v4.5h-4.5M6 21v-4.5h4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function useProjectUpdate(slug: string) {
  const queryClient = useQueryClient();
  return (project: Project) => {
    queryClient.setQueryData(projectKey(slug), project);
    void queryClient.invalidateQueries({ queryKey: projectsKey, exact: true });
  };
}

function TokenCard({ project }: { project: Project }) {
  const { t } = useTranslation();
  const update = useProjectUpdate(project.slug);
  const [confirming, setConfirming] = useState(false);
  const [issued, setIssued] = useState<IssuedToken | null>(null);
  const reissue = useMutation({
    mutationFn: () => projectsApi.reissueToken(project.slug),
    onSuccess: (answer) => {
      update(answer.project);
      setConfirming(false);
      setIssued(answer);
    },
  });

  return (
    <section className="card settings-card" aria-labelledby="token-card-title">
      <h2 id="token-card-title" className="card__title card__title--icon">
        <KeyIcon />
        {t('settings.token.title')}
      </h2>
      <p className="card__text">{t('settings.token.text')}</p>

      {issued ? (
        <TokenReveal
          issued={issued}
          heading={<h3 className="token-reveal__title">{t('token.reissuedTitle')}</h3>}
          actions={
            <button type="button" className="button button--primary" onClick={() => setIssued(null)}>
              {t('token.done')}
            </button>
          }
        />
      ) : (
        <>
          <div className="token-box">
            <code className="token-box__value" aria-label={t('settings.token.current')}>
              {project.token.masked}
            </code>
          </div>
          <p className="field__hint">{t('settings.token.onceNote')}</p>
          <KitConnect lines={maskedConnectLines(window.location.origin, t('kit.tokenPlaceholder'))} />
          {reissue.isError && (
            <p role="alert" className="notice notice--error">
              {t('settings.token.failed')}
            </p>
          )}
          <button type="button" className="button" onClick={() => setConfirming(true)}>
            <RefreshIcon />
            {t('settings.token.reissue')}
          </button>
        </>
      )}

      {confirming && (
        <ConfirmDialog
          title={t('settings.token.confirmTitle')}
          text={t('settings.token.confirmText')}
          confirmLabel={t('settings.token.confirm')}
          danger
          busy={reissue.isPending}
          onConfirm={() => reissue.mutate()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

function ArchiveCard({ project }: { project: Project }) {
  const { t } = useTranslation();
  const update = useProjectUpdate(project.slug);
  const [confirming, setConfirming] = useState(false);
  const archive = useMutation({
    mutationFn: () => projectsApi.archive(project.slug),
    onSuccess: (answer) => {
      update(answer.project);
      setConfirming(false);
    },
  });

  return (
    <section className="card settings-card settings-card--danger" aria-labelledby="archive-card-title">
      <div className="settings-card__row">
        <div>
          <h2 id="archive-card-title" className="card__title">
            {t('settings.archive.title')}
          </h2>
          <p className="card__text">{project.archived ? t('settings.archive.archived') : t('settings.archive.text')}</p>
        </div>
        {!project.archived && (
          <button type="button" className="button button--danger" onClick={() => setConfirming(true)}>
            {t('settings.archive.button')}
          </button>
        )}
      </div>
      {archive.isError && (
        <p role="alert" className="notice notice--error">
          {t('settings.archive.failed')}
        </p>
      )}
      {confirming && (
        <ConfirmDialog
          title={t('settings.archive.confirmTitle')}
          text={t('settings.archive.confirmText')}
          confirmLabel={t('settings.archive.confirm')}
          danger
          busy={archive.isPending}
          onConfirm={() => archive.mutate()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

/** `dev-project-settings`: the masked token with reissue, the members, and archiving. */
export function ProjectSettingsPage() {
  const project = useCurrentProject();
  return (
    <div className="settings">
      <TokenCard project={project} />
      <MembersSection project={project} />
      <ArchiveCard project={project} />
    </div>
  );
}
