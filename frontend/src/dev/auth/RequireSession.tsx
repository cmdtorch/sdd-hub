import { Navigate, Outlet } from 'react-router-dom';
import { UnauthorizedError } from '../../api/client';
import { useCurrentUser } from '../../api/session';
import { paths } from '../../app/paths';

/** Developer and admin pages: without a session (or after access is closed) the sign-in page opens. */
export function RequireSession() {
  const { error } = useCurrentUser();
  if (error instanceof UnauthorizedError) return <Navigate to={paths.login} replace />;
  return <Outlet />;
}

/** For a page whose own request answered 401: open the sign-in page. */
export function SignInRedirect() {
  return <Navigate to={paths.login} replace />;
}
