from contextlib import asynccontextmanager

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import SessionLocal
from app.migrate import apply_migrations
from app.routes import observations, plants
from app.seed import seed_plants_if_empty


@asynccontextmanager
async def lifespan(_app: FastAPI):
    apply_migrations()
    with SessionLocal() as db:
        seed_plants_if_empty(db)
    yield


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    # Vite may use another port (e.g. 5174) if 5173 is busy; match any localhost port in dev.
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1):\d+$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(plants.router)
app.include_router(observations.router)


@app.get("/")
def root():
    return {"message": "Smart Plant Care API is running"}


@app.get("/health")
def health_check():
    return {"status": "ok"}
