"""Kit API: token authentication and the API version check (kit-api spec)."""

import pytest

from hub.models import Project
from hub.tokens import hash_token, new_project_token
from tests.kit.helpers import changes_of, kit_headers, question, questions_of, upload, upload_body

UPLOAD = "/api/v1/changes/add-export/upload"

# Every endpoint of the kit API: the version and token checks apply to each.
# (method, path, keyword arguments of the request). Add new endpoints here.
ENDPOINTS = [
    ("POST", UPLOAD, {"json": upload_body(questions=[question(1)])}),
    ("PUT", f"/api/v1/blobs/{'a' * 64}", {"content": b"bytes"}),
    ("GET", "/api/v1/changes/add-export", {}),
    ("GET", "/api/v1/answers/pending", {}),
    ("GET", "/api/v1/changes/add-export/answers?pending=1", {}),
    (
        "POST",
        "/api/v1/changes/add-export/answers/pulled",
        {"json": {"items": [{"question": 1, "answerId": "a-000000000000", "synced": "A"}]}},
    ),
    ("POST", "/api/v1/changes/add-export/archive", {}),
]
ENDPOINT_IDS = [f"{m} {p}" for m, p, _ in ENDPOINTS]


def each_endpoint(test):
    return pytest.mark.parametrize("endpoint", ENDPOINTS, ids=ENDPOINT_IDS)(test)


async def call(client, endpoint, headers):
    method, path, kwargs = endpoint
    return await client.request(method, path, headers=headers, **kwargs)


@pytest.fixture
async def lumen(factory):
    project = await factory.project(name="Lumen CRM")
    await factory.change(project=project, name="add-export", questions=3)
    return project


@pytest.fixture
async def other(factory):
    project = await factory.project(name="Other Shop")
    await factory.change(project=project, name="add-export", questions=3)
    return project


def _no_data(response) -> None:
    """A refused request carries no project data: only an error message."""
    assert response.json() == {"error": response.json()["error"]}
    assert "add-export" not in response.text
    assert "Lumen" not in response.text


# @scenario kit-api :: Valid token selects its project
async def test_valid_token_selects_its_project(client, db, lumen, other):
    body = upload_body(questions=[question(1, "Lumen only?")], branch="lumen-branch")

    response = await upload(client, lumen.plain_token, "add-export", body)

    assert response.status_code == 200
    assert response.json()["url"] == "http://testserver/p/lumen-crm/changes/add-export"
    [lumen_change] = await changes_of(db, lumen.id)
    assert lumen_change.branch == "lumen-branch"
    assert [(q.number, q.text) for q in await questions_of(db, lumen_change.id)] == [
        (1, "Lumen only?")
    ]
    [other_change] = await changes_of(db, other.id)
    assert other_change.branch is None
    assert [q.number for q in await questions_of(db, other_change.id)] == [1, 2, 3]


# @scenario kit-api :: Missing token
@each_endpoint
async def test_missing_token(client, db, lumen, other, endpoint):
    response = await call(client, endpoint, kit_headers(None))

    assert response.status_code == 401
    _no_data(response)


async def test_missing_token_on_upload_changes_nothing(client, db, lumen):
    response = await client.post(
        UPLOAD, json=upload_body(questions=[question(1)]), headers=kit_headers(None)
    )

    assert response.status_code == 401
    [change] = await changes_of(db, lumen.id)
    assert [q.number for q in await questions_of(db, change.id)] == [1, 2, 3]


@each_endpoint
@pytest.mark.parametrize("authorization", ["Basic abc", "Bearer", "Bearer ", "hub_x"])
async def test_malformed_authorization_header(client, lumen, authorization, endpoint):
    headers = kit_headers(None)
    headers["Authorization"] = authorization

    response = await call(client, endpoint, headers)

    assert response.status_code == 401
    _no_data(response)


