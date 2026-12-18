import type { TFunction } from 'i18next';
import type { AuditEvent } from './api';

const str = (value: unknown): string => (value === undefined || value === null ? '' : String(value));
const names = (value: unknown): string[] => (Array.isArray(value) ? value.map(str) : []);

const REASONS: Record<string, 'expired' | 'archived' | 'coding' | 'projectArchived'> = {
  expired: 'expired',
  archived: 'archived',
  coding: 'coding',
  'project archived': 'projectArchived',
};

/** The text of an audit entry in the interface language, from its `kind` and `params`
 * (audit-log :: Event texts); an unknown kind shows the Hub's English `text`. */
export function eventText(t: TFunction, event: AuditEvent): string {
  const p = event.params;
  const role = () => {
    const value = str(p.role);
    return value === 'admin' || value === 'developer' ? t(`admin.audit.roles.${value}`) : value;
  };
  const teamsOr = (changed: () => string, cleared: () => string) =>
    names(p.teams).length > 0 ? changed() : cleared();
  const user = str(p.user);
  const project = str(p.project);
  const link = str(p.link);
  const team = str(p.team);
  const e = 'admin.audit.events';

  switch (event.kind) {
    case 'user.invited':
      return t(`${e}.userInvited`, { user, role: role() });
    case 'user.role_changed':
      return t(`${e}.userRoleChanged`, { user, role: role() });
    case 'user.teams_changed':
      return teamsOr(
        () => t(`${e}.userTeamsChanged`, { user, teams: names(p.teams).join(', ') }),
        () => t(`${e}.userTeamsCleared`, { user }),
      );
    case 'user.access_closed':
      return t(`${e}.userAccessClosed`, { user });
    case 'team.created':
      return t(`${e}.teamCreated`, { team });
    case 'team.renamed':
      return t(`${e}.teamRenamed`, { old: str(p.old), new: str(p.new) });
    case 'team.deleted':
      return t(`${e}.teamDeleted`, { team });
    case 'team.member_added':
      return t(`${e}.teamMemberAdded`, { user, team });
    case 'team.member_removed':
      return t(`${e}.teamMemberRemoved`, { user, team });
    case 'project.created':
      return t(`${e}.projectCreated`, { project });
    case 'project.teams_changed':
      return teamsOr(
        () => t(`${e}.projectTeamsChanged`, { project, teams: names(p.teams).join(', ') }),
        () => t(`${e}.projectTeamsCleared`, { project }),
      );
    case 'project.member_added':
      return t(`${e}.projectMemberAdded`, { user, project });
    case 'project.member_removed':
      return t(`${e}.projectMemberRemoved`, { user, project });
    case 'project.token_reissued':
      return t(`${e}.projectTokenReissued`, { project });
    case 'project.archived':
      return t(`${e}.projectArchived`, { project });
    case 'link.created':
      return t(`${e}.linkCreated`, { link, project });
    case 'link.closed':
      return t(`${e}.linkClosed`, { link });
    case 'link.closed_by_hub': {
      const key = REASONS[str(p.reason)];
      return t(`${e}.linkClosedByHub`, { link, reason: key ? t(`admin.audit.reasons.${key}`) : str(p.reason) });
    }
    case 'link.answers_sent':
      return t(`${e}.linkAnswersSent`, { link, sent: str(p.sent), total: str(p.total) });
    default:
      return event.text;
  }
}
