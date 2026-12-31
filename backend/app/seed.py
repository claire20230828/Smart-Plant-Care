from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.observation import ObservationLog, ObservationProject
from app.models.plant import Plant


def seed_plants_if_empty(db: Session) -> None:
    count = db.scalar(select(func.count()).select_from(Plant))
    if count and count > 0:
        return

    today = date.today()
    now = datetime.now(timezone.utc)
    samples = [
        Plant(
            nickname="Sweet Basil",
            scientific_name="Ocimum basilicum",
            pet_friendly=True,
            lighting="Full sun",
            watering_frequency_days=2,
            harvest_frequency_days=7,
            fertilizing_frequency_days=14,
            notes="Keep soil slightly moist and harvest leaves regularly.",
            created_at=today - timedelta(days=14),
            last_watered_at=today - timedelta(days=5),
            last_harvested_at=today - timedelta(days=8),
            last_fertilized_at=today - timedelta(days=13),
            updated_at=now,
        ),
        Plant(
            nickname="Peace Lily",
            scientific_name="Spathiphyllum wallisii",
            pet_friendly=False,
            lighting="Medium indirect light",
            watering_frequency_days=5,
            harvest_frequency_days=None,
            fertilizing_frequency_days=30,
            notes="Leaves may droop when thirsty.",
            created_at=today - timedelta(days=30),
            last_watered_at=today - timedelta(days=5),
            last_harvested_at=None,
            last_fertilized_at=today - timedelta(days=31),
            updated_at=now,
        ),
        Plant(
            nickname="snake plant",
            scientific_name="Dracaena trifasciata",
            pet_friendly=False,
            lighting="Bright indirect light",
            watering_frequency_days=14,
            harvest_frequency_days=None,
            fertilizing_frequency_days=90,
            notes="",
            created_at=today - timedelta(days=30),
            last_watered_at=today - timedelta(days=5),
            last_harvested_at=None,
            last_fertilized_at=today - timedelta(days=10),
            updated_at=now,
        ),
    ]
    db.add_all(samples)
    db.commit()
    for plant in samples:
        db.refresh(plant)
    _seed_demo_observations(db, samples)


def _seed_demo_observations(db: Session, plants: list[Plant]) -> None:
    by_name = {plant.nickname.lower(): plant for plant in plants}
    today = date.today()
    now = datetime.now(timezone.utc)
    lily = by_name.get("peace lily")
    basil = by_name.get("sweet basil")

    if lily is not None:
        yellowing = ObservationProject(
            plant_id=lily.id,
            title="Yellowing Leaves",
            description=(
                "Lower leaves are turning yellow. Possible causes include overwatering, "
                "poor drainage, or lack of sunlight."
            ),
            ai_diagnosis=None,
            severity="medium",
            status="active",
            start_date=today - timedelta(days=5),
            next_check_date=today + timedelta(days=9),
            created_at=now - timedelta(days=5),
        )
        db.add(yellowing)
        db.flush()
        db.add(
            ObservationLog(
                project_id=yellowing.id,
                note="Lower leaves yellowing, and the soil was still damp two days after watering.",
                image_url=None,
                created_at=now - timedelta(days=5),
            )
        )

    if basil is not None:
        spots = ObservationProject(
            plant_id=basil.id,
            title="Dark spots on leaves",
            description="A few older leaves have small dark spots. Watching to see if they spread.",
            ai_diagnosis=None,
            severity="high",
            status="active",
            start_date=today - timedelta(days=2),
            next_check_date=today + timedelta(days=1),
            created_at=now - timedelta(days=2),
        )
        db.add(spots)
        db.flush()
        db.add(
            ObservationLog(
                project_id=spots.id,
                note="Spots are only on the lowest pair of leaves so far.",
                image_url=None,
                created_at=now - timedelta(days=2),
            )
        )

    db.commit()
