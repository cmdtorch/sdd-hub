import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client';

export const TEAM_NAME_MAX = 100;

type NameError = 'required' | 'tooLong' | 'taken' | 'failed' | null;

export interface NameDialogProps {
  title: string;
  submitLabel: string;
  initial?: string;
  busy: boolean;
  /** The error of the last submit (a `409 name_taken` or `422` on `name` is shown under the field). */
  error: unknown;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}

function serverError(error: unknown): NameError {
  if (!error) return null;
  if (error instanceof ApiError && error.field === 'name') {
    if (error.code === 'name_taken') return 'taken';
    return /at most/i.test(error.message) ? 'tooLong' : 'required';
  }
  return 'failed';
}

/** The team name form in a modal: "Create team" and "Rename team". Cancel or Escape closes it. */
export function NameDialog({ title, submitLabel, initial = '', busy, error, onSubmit, onCancel }: NameDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const fieldId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const [name, setName] = useState(initial);
  const [localError, setLocalError] = useState<NameError>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancelRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // The mutation clears its error on the next submit.
  const shown = localError ?? serverError(error);

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = name.trim();
    if (!value) {
      setLocalError('required');
      return;
    }
    if (value.length > TEAM_NAME_MAX) {
      setLocalError('tooLong');
      return;
    }
    setLocalError(null);
    onSubmit(value);
  }

  const messages: Record<Exclude<NameError, null>, string> = {
    required: t('admin.teams.nameRequired'),
    tooLong: t('admin.teams.nameTooLong'),
    taken: t('admin.teams.nameTaken'),
    failed: t('admin.teams.failed'),
  };

  return (
    <div className="dialog-backdrop">
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} noValidate onSubmit={submit}>
        <h2 id={titleId} className="dialog__title">
          {title}
        </h2>
        <div className="field">
          <label htmlFor={fieldId} className="field__label">
            {t('admin.teams.name')}
          </label>
          <input
            ref={inputRef}
            id={fieldId}
            className="field__input"
            value={name}
            maxLength={TEAM_NAME_MAX}
            placeholder={t('admin.teams.namePlaceholder')}
            aria-invalid={shown && shown !== 'failed' ? true : undefined}
            aria-describedby={shown ? errorId : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          {shown && (
            <p id={errorId} className="field__error" role={shown === 'failed' ? 'alert' : undefined}>
              {messages[shown]}
            </p>
          )}
        </div>
        <div className="dialog__actions">
          <button type="button" className="button" onClick={onCancel} disabled={busy}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="button button--primary" disabled={busy}>
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
