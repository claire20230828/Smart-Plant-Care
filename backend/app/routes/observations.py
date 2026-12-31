from datetime import date, datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.observation import ObservationLog, ObservationProject
from app.models.plant import Plant

router = APIRouter()

Severity = Literal["low", "medium", "high"]
Status = Literal["active", "resolved"]

_SEVERITY_RANK = {"high": 0, "medium": 1, "low": 2}
_STATUS_RANK = {"active": 0, "resolved": 1}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _clean_text(value: str) -> str:
    return value.strip()


def log_to_dict(log: ObservationLog) -> dict:
    return {
        "id": log.id,
        "project_id": log.project_id,
        "note": log.note,
        "image_url": log.image_url,
        "created_at": log.created_at.isoformat(),
    }


def project_to_dict(
    project: ObservationProject,
    plant: Plant,
    logs: list[ObservationLog],
) -> dict:
    return {
        "id": project.id,
        "plant_id": project.plant_id,
        "plant_nickname": plant.nickname,
        "plant_scientific_name": plant.scientific_name,
        "title": project.title,
        "description": project.description,
        "ai_diagnosis": project.ai_diagnosis,
        "severity": project.severity,
        "status": project.status,
        "start_date": project.start_date.isoformat(),
        "next_check_date": project.next_check_date.isoformat(),
        "created_at": project.created_at.isoformat(),
        "logs": [log_to_dict(log) for log in logs],
    }


class ObservationCreate(BaseModel):
    plant_id: int
    title: str = Field(min_length=1, max_length=255)
    description: str = ""
    severity: Severity = "medium"
    next_check_date: date | None = None


class ObservationUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    description: str | None = None
    severity: Severity | None = None
    status: Status | None = None
    next_check_date: date | None = None


class ObservationLogCreate(BaseModel):
    note: str = Field(min_length=1)
    image_url: str | None = None


def _logs_by_project(db: Session) -> dict[int, list[ObservationLog]]:
    logs = db.scalars(select(ObservationLog).order_by(ObservationLog.created_at.desc())).all()
    grouped: dict[int, list[ObservationLog]] = {}
    for log in logs:
        grouped.setdefault(log.project_id, []).append(log)
    return grouped


def _require_project(db: Session, project_id: int) -> tuple[ObservationProject, Plant]:
    project = db.get(ObservationProject, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Observation not found")
    plant = db.get(Plant, project.plant_id)
    if plant is None:
        raise HTTPException(status_code=404, detail="Plant not found")
    return project, plant


def _serialize(db: Session, project: ObservationProject, plant: Plant) -> dict:
    logs = db.scalars(
        select(ObservationLog)
        .where(ObservationLog.project_id == project.id)
        .order_by(ObservationLog.created_at.desc())
    ).all()
    return project_to_dict(project, plant, list(logs))


@router.get("/observations")
def list_observations(db: Session = Depends(get_db)):
    projects = list(db.scalars(select(ObservationProject)).all())
    plants = {plant.id: plant for plant in db.scalars(select(Plant)).all()}
    logs = _logs_by_project(db)
    projects.sort(
        key=lambda project: (
            _STATUS_RANK.get(project.status, 9),
            _SEVERITY_RANK.get(project.severity, 9),
            project.next_check_date,
            project.id,
        )
    )
    result = []
    for project in projects:
        plant = plants.get(project.plant_id)
        if plant is None:
            continue
        result.append(project_to_dict(project, plant, logs.get(project.id, [])))
    return result


@router.post("/observations")
def create_observation(body: ObservationCreate, db: Session = Depends(get_db)):
    plant = db.get(Plant, body.plant_id)
    if plant is None:
        raise HTTPException(status_code=404, detail="Plant not found")

    title = _clean_text(body.title)
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")

    today = date.today()
    project = ObservationProject(
        plant_id=plant.id,
        title=title,
        description=_clean_text(body.description),
        ai_diagnosis=None,
        severity=body.severity,
        status="active",
        start_date=today,
        next_check_date=body.next_check_date or (today + timedelta(days=7)),
        created_at=_now(),
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project_to_dict(project, plant, [])


@router.get("/observations/{project_id}")
def get_observation(project_id: int, db: Session = Depends(get_db)):
    project, plant = _require_project(db, project_id)
    return _serialize(db, project, plant)


@router.put("/observations/{project_id}")
def update_observation(
    project_id: int,
    body: ObservationUpdate,
    db: Session = Depends(get_db),
):
    project, plant = _require_project(db, project_id)
    changes = body.model_dump(exclude_unset=True)

    if "title" in changes:
        title = _clean_text(changes["title"] or "")
        if not title:
            raise HTTPException(status_code=400, detail="Title is required")
        project.title = title
    if "description" in changes:
        project.description = _clean_text(changes["description"] or "")
    if "severity" in changes and changes["severity"] is not None:
        project.severity = changes["severity"]
    if "status" in changes and changes["status"] is not None:
        project.status = changes["status"]
    if "next_check_date" in changes and changes["next_check_date"] is not None:
        project.next_check_date = changes["next_check_date"]

    db.commit()
    db.refresh(project)
    return _serialize(db, project, plant)


@router.post("/observations/{project_id}/logs")
def add_observation_log(
    project_id: int,
    body: ObservationLogCreate,
    db: Session = Depends(get_db),
):
    project, plant = _require_project(db, project_id)
    note = _clean_text(body.note)
    if not note:
        raise HTTPException(status_code=400, detail="Note is required")

    image_url = _clean_text(body.image_url) if body.image_url else None
    log = ObservationLog(
        project_id=project.id,
        note=note,
        image_url=image_url or None,
        created_at=_now(),
    )
    db.add(log)
    db.commit()
    db.refresh(project)
    return _serialize(db, project, plant)


@router.delete("/observations/{project_id}")
def delete_observation(project_id: int, db: Session = Depends(get_db)):
    project, plant = _require_project(db, project_id)
    data = _serialize(db, project, plant)
    db.delete(project)
    db.commit()
    return data
