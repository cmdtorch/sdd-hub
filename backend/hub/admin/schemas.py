"""Request bodies of the admin projects API (JSON keys in camelCase, ids as strings)."""

from pydantic import BaseModel, ConfigDict, Field


class ProjectTeamsRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    team_ids: list[str] = Field(alias="teamIds")
