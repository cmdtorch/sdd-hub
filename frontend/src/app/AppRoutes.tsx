import { Navigate, Route, Routes } from 'react-router-dom';
import { HomePage } from '../pages/HomePage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { LoginLinkPage } from '../dev/auth/LoginLinkPage';
import { LoginPage } from '../dev/auth/LoginPage';
import { RequireSession } from '../dev/auth/RequireSession';
import { NewProjectPage } from '../dev/projects/NewProjectPage';
import { ProjectLayout } from '../dev/projects/ProjectLayout';
import { ChangePage } from '../dev/changes/ChangePage';
import { ChangesTab } from '../dev/changes/ChangesTab';
import { NewLinkPage } from '../dev/links/NewLinkPage';
import { ProjectSettingsPage } from '../dev/projects/ProjectSettingsPage';
import { ProjectsPage } from '../dev/projects/ProjectsPage';
import { InviteUserPage } from '../admin/users/InviteUserPage';
import { UserPage } from '../admin/users/UserPage';
import { UsersPage } from '../admin/users/UsersPage';
import { TeamPage } from '../admin/teams/TeamPage';
import { TeamsPage } from '../admin/teams/TeamsPage';
import { AdminProjectPage } from '../admin/projects/AdminProjectPage';
import { AdminProjectsPage } from '../admin/projects/AdminProjectsPage';
import { AdminLinksPage } from '../admin/links/AdminLinksPage';
import { AuditPage } from '../admin/audit/AuditPage';
import { ClientApp } from '../client/ClientApp';
import { AdminLayout } from './AdminLayout';
import { AppLayout } from './AppLayout';
import { paths } from './paths';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path={paths.login} element={<LoginPage />} />
      <Route path={paths.loginLink} element={<LoginLinkPage />} />
      <Route path="/l/:token/*" element={<ClientApp />} />
      <Route element={<RequireSession />}>
        <Route element={<AppLayout />}>
          <Route path={paths.projects} element={<ProjectsPage />} />
          <Route path={paths.newProject} element={<NewProjectPage />} />
          <Route path="/p/:slug" element={<ProjectLayout />}>
            <Route index element={<ChangesTab />} />
            <Route path="settings" element={<ProjectSettingsPage />} />
          </Route>
          <Route path="/p/:slug/changes/:change" element={<ChangePage />} />
          <Route path="/p/:slug/changes/:change/links/new" element={<NewLinkPage />} />
        </Route>
        <Route path={paths.admin} element={<AdminLayout />}>
          <Route index element={<Navigate to={paths.adminUsers} replace />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="users/new" element={<InviteUserPage />} />
          <Route path="users/:userId" element={<UserPage />} />
          <Route path="teams" element={<TeamsPage />} />
          <Route path="teams/:teamId" element={<TeamPage />} />
          <Route path="projects" element={<AdminProjectsPage />} />
          <Route path="projects/:slug" element={<AdminProjectPage />} />
          <Route path="links" element={<AdminLinksPage />} />
          <Route path="audit" element={<AuditPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
