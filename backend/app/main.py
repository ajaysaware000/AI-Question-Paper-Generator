
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.database.connection import engine, Base, get_db
from app.models.question_paper import QuestionPaper
from app.models.user import User

from app.dependencies.auth import get_current_user
from app.routes.paper_routes import router as paper_router
from app.routes.auth_routes import router as auth_router


# Create database tables
Base.metadata.create_all(bind=engine)


# Initialize FastAPI
app = FastAPI(
    title="AI Question Paper Generator",
    description="AI-powered examination question paper generation system",
    version="1.0.0"
)


# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://ai-question-paper-generator-gilt.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# Register routers
app.include_router(paper_router)
app.include_router(auth_router)


# Home endpoint
@app.get("/")
def home():
    return {
        "message": "AI Question Paper Generator API is running!"
    }


# Health check endpoint
@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


# ==========================================
# GET ALL PAPERS BELONGING TO LOGGED-IN USER
# ==========================================

@app.get("/question-papers")
def get_all_question_papers(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    papers = (
        db.query(QuestionPaper)
        .filter(QuestionPaper.user_id == current_user.id)
        .order_by(QuestionPaper.id.desc())
        .all()
    )

    return [
        {
            "paper_id": paper.id,
            "subject": paper.subject,
            "topics": paper.topics,
            "total_marks": paper.marks,
            "created_at": paper.created_at
        }
        for paper in papers
    ]


# ==========================================
# GET ONE PAPER BELONGING TO LOGGED-IN USER
# ==========================================

@app.get("/question-papers/{paper_id}")
def get_question_paper(
    paper_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    paper = (
        db.query(QuestionPaper)
        .filter(
            QuestionPaper.id == paper_id,
            QuestionPaper.user_id == current_user.id
        )
        .first()
    )

    if paper is None:
        raise HTTPException(
            status_code=404,
            detail="Question paper not found"
        )

    return {
        "paper_id": paper.id,
        "subject": paper.subject,
        "topics": paper.topics,
        "total_marks": paper.marks,
        "created_at": paper.created_at,
        "paper": paper.paper_json
    }


# ==========================================
# DELETE PAPER BELONGING TO LOGGED-IN USER
# ==========================================

@app.delete("/question-papers/{paper_id}")
def delete_question_paper(
    paper_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    paper = (
        db.query(QuestionPaper)
        .filter(
            QuestionPaper.id == paper_id,
            QuestionPaper.user_id == current_user.id
        )
        .first()
    )

    if paper is None:
        raise HTTPException(
            status_code=404,
            detail="Question paper not found"
        )

    db.delete(paper)
    db.commit()

    return {
        "message": "Question paper deleted successfully",
        "paper_id": paper_id
    }
