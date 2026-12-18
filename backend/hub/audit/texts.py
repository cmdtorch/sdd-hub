"""The English text of an audit event (audit-log :: Event texts). The website shows the
entries in the user's language from `kind` and `params`; this text is the reference."""

from collections.abc import Callable
from typing import Any

from hub.audit import events as e

ROLES = {"admin": "administrator", "developer": "developer"}
CLOSE_REASONS = {
    "expired": "expired",
    "archived": "change archived",
    "coding": "change moved on to writing code",
    "project archived": "project archived",
}
ACTORS = {"client": "Client by link", "hub": "Hub"}
NO_TEAMS = "no teams"


def _teams(names: list[str]) -> str:
    return ", ".join(names) if names else NO_TEAMS


TEXTS: dict[str, Callable[[dict[str, Any]], str]] = {
    e.USER_INVITED: lambda p: f"Invited {p['user']} as {ROLES.get(p['role'], p['role'])}",
    e.USER_ROLE_CHANGED: lambda p: f"Made {p['user']} {ROLES.get(p['role'], p['role'])}",
    e.USER_TEAMS_CHANGED: lambda p: f"Changed the teams of {p['user']} to {_teams(p['teams'])}",
    e.USER_ACCESS_CLOSED: lambda p: f"Closed the access of {p['user']}",
    e.TEAM_CREATED: lambda p: f"Created team «{p['team']}»",
    e.TEAM_RENAMED: lambda p: f"Renamed team «{p['old']}» to «{p['new']}»",
    e.TEAM_DELETED: lambda p: f"Deleted team «{p['team']}»",
    e.TEAM_MEMBER_ADDED: lambda p: f"Added {p['user']} to team «{p['team']}»",
    e.TEAM_MEMBER_REMOVED: lambda p: f"Removed {p['user']} from team «{p['team']}»",
    e.PROJECT_CREATED: lambda p: f"Created project «{p['project']}»",
    e.PROJECT_TEAMS_CHANGED: lambda p: f"Opened project {p['project']} to {_teams(p['teams'])}",
    e.PROJECT_MEMBER_ADDED: lambda p: f"Added {p['user']} to project {p['project']}",
    e.PROJECT_MEMBER_REMOVED: lambda p: f"Removed {p['user']} from project {p['project']}",
    e.PROJECT_TOKEN_REISSUED: lambda p: f"Reissued the token of project {p['project']}",
    e.PROJECT_ARCHIVED: lambda p: f"Archived project {p['project']}",
    e.LINK_CREATED: lambda p: f"Created link «{p['link']}» in {p['project']}",
    e.LINK_CLOSED: lambda p: f"Closed link «{p['link']}»",
    e.LINK_CLOSED_BY_HUB: lambda p: (
        f"Link «{p['link']}» closed: {CLOSE_REASONS.get(p['reason'], p['reason'])}"
    ),
    e.LINK_ANSWERS_SENT: lambda p: f"Sent answers in «{p['link']}» — {p['sent']} of {p['total']}",
}


def text_of(kind: str, params: dict[str, Any]) -> str:
    render = TEXTS.get(kind)
    try:
        return render(params) if render else kind
    except KeyError:
        return kind
