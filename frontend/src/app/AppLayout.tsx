import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AppHeader } from './AppHeader';
import { HeaderSlotContext } from './headerSlot';
import './layout.css';

/** Developer pages: the header (with the page's breadcrumb next to the logo) above the page on a grey background. */
export function AppLayout() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <div className="app-shell app-shell--dev">
      <AppHeader trailRef={setSlot} />
      <HeaderSlotContext.Provider value={slot}>
        <main className="app-main">
          <Outlet />
        </main>
      </HeaderSlotContext.Provider>
    </div>
  );
}
