
from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime, timezone

from app.database.connection import Base


class User(Base):

    __tablename__ = "users"

    # Unique user ID
    id = Column(Integer, primary_key=True, index=True)

    # User's full name
    full_name = Column(String(100), nullable=False)

    # User's email address (must be unique)
    email = Column(String(150), unique=True, index=True, nullable=False)

    # Hashed password (never store plain-text passwords)
    hashed_password = Column(String(255), nullable=False)

    # Account creation date
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )

    # Relationship with question papers
    question_papers = relationship(
        "QuestionPaper",
        back_populates="user",
        cascade="all, delete-orphan"
    )
