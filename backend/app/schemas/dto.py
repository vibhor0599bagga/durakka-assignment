from pydantic import BaseModel
from typing import List, Optional

# --- Site Schemas ---
class SiteBase(BaseModel):
    name: str
    # Represented as WKT (Well Known Text) string for simplicity in REST. GeoJSON is also an option.
    geometry_wkt: str 

class SiteCreate(SiteBase):
    pass

class SiteResponse(SiteBase):
    id: int
    project_id: int

    class Config:
        from_attributes = True

# --- Project Schemas ---
class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None

class ProjectCreate(ProjectBase):
    pass

class ProjectResponse(ProjectBase):
    id: int
    sites: List[SiteResponse] = []

    class Config:
        from_attributes = True
