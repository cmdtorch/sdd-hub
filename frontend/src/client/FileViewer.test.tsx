import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/AppRoutes';
import { renderWithProviders } from '../test/renderApp';
import { openPdf } from './pdf';
import { TOKEN, makeLink, serveFiles, serveLink, type FakeLink } from './testData';

// pdf.js does not run in jsdom: the viewer's pdf.js seam is replaced by a fake document.
vi.mock('./pdf', () => ({ openPdf: vi.fn() }));

const PDF_URL = `/api/client/${TOKEN}/files/sources/Export%20mockup.pdf`;
const MD_URL = `/api/client/${TOKEN}/files/sources/Roles.md`;

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function open(path = `/l/${TOKEN}`) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { path, languages: ['en'] },
  );
}

function withMaterials(): FakeLink {
  const link = makeLink();
  link.materials = [
    { path: 'sources/Export mockup.pdf', name: 'Export mockup.pdf', type: 'pdf', kind: 'pdf', size: 240 * 1024, url: PDF_URL },
    ...link.materials,
    {
      path: 'sources/screen.png',
      name: 'screen.png',
      type: 'png',
      kind: 'image',
      size: 1024 * 1024,
      url: `/api/client/${TOKEN}/files/sources/screen.png`,
    },
    {
      path: 'sources/data.xlsx',
      name: 'data.xlsx',
      type: 'xlsx',
      kind: 'other',
      size: 4096,
      url: `/api/client/${TOKEN}/files/sources/data.xlsx`,
    },
  ];
  return link;
}

function fakePdf(pages: number) {
  const renderPage = vi.fn(async (_n: number, _canvas: HTMLCanvasElement) => {});
  const destroy = vi.fn();
  vi.mocked(openPdf).mockResolvedValue({ numPages: pages, renderPage, destroy });
  return { renderPage, destroy };
}

async function openMaterial(name: RegExp) {
  const user = userEvent.setup();
  const materials = await screen.findByRole('list', { name: 'Materials' });
  await user.click(within(materials).getByRole('link', { name }));
  return user;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.mocked(openPdf).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('client attachment viewer', () => {
  // @scenario client-answering :: PDF opened
  it('shows the pages of "Export mockup.pdf" one under another with "Download" and "Close"', async () => {
    serveLink(withMaterials());
    const requested = serveFiles({ [PDF_URL]: { body: '%PDF-1.7 fake', type: 'application/pdf' } });
    const { renderPage } = fakePdf(3);
    open();

    await openMaterial(/Export mockup\.pdf/);

    expect(await screen.findByRole('heading', { level: 1, name: 'Export mockup.pdf' })).toBeInTheDocument();
    expect(await screen.findByText('PDF · 3 pages · 240 KB')).toBeInTheDocument();
    const pages = screen.getAllByRole('img', { name: /^Page \d of 3$/ });
    expect(pages.map((page) => page.getAttribute('aria-label'))).toEqual(['Page 1 of 3', 'Page 2 of 3', 'Page 3 of 3']);
    expect(pages.every((page) => page.tagName === 'CANVAS')).toBe(true);
    expect(renderPage.mock.calls.map(([n]) => n)).toEqual([1, 2, 3]);
    expect(renderPage.mock.calls.map(([, canvas]) => canvas)).toEqual(pages);
    expect(requested).toEqual([PDF_URL]);
    expect(screen.getByRole('link', { name: 'Download' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/l/${TOKEN}/files/sources/Export%20mockup.pdf`);
  });

  // @scenario client-answering :: Markdown rendered
  it('shows "Roles.md" formatted, without raw markdown or raw HTML', async () => {
    serveLink(withMaterials());
    serveFiles({
      [MD_URL]: { body: '# Roles\n\n- Account owner\n- Accountant\n\n<b>bold html</b>\n', type: 'text/markdown; charset=utf-8' },
    });
    const { container } = open();

    await openMaterial(/Roles\.md/);

    expect(await screen.findByRole('heading', { name: 'Roles' })).toBeInTheDocument();
    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Account owner', 'Accountant']);
    expect(screen.queryByText(/^# Roles/)).not.toBeInTheDocument();
    expect(container.querySelector('.client-viewer__markdown b')).toBeNull();
    expect(screen.getByText('Text · 2 KB')).toBeInTheDocument();
  });

  // @scenario client-answering :: File downloaded
  it('"Download" downloads the file under its original name from the link address', async () => {
    serveLink(withMaterials());
    serveFiles({ [MD_URL]: { body: '# Roles', type: 'text/markdown' } });
    open(`/l/${TOKEN}/files/sources/Roles.md`);

    const download = await screen.findByRole('link', { name: 'Download' });
    expect(download).toHaveAttribute('href', MD_URL);
    expect(download).toHaveAttribute('download', 'Roles.md');
  });

  // @scenario client-answering :: Viewer closed
  it('"Close" shows the link page again', async () => {
    serveLink(withMaterials());
    serveFiles({ [MD_URL]: { body: '# Roles', type: 'text/markdown' } });
    open();
    const user = await openMaterial(/Roles\.md/);

    await user.click(await screen.findByRole('button', { name: 'Close' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Invoice export: details' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^/l/${TOKEN}$`));
  });

  it('shows an image and offers other files for download only', async () => {
    serveLink(withMaterials());
    open(`/l/${TOKEN}/files/sources/screen.png`);

    const image = await screen.findByRole('img', { name: 'screen.png' });
    expect(image).toHaveAttribute('src', `/api/client/${TOKEN}/files/sources/screen.png`);
    expect(screen.getByText('Image · 1 MB')).toBeInTheDocument();
  });

  it('offers a file the viewer cannot show for download only', async () => {
    serveLink(withMaterials());
    open(`/l/${TOKEN}/files/sources/data.xlsx`);

    expect(await screen.findByText('This file can only be downloaded.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('download', 'data.xlsx');
  });

  it('says when the file could not be opened', async () => {
    serveLink(withMaterials());
    open(`/l/${TOKEN}/files/sources/Roles.md`);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not open the file. Try again or download it.');
  });

  it('opens no file that is not among the materials of the link', async () => {
    const { fetchMock } = serveLink(withMaterials());
    open(`/l/${TOKEN}/files/sources/secret.md`);

    expect(await screen.findByRole('heading', { level: 1, name: 'Invoice export: details' })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/files/'))).toBe(false);
  });
});
