"""Sign-in routes of the website API.

- `POST /api/web/auth/email` `{email, language?}` → `200 {email}`, `403 access_denied`
- `POST /api/web/auth/email/consume` `{token}` → `200 {id, name, email, role, redirect}` with
  the session cookie; `400 link_expired`; `403 access_denied`
- `GET /api/web/auth/github` → `302` to GitHub
- `GET /api/web/auth/github/callback` → `303` to `/projects`, `/login?error=access_denied` or
  `/login?error=github_failed`
- `POST /api/web/auth/sign-out` → `204`
- `GET /api/web/me` → `{id, name, email, role}`, `401 unauthorized`
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from hub.auth import github
from hub.auth.admin import user_who_may_sign_in
from hub.auth.errors import WebError, access_denied, link_expired
from hub.auth.schemas import ConsumeRequest, EmailLinkRequest, EmailLinkSent, Me, SignedIn
from hub.auth.sessions import CurrentUser, end_session, start_session
from hub.auth.sign_in_tokens import consume_sign_in_token, issue_sign_in_token, sign_in_url
from hub.db import get_session
from hub.mail import MailError, pick_language
from hub.mail.letters import send_sign_in_letter
from hub.models import User

AFTER_SIGN_IN = "/projects"
LOGIN_PAGE = "/login"
DbSession = Annotated[AsyncSession, Depends(get_session)]

router = APIRouter(prefix="/api/web")


@router.get("/me")
async def me(user: CurrentUser) -> Me:
    return Me.of(user)


@router.post("/auth/email")
async def request_email_link(
    body: EmailLinkRequest,
    session: DbSession,
    accept_language: Annotated[str | None, Header()] = None,
) -> EmailLinkSent:
    user = await user_who_may_sign_in(session, body.email)
    if user is None:
        await session.rollback()
        raise access_denied()
    language = pick_language(body.language, accept_language)
    user.language = language
    token = await issue_sign_in_token(session, user, "sign_in")
    await session.commit()
    try:
        await send_sign_in_letter(user.email, sign_in_url(token), language)
    except MailError as error:
        raise WebError(503, "mail_failed", "The sign-in letter could not be sent") from error
    return EmailLinkSent(email=user.email)


@router.post("/auth/email/consume")
async def consume_email_link(
    body: ConsumeRequest, session: DbSession, response: Response
) -> SignedIn:
    """Open a sign-in or invitation link: the website's link page posts its token here."""
    user_id = await consume_sign_in_token(session, body.token)
    if user_id is None:
        await session.rollback()
        raise link_expired()
    stored = await session.get(User, user_id)
    user = await user_who_may_sign_in(session, stored.email) if stored is not None else None
    if user is None:
        await session.commit()  # the token stays used
        raise access_denied()
    await start_session(session, user, response)
    await session.commit()
    return SignedIn(**Me.of(user).model_dump(), redirect=AFTER_SIGN_IN)


@router.get("/auth/github")
async def github_start() -> RedirectResponse:
    if not github.is_configured():
        return RedirectResponse(f"{LOGIN_PAGE}?error=github_failed", status_code=303)
    authorization = github.start()
    response = RedirectResponse(authorization.url, status_code=302)
    response.set_cookie(
        github.STATE_COOKIE,
        authorization.state_cookie,
        max_age=github.STATE_MAX_AGE,
        path=github.STATE_COOKIE_PATH,
        httponly=True,
        samesite="lax",
        secure=github.callback_url().startswith("https://"),
    )
    return response


@router.get("/auth/github/callback")
async def github_callback(
    request: Request,
    session: DbSession,
    code: str | None = None,
    state: str | None = None,
) -> RedirectResponse:
    def finish(location: str) -> RedirectResponse:
        response = RedirectResponse(location, status_code=303)
        response.delete_cookie(github.STATE_COOKIE, path=github.STATE_COOKIE_PATH)
        return response

    failed = f"{LOGIN_PAGE}?error=github_failed"
    if not code or not github.state_matches(request.cookies.get(github.STATE_COOKIE), state):
        return finish(failed)
    try:
        emails = await github.verified_emails(code)
    except github.GitHubError:
        return finish(failed)

    user = None
    for email in emails:
        user = await user_who_may_sign_in(session, email)
        if user is not None:
            break
    if user is None:
        await session.rollback()
        return finish(f"{LOGIN_PAGE}?error=access_denied")

    response = finish(AFTER_SIGN_IN)
    await start_session(session, user, response)
    await session.commit()
    return response


@router.post("/auth/sign-out", status_code=204)
async def sign_out(request: Request, session: DbSession) -> Response:
    response = Response(status_code=204)
    await end_session(session, request, response)
    await session.commit()
    return response
