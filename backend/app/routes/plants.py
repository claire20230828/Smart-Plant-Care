from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.plant import Plant

router = APIRouter()


def _today() -> date:
    return date.today()


def plant_to_dict(plant: Plant) -> dict:
    return {
        "id": plant.id,
        "nickname": plant.nickname,
        "scientific_name": plant.scientific_name,
        "pet_friendly": plant.pet_friendly,
        "lighting": plant.lighting,
        "watering_frequency_days": plant.watering_frequency_days,
        "harvest_frequency_days": plant.harvest_frequency_days,
        "fertilizing_frequency_days": plant.fertilizing_frequency_days,
        "notes": plant.notes,
        "created_at": plant.created_at.isoformat(),
        "last_watered_at": plant.last_watered_at.isoformat(),
        "last_harvested_at": _iso_or_none(plant.last_harvested_at),
        "last_fertilized_at": _iso_or_none(plant.last_fertilized_at),
    }


def _iso_or_none(value: date | None) -> str | None:
    if value is None:
        return None
    return value.isoformat()


def _optional_frequency(value: int | None, label: str) -> int | None:
    if value is None:
        return None
    if value < 1:
        raise HTTPException(
            status_code=400,
            detail=f"{label} must be at least 1 day, or omitted.",
        )
    return value


class PlantCreate(BaseModel):
    nickname: str
    scientific_name: str
    pet_friendly: bool
    lighting: str
    watering_frequency_days: int
    harvest_frequency_days: int | None = None
    fertilizing_frequency_days: int | None = None
    notes: str | None = None


@router.get("/plants")
def get_plants(db: Session = Depends(get_db)):
    plants = db.scalars(select(Plant).order_by(Plant.id)).all()
    return [plant_to_dict(p) for p in plants]


@router.post("/plants")
def create_plant(plant: PlantCreate, db: Session = Depends(get_db)):
    today = _today()
    now = datetime.now(timezone.utc)
    harvest_days = _optional_frequency(plant.harvest_frequency_days, "Harvest frequency")
    fertilizing_days = _optional_frequency(
        plant.fertilizing_frequency_days,
        "Fertilizing frequency",
    )
    new_plant = Plant(
        nickname=plant.nickname,
        scientific_name=plant.scientific_name,
        pet_friendly=plant.pet_friendly,
        lighting=plant.lighting,
        watering_frequency_days=plant.watering_frequency_days,
        harvest_frequency_days=harvest_days,
        fertilizing_frequency_days=fertilizing_days,
        notes=plant.notes,
        created_at=today,
        last_watered_at=today,
        last_harvested_at=today if harvest_days is not None else None,
        last_fertilized_at=today if fertilizing_days is not None else None,
        updated_at=now,
    )
    db.add(new_plant)
    db.commit()
    db.refresh(new_plant)
    return plant_to_dict(new_plant)


@router.put("/plants/{plant_id}")
def update_plant(plant_id: int, plant: PlantCreate, db: Session = Depends(get_db)):
    existing = db.get(Plant, plant_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Plant not found")

    existing.nickname = plant.nickname
    existing.scientific_name = plant.scientific_name
    existing.pet_friendly = plant.pet_friendly
    existing.lighting = plant.lighting
    harvest_days = _optional_frequency(plant.harvest_frequency_days, "Harvest frequency")
    fertilizing_days = _optional_frequency(
        plant.fertilizing_frequency_days,
        "Fertilizing frequency",
    )
    adding_harvest = harvest_days is not None and existing.harvest_frequency_days is None
    adding_fertilizing = (
        fertilizing_days is not None and existing.fertilizing_frequency_days is None
    )
    existing.watering_frequency_days = plant.watering_frequency_days
    existing.harvest_frequency_days = harvest_days
    existing.fertilizing_frequency_days = fertilizing_days
    existing.notes = plant.notes
    if adding_harvest and existing.last_harvested_at is None:
        existing.last_harvested_at = _today()
    if adding_fertilizing and existing.last_fertilized_at is None:
        existing.last_fertilized_at = _today()
    existing.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(existing)
    return plant_to_dict(existing)


@router.post("/plants/{plant_id}/record-watering")
def record_watering(plant_id: int, db: Session = Depends(get_db)):
    plant = db.get(Plant, plant_id)
    if plant is None:
        raise HTTPException(status_code=404, detail="Plant not found")

    plant.last_watered_at = _today()
    plant.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(plant)
    return plant_to_dict(plant)


def _record_care(plant_id: int, kind: str, db: Session) -> dict:
    plant = db.get(Plant, plant_id)
    if plant is None:
        raise HTTPException(status_code=404, detail="Plant not found")

    if kind == "harvest":
        if plant.harvest_frequency_days is None:
            raise HTTPException(status_code=400, detail="This plant has no harvest schedule.")
        plant.last_harvested_at = _today()
    elif kind == "fertilizing":
        if plant.fertilizing_frequency_days is None:
            raise HTTPException(
                status_code=400,
                detail="This plant has no fertilizing schedule.",
            )
        plant.last_fertilized_at = _today()

    plant.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(plant)
    return plant_to_dict(plant)


@router.post("/plants/{plant_id}/record-harvest")
def record_harvest(plant_id: int, db: Session = Depends(get_db)):
    return _record_care(plant_id, "harvest", db)


@router.post("/plants/{plant_id}/record-fertilizing")
def record_fertilizing(plant_id: int, db: Session = Depends(get_db)):
    return _record_care(plant_id, "fertilizing", db)


@router.delete("/plants/{plant_id}")
def delete_plant(plant_id: int, db: Session = Depends(get_db)):
    plant = db.get(Plant, plant_id)
    if plant is None:
        raise HTTPException(status_code=404, detail="Plant not found")

    data = plant_to_dict(plant)
    db.delete(plant)
    db.commit()
    return data
