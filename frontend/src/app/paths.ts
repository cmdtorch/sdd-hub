/** Addresses of the developer and admin pages. */
export const paths = {
  login: '/login',
  loginLink: '/login/link',
  projects: '/projects',
  newProject: '/projects/new',
  admin: '/admin',
  adminUsers: '/admin/users',
  adminNewUser: '/admin/users/new',
  adminTeams: '/admin/teams',
  adminProjects: '/admin/projects',
  adminLinks: '/admin/links',
  adminAudit: '/admin/audit',
} as const;

/** The page of a project (its "Changes" tab): `/p/{slug}`. */
export function projectPath(slug: string): string {
  return `/p/${encodeURIComponent(slug)}`;
}

/** The "Settings" tab of a project: `/p/{slug}/settings`. */
export function projectSettingsPath(slug: string): string {
  return `${projectPath(slug)}/settings`;
}

/** A user's admin page: `/admin/users/{id}`. */
export function adminUserPath(id: string): string {
  return `${paths.adminUsers}/${encodeURIComponent(id)}`;
}

/** A team's admin page: `/admin/teams/{id}`. */
export function adminTeamPath(id: string): string {
  return `${paths.adminTeams}/${encodeURIComponent(id)}`;
}

/** A project's admin page: `/admin/projects/{slug}`; with `editTeams` its teams editor opens (`?edit=teams`). */
export function adminProjectPath(slug: string, options: { editTeams?: boolean } = {}): string {
  const path = `${paths.adminProjects}/${encodeURIComponent(slug)}`;
  return options.editTeams ? `${path}?edit=teams` : path;
}

/** The admin Links page, filtered to one author (`?author={userId}`) or one project (`?project={slug}`). */
export function adminLinksPath(filter: { author?: string; project?: string } = {}): string {
  const params = new URLSearchParams();
  if (filter.author) params.set('author', filter.author);
  if (filter.project) params.set('project', filter.project);
  const search = params.toString();
  return search ? `${paths.adminLinks}?${search}` : paths.adminLinks;
}

/** A change page: `/p/{slug}/changes/{name}` (the address the kit is given). */
export function changePath(slug: string, name: string): string {
  return `${projectPath(slug)}/changes/${encodeURIComponent(name)}`;
}

/** The new link form of a change: `/p/{slug}/changes/{name}/links/new`. */
export function newLinkPath(slug: string, name: string): string {
  return `${changePath(slug, name)}/links/new`;
}

/** The client link page: `/l/{token}` (no session; the token is the credential). */
export function clientLinkPath(token: string): string {
  return `/l/${encodeURIComponent(token)}`;
}

/** A question card of the client link page: `/l/{token}/q/{number}`. */
export function clientQuestionPath(token: string, number: number): string {
  return `${clientLinkPath(token)}/q/${number}`;
}

/** The client review and send page: `/l/{token}/review`. */
export function clientReviewPath(token: string): string {
  return `${clientLinkPath(token)}/review`;
}

/** The client viewer of a file chosen for the link: `/l/{token}/files/{path}`. */
export function clientFilePath(token: string, path: string): string {
  return `${clientLinkPath(token)}/files/${path.split('/').map(encodeURIComponent).join('/')}`;
}

/** The query parameter of the read-only client preview ("Open as client"): `?preview=1`. */
export const CLIENT_PREVIEW_PARAM = 'preview';

/** The read-only preview of a client page: the address with `?preview=1`, kept across the client pages. */
export function clientPreviewUrl(address: string): string {
  return `${address}${address.includes('?') ? '&' : '?'}${CLIENT_PREVIEW_PARAM}=1`;
}
