import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** The place in the developer header where a page puts its breadcrumb (next to the logo, as in the mockups). */
export const HeaderSlotContext = createContext<HTMLElement | null>(null);

/** Renders `children` in the header slot of the layout; in place when the page has no layout (component tests). */
export function InHeader({ children }: { children: ReactNode }) {
  const slot = useContext(HeaderSlotContext);
  return slot ? createPortal(children, slot) : <>{children}</>;
}
