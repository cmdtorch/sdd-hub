import { Navigate, Route, Routes, useParams, useSearchParams } from 'react-router-dom';
import { NotFoundError } from '../api/client';
import { CLIENT_PREVIEW_PARAM, clientLinkPath, clientPreviewUrl } from '../app/paths';
import { useClientPage } from './api';
import { ClientLinkPage } from './ClientLinkPage';
import { ClientReviewPage } from './ClientReview';
import { ClientClosedState, ClientLoadErrorState, ClientLoadingState, ClientNotFoundState } from './ClientStates';
import { ClientFileViewer } from './FileViewer';
import { ClientPreviewProvider, PreviewNotice } from './preview';
import { QuestionCardPage } from './QuestionCard';
import './client.css';

function ClientPages({ token, preview }: { token: string; preview: boolean }) {
  const query = useClientPage(token);
  const page = query.data;

  if (!page) {
    if (query.error instanceof NotFoundError) return <ClientNotFoundState />;
    if (query.error) return <ClientLoadErrorState onRetry={() => void query.refetch()} retrying={query.isFetching} />;
    return <ClientLoadingState />;
  }
  if (page.link.status === 'closed') return <ClientClosedState page={page} token={token} />;

  const home = preview ? clientPreviewUrl(clientLinkPath(token)) : clientLinkPath(token);
  return (
    <Routes>
      <Route index element={<ClientLinkPage page={page} token={token} />} />
      <Route path="q/:number" element={<QuestionCardPage page={page} token={token} />} />
      <Route path="review" element={<ClientReviewPage page={page} token={token} />} />
      <Route path="files/*" element={<ClientFileViewer page={page} token={token} />} />
      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  );
}

/**
 * The client side of a link, `/l/{token}/*`, without a session: the link page, the question
 * cards, the review page and the file viewer. Loads the link once; the pages share it.
 * `?preview=1` ("Open as client") shows the same pages read-only, with a preview notice.
 */
export function ClientApp() {
  const { token = '' } = useParams();
  const [search] = useSearchParams();
  const preview = search.get(CLIENT_PREVIEW_PARAM) === '1';

  return (
    <ClientPreviewProvider preview={preview}>
      {preview && <PreviewNotice />}
      <ClientPages token={token} preview={preview} />
    </ClientPreviewProvider>
  );
}
