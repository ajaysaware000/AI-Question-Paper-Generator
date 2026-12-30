
from sqlalchemy import Column, Integer, String, DateTime, JSON, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime, timezone

from app.database.connection import Base


class QuestionPaper(Base):

    __tablename__ = "question_papers"

    id = Column(Integer, primary_key=True, index=True)

    # Link each paper to its owner
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True
    )

    subject = Column(String(100), nullable=False)

    topics = Column(JSON, nullable=False)

    marks = Column(Integer, nullable=False)

    difficulty = Column(JSON, nullable=False)

    paper_json = Column(JSON, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )

    # Relationship with User
    user = relationship(
        "User",
        back_populates="question_papers"
    )
