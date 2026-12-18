"""Materials of a link (specs/client-answering: Materials and viewer, file access)."""

from tests.client.helpers import FILES, link_page, material


async def test_materials_listed(client, link):
    page = (await link_page(client, link.token)).json()

    assert page["materials"] == [
        {
            "path": "sources/Export mockup.pdf",
            "name": "Export mockup.pdf",
            "type": "pdf",
            "kind": "pdf",
            "size": len(FILES["sources/Export mockup.pdf"]),
            "url": f"/api/client/{link.token}/files/sources/Export%20mockup.pdf",
        },
        {
            "path": "sources/ui/1C settings.png",
            "name": "1C settings.png",
            "type": "png",
            "kind": "image",
            "size": len(FILES["sources/ui/1C settings.png"]),
            "url": f"/api/client/{link.token}/files/sources/ui/1C%20settings.png",
        },
        {
            "path": "sources/Roles.md",
            "name": "Roles.md",
            "type": "md",
            "kind": "markdown",
            "size": len(FILES["sources/Roles.md"]),
            "url": f"/api/client/{link.token}/files/sources/Roles.md",
        },
    ]


# @scenario client-answering :: File downloaded
async def test_file_downloaded(client, link):
    response = await material(client, link.token, "sources/Export mockup.pdf")

    assert response.status_code == 200
    assert response.content == FILES["sources/Export mockup.pdf"]
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"] == (
        "attachment; filename=\"Export mockup.pdf\"; filename*=UTF-8''Export%20mockup.pdf"
    )
    assert response.headers["content-security-policy"] == "sandbox"
    assert response.headers["x-content-type-options"] == "nosniff"


async def test_url_of_a_material_serves_it(client, link):
    page = (await link_page(client, link.token)).json()
    roles = next(m for m in page["materials"] if m["name"] == "Roles.md")

    response = await client.get(roles["url"])

    assert response.status_code == 200
    assert response.content == FILES["sources/Roles.md"]
    assert response.headers["content-type"] == "text/markdown; charset=utf-8"
    assert response.headers["content-security-policy"] == "sandbox"


# @scenario client-answering :: Unchosen file refused
async def test_unchosen_file_refused(client, link):
    response = await material(client, link.token, "proposal.md")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"
    assert FILES["proposal.md"] not in response.content


async def test_path_tricks_refused(client, link):
    for path in ("sources/../proposal.md", "../proposal.md", "sources/ui/../../proposal.md"):
        response = await client.get(f"/api/client/{link.token}/files/{path}")

        assert response.status_code == 404
        assert FILES["proposal.md"] not in response.content


async def test_file_of_another_link_refused(client, factory, change, link):
    other = await factory.link(change, questions=[], files=["proposal.md"])

    assert (await material(client, other.token, "proposal.md")).status_code == 200
    assert (await material(client, link.token, "proposal.md")).status_code == 404


async def test_unknown_link_gets_no_file(client, link):
    response = await material(client, "no-such-token", "sources/Export mockup.pdf")

    assert response.status_code == 404
    assert FILES["sources/Export mockup.pdf"] not in response.content
