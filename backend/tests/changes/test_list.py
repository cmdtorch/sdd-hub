"""The changes of a project (specs/change-tracking: List of changes)."""

from datetime import timedelta

from tests.changes.helpers import changes_list, lumen, names
from tests.kit.helpers import send_answer


async def _five_changes(factory, oleg, billing, frozen_clock):
    """3 active and 2 archived changes, uploaded one hour apart (oldest first)."""
    project = await lumen(factory, oleg, [billing])
    start = frozen_clock()
    uploads = {
        "add-import": (start - timedelta(hours=5), None),
        "old-report": (start - timedelta(hours=4), start - timedelta(hours=1)),
        "add-invoice-export": (start - timedelta(hours=1), None),
        "fix-totals": (start - timedelta(hours=3), None),
        "old-sync": (start - timedelta(hours=2), start),
    }
    changes = {}
    for name, (uploaded, archived) in uploads.items():
        changes[name] = await factory.change(
            project, name, last_upload_at=uploaded, archived_at=archived, branch=f"feature/{name}"
        )
    return project, changes


# @scenario change-tracking :: Active tab
async def test_active_tab(browser, factory, anna, billing, oleg, frozen_clock):
    await _five_changes(factory, oleg, billing, frozen_clock)
    as_anna = await browser(anna)

    response = await changes_list(as_anna, "lumen-crm")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "active"
    assert body["tabs"] == {"active": 3, "archived": 2, "all": 5}
    # Newest upload first.
    assert names(response) == ["add-invoice-export", "fix-totals", "add-import"]
    assert {c["status"] for c in body["changes"]} == {"active"}


# @scenario change-tracking :: Archived tab
async def test_archived_tab(browser, factory, anna, billing, oleg, frozen_clock):
    await _five_changes(factory, oleg, billing, frozen_clock)
    as_anna = await browser(anna)

    response = await changes_list(as_anna, "lumen-crm", "archived")

    assert response.status_code == 200
    assert response.json()["tabs"] == {"active": 3, "archived": 2, "all": 5}
    assert names(response) == ["old-sync", "old-report"]
    assert {c["status"] for c in response.json()["changes"]} == {"archived"}


async def test_all_tab(browser, factory, anna, billing, oleg, frozen_clock):
    await _five_changes(factory, oleg, billing, frozen_clock)

    response = await changes_list(await browser(anna), "lumen-crm", "all")

    assert names(response) == [
        "add-invoice-export",
        "old-sync",
        "fix-totals",
        "old-report",
        "add-import",
    ]


async def test_unknown_tab_is_invalid(browser, factory, anna, billing, oleg):
    await lumen(factory, oleg, [billing])

    response = await changes_list(await browser(anna), "lumen-crm", "deleted")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid"


# @scenario change-tracking :: Change row opens the change
async def test_change_row(db, browser, factory, anna, billing, oleg, frozen_clock):
    project = await lumen(factory, oleg, [billing])
    change = await factory.change(
        project,
        "add-invoice-export",
        branch="feature/invoice-export",
        questions=[
            {"number": 1},
            {"number": 2, "answer": "B"},
            {"number": 3, "answer": "   "},
            {"number": 4},
            {"number": 5, "present": False},
        ],
    )
    answered = await factory.link(change, questions=[1], closed=True)
    await send_answer(db, answered, 1, ["A"])
    await factory.link(change, questions=[3])

    response = await changes_list(await browser(anna), "lumen-crm")

    [row] = response.json()["changes"]
    assert row == {
        "id": str(change.id),
        "name": "add-invoice-export",
        "branch": "feature/invoice-export",
        "status": "active",
        "archived": False,
        "unanswered": 2,  # questions 3 and 4; 5 was dropped by the latest upload
        "links": {"open": 1, "closed": 1},
        "lastUploadAt": frozen_clock().isoformat(),
        "path": "/p/lumen-crm/changes/add-invoice-export",
    }


async def test_expired_link_counts_as_closed(browser, factory, anna, billing, oleg, frozen_clock):
    project = await lumen(factory, oleg, [billing])
    change = await factory.change(project, "add-export", questions=1)
    await factory.link(change, questions=[1], expires_at=frozen_clock() + timedelta(hours=1))
    frozen_clock.advance(timedelta(hours=2))

    response = await changes_list(await browser(anna), "lumen-crm")

    assert response.json()["changes"][0]["links"] == {"open": 0, "closed": 1}


async def test_no_links(browser, factory, anna, billing, oleg):
    project = await lumen(factory, oleg, [billing])
    await factory.change(project, "add-export")

    response = await changes_list(await browser(anna), "lumen-crm")

    assert response.json()["changes"][0]["links"] == {"open": 0, "closed": 0}


async def test_hidden_project_is_not_found(browser, factory, anna, oleg):
    project = await lumen(factory, oleg)
    await factory.change(project, "add-export")

    response = await changes_list(await browser(anna), "lumen-crm")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


async def test_not_signed_in(browser, factory, oleg):
    await lumen(factory, oleg)

    response = await changes_list(await browser(None), "lumen-crm")

    assert response.status_code == 401