# @scenario kit-api :: Unknown token
@each_endpoint
async def test_unknown_token(client, db, lumen, other, endpoint):
    response = await call(client, endpoint, kit_headers(new_project_token()))

    assert response.status_code == 401
    _no_data(response)


async def test_unknown_token_on_upload_creates_nothing(client, db, lumen, other):
    response = await upload(client, new_project_token(), "brand-new", upload_body())

    assert response.status_code == 401
    assert [c.name for c in await changes_of(db, lumen.id)] == ["add-export"]
    assert [c.name for c in await changes_of(db, other.id)] == ["add-export"]


# @scenario kit-api :: Revoked token after reissue
async def test_revoked_token_after_reissue(client, db, lumen, other):
    old_token = lumen.plain_token
    new_token = new_project_token()
    project = await db.get(Project, lumen.id)
    project.token_hash = hash_token(new_token)
    project.token_last4 = new_token[-4:]
    await db.commit()
    body = upload_body(questions=[question(1)], branch="after-reissue")

    refused = await upload(client, old_token, "add-export", body)
    served = await upload(client, new_token, "add-export", body)

    assert refused.status_code == 401
    _no_data(refused)
    assert served.status_code == 200
    assert served.json()["url"] == "http://testserver/p/lumen-crm/changes/add-export"
    [change] = await changes_of(db, lumen.id)
    assert change.branch == "after-reissue"


# @scenario kit-api :: Supported version
async def test_supported_version(client, db, lumen):
    response = await upload(client, lumen.plain_token, "add-export", upload_body())

    assert response.status_code == 200
    assert response.json() == {
        "url": "http://testserver/p/lumen-crm/changes/add-export",
        "missing": [],
    }


@pytest.mark.parametrize("version", ["2", " 1 ", "17"])
async def test_newer_version_is_served_by_version_1(client, lumen, version):
    response = await client.post(
        UPLOAD, json=upload_body(), headers=kit_headers(lumen.plain_token, version)
    )

    assert response.status_code == 200
    assert response.json()["missing"] == []


# @scenario kit-api :: Old version refused
@each_endpoint
async def test_old_version_refused_on_every_endpoint(client, lumen, endpoint):
    response = await call(client, endpoint, kit_headers(lumen.plain_token, "0"))

    assert response.status_code == 426
    assert response.json() == {"minApiVersion": 1}


# @scenario kit-api :: Old version refused
async def test_old_version_refused_changes_nothing(client, db, lumen):
    response = await client.post(
        UPLOAD,
        json=upload_body(questions=[question(1)]),
        headers=kit_headers(lumen.plain_token, "0"),
    )

    assert response.status_code == 426
    assert response.json() == {"minApiVersion": 1}
    [change] = await changes_of(db, lumen.id)
    assert [q.number for q in await questions_of(db, change.id)] == [1, 2, 3]


@pytest.mark.parametrize("version", ["-1", "1.0", "one", "", "1a"])
async def test_version_that_is_not_a_whole_number_of_1_or_more_refused(client, lumen, version):
    response = await call(client, ENDPOINTS[0], kit_headers(lumen.plain_token, version))

    assert response.status_code == 426
    assert response.json() == {"minApiVersion": 1}


# @scenario kit-api :: Missing version header refused
@each_endpoint
async def test_missing_version_header_refused(client, lumen, endpoint):
    response = await call(client, endpoint, kit_headers(lumen.plain_token, None))

    assert response.status_code == 426
    assert response.json() == {"minApiVersion": 1}


@each_endpoint
async def test_version_is_checked_before_the_token(client, endpoint):
    for token in (None, new_project_token()):
        response = await call(client, endpoint, kit_headers(token, "0"))

        assert response.status_code == 426
        assert response.json() == {"minApiVersion": 1}


@each_endpoint
async def test_token_never_appears_in_a_refusal(client, lumen, endpoint):
    token = new_project_token()

    response = await call(client, endpoint, kit_headers(token))

    assert response.status_code == 401
    assert token not in response.text
