"""Uploads to archived changes and projects
(specs/change-tracking: Uploads to archived changes and projects)."""

from tests.changes.helpers import change_page, changes_list, lumen, names
from tests.kit.helpers import file_entry, post_archive, upload, upload_body
from tests.projects.helpers import archive

PROPOSAL = b"# Proposal\n"
NOTES = b"# Notes\n"


# @scenario change-tracking :: Upload to an archived change
async def test_upload_to_an_archived_change(client, browser, factory, anna, oleg, billing):
    project = await lumen(factory, oleg, [billing])
    token = project.plain_token
    first = upload_body([file_entry("proposal.md", PROPOSAL)])
    assert (await upload(client, token, "add-export", first)).status_code == 200
    assert (await post_archive(client, token, "add-export")).status_code == 204

    again = upload_body([file_entry("proposal.md", PROPOSAL), file_entry("notes.md", NOTES)])
    assert (await upload(client, token, "add-export", again)).status_code == 200

    as_anna = await browser(anna)
    page = (await change_page(as_anna, "lumen-crm", "add-export")).json()
    assert [f["path"] for f in page["files"]] == ["proposal.md", "notes.md"]
    assert page["change"]["status"] == "archived"
    assert page["change"]["canCreateLinks"] is False
    assert names(await changes_list(as_anna, "lumen-crm", "archived")) == ["add-export"]
    assert names(await changes_list(as_anna, "lumen-crm")) == []


# @scenario change-tracking :: First upload into an archived project
async def test_first_upload_into_an_archived_project(client, browser, factory, anna, oleg, billing):
    project = await lumen(factory, oleg, [billing])
    as_anna = await browser(anna)
    assert (await archive(as_anna, "lumen-crm")).status_code == 200

    body = upload_body([file_entry("proposal.md", PROPOSAL)])
    assert (await upload(client, project.plain_token, "late-fix", body)).status_code == 200

    assert names(await changes_list(as_anna, "lumen-crm")) == ["late-fix"]
    page = (await change_page(as_anna, "lumen-crm", "late-fix")).json()
    assert page["change"]["status"] == "active"
    assert page["change"]["projectArchived"] is True
    assert page["change"]["canCreateLinks"] is False
    assert page["links"] == []
