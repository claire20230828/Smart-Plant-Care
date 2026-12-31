from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Plant(Base):
    __tablename__ = "plants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    nickname: Mapped[str] = mapped_column(String(255), nullable=False)
    scientific_name: Mapped[str] = mapped_column(String(255), nullable=False)
    pet_friendly: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    lighting: Mapped[str] = mapped_column(String(255), nullable=False)
    watering_frequency_days: Mapped[int] = mapped_column(Integer, nullable=False)
    harvest_frequency_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fertilizing_frequency_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[date] = mapped_column(Date, nullable=False)
    last_watered_at: Mapped[date] = mapped_column(Date, nullable=False)
    last_harvested_at: Mapped[date | None] = mapped_column(Date, nullable=True)
    last_fertilized_at: Mapped[date | None] = mapped_column(Date, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )
