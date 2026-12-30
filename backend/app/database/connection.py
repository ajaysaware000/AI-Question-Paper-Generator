
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from pathlib import Path

# Get the backend directory
BASE_DIR = Path(__file__).resolve().parents[2]

# SQLite database path
DATABASE_PATH = BASE_DIR / "question_paper.db"

# Database URL
DATABASE_URL = f"sqlite:///{DATABASE_PATH.as_posix()}"

# Create SQLite engine
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
)

# Create database session
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# Base class for SQLAlchemy models
Base = declarative_base()


# Database dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
