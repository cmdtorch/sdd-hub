import type { TFunction } from 'i18next';
import { OTHER, type ClientAnswer, type ClientQuestion } from './api';

/** "2 KB", "1 MB"; null when the size is unknown. */
export function sizeText(size: number | null, t: TFunction): string | null {
  if (size === null || size === undefined) return null;
  if (size < 1024) return t('client.link.size.b', { n: size });
  if (size < 1024 * 1024) return t('client.link.size.kb', { n: Math.max(1, Math.round(size / 1024)) });
  return t('client.link.size.mb', { n: Math.round((size / (1024 * 1024)) * 10) / 10 });
}

/** "PDF", "Image", "Text" or "File". */
export function kindText(kind: string, t: TFunction): string {
  if (kind === 'pdf' || kind === 'image' || kind === 'markdown') return t(`client.link.kind.${kind}`);
  return t('client.link.kind.other');
}

/**
 * An answer as the client reads it: "C. CSV", "A. Account owner; B. Accountant; Other: finance director".
 * A letter whose option the latest upload no longer holds is shown alone.
 */
export function answerText(question: ClientQuestion, answer: Pick<ClientAnswer, 'letters' | 'other'>): string {
  return answer.letters
    .map((letter) => {
      const option = question.options.find((o) => o.letter === letter);
      if (letter === OTHER && answer.other) return `${option?.text || letter}: ${answer.other}`;
      return option ? `${letter}. ${option.text}` : letter;
    })
    .join('; ');
}
