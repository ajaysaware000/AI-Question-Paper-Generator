
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import List

from app.database.connection import get_db
from app.models.question_paper import QuestionPaper
from app.models.user import User
from app.dependencies.auth import get_current_user
from app.schemas.question_schema import QuestionPaperRequest
from app.services.ai_generator import (
    generate_question_paper,
    regenerate_single_question
)


router = APIRouter(tags=["Question Paper"])


# ==========================================
# EDIT AND SAVE QUESTION PAPER SCHEMAS
# ==========================================

class EditableQuestionSchema(BaseModel):
    question_number: int = Field(gt=0)
    question_text: str = Field(min_length=1)
    topic: str = Field(min_length=1)
    marks: int = Field(gt=0)
    difficulty: str = Field(min_length=1)
    section: str = ""


class UpdateQuestionPaperRequest(BaseModel):
    subject: str = Field(min_length=2)
    topics: List[str] = Field(min_length=1)
    questions: List[EditableQuestionSchema] = Field(min_length=1)


class SavePreviewRequest(QuestionPaperRequest):
    questions: List[EditableQuestionSchema] = Field(min_length=1)


# ==========================================
# HELPER: PREPARE QUESTION PAPER DATA
# ==========================================

def prepare_question_paper_data(
    subject,
    topics,
    marks,
    questions
):
    pattern = QuestionPaperRequest(
        subject=subject,
        topics=topics,
        marks=marks
    ).examination_pattern

    expected_counts = {
        "easy": pattern["section_a"],
        "medium": pattern["section_b"],
        "hard": pattern["section_c"]
    }

    expected_marks = {
        "easy": 2,
        "medium": 5,
        "hard": 10
    }

    section_names = {
        "easy": "A",
        "medium": "B",
        "hard": "C"
    }

    total_questions = sum(expected_counts.values())

    if len(questions) != total_questions:
        raise ValueError(
            f"Expected {total_questions} questions, "
            f"received {len(questions)}."
        )

    cleaned_topics = list(dict.fromkeys(
        topic.strip()
        for topic in topics
        if isinstance(topic, str) and topic.strip()
    ))

    if not cleaned_topics:
        raise ValueError("At least one valid topic is required.")

    normalized_questions = []

    actual_counts = {
        "easy": 0,
        "medium": 0,
        "hard": 0
    }

    total_marks = 0
    question_numbers = set()

    for question in questions:

        question_data = (
            question.model_dump()
            if isinstance(question, BaseModel)
            else dict(question)
        )

        difficulty = question_data.get(
            "difficulty", ""
        ).strip().lower()

        if difficulty not in expected_counts:
            raise ValueError(
                f"Invalid question difficulty: {difficulty}"
            )

        if not question_data["question_text"].strip():
            raise ValueError("Question text cannot be empty.")

        if question_data["topic"] not in cleaned_topics:
            raise ValueError(
                "Every question topic must belong to the selected topics."
            )

        if question_data["marks"] != expected_marks[difficulty]:
            raise ValueError(
                f"{difficulty.title()} questions must carry "
                f"{expected_marks[difficulty]} marks."
            )

        question_number = question_data["question_number"]

        if question_number in question_numbers:
            raise ValueError("Duplicate question numbers found.")

        question_numbers.add(question_number)

        actual_counts[difficulty] += 1
        total_marks += question_data["marks"]

        question_data["difficulty"] = difficulty.title()
        question_data["section"] = section_names[difficulty]

        normalized_questions.append(question_data)

    if actual_counts != expected_counts:
        raise ValueError(
            f"Difficulty distribution mismatch. "
            f"Expected {expected_counts}, received {actual_counts}."
        )

    if total_marks != marks:
        raise ValueError(
            f"Total marks mismatch. Expected {marks}, "
            f"received {total_marks}."
        )

    normalized_questions.sort(
        key=lambda question: question["question_number"]
    )

    for index, question in enumerate(normalized_questions, start=1):
        question["question_number"] = index

    return {
        "subject": subject.strip(),
        "topics": cleaned_topics,
        "total_marks": marks,
        "number_of_questions": total_questions,
        "questions": normalized_questions
    }


# ==========================================
# HELPER: GET PAPER BELONGING TO USER
# ==========================================

def get_user_paper(
    paper_id: int,
    user_id: int,
    db: Session
):
    paper = (
        db.query(QuestionPaper)
        .filter(
            QuestionPaper.id == paper_id,
            QuestionPaper.user_id == user_id
        )
        .first()
    )

    if paper is None:
        raise HTTPException(
            status_code=404,
            detail="Question paper not found"
        )

    return paper


# ==========================================
# PREVIEW QUESTION PAPER
# DOES NOT SAVE TO DATABASE
# ==========================================

@router.post("/preview-paper")
def preview_question_paper(
    request: QuestionPaperRequest,
    current_user: User = Depends(get_current_user)
):
    try:
        result = generate_question_paper(
            subject=request.subject,
            topics=request.topics,
            marks=request.marks
        )

        return {
            "message": "Question paper preview generated successfully",
            "subject": request.subject,
            "topics": request.topics,
            "total_marks": request.marks,
            "number_of_questions": result["number_of_questions"],
            "questions": result["questions"]
        }

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ==========================================
# SAVE PREVIEWED QUESTION PAPER
# ==========================================

@router.post("/save-paper")
def save_previewed_question_paper(
    request: SavePreviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        result = prepare_question_paper_data(
            subject=request.subject,
            topics=request.topics,
            marks=request.marks,
            questions=request.questions
        )

        new_paper = QuestionPaper(
            user_id=current_user.id,
            subject=result["subject"],
            topics=result["topics"],
            marks=result["total_marks"],
            difficulty={
                "easy": request.examination_pattern["section_a"],
                "medium": request.examination_pattern["section_b"],
                "hard": request.examination_pattern["section_c"]
            },
            paper_json=result
        )

        db.add(new_paper)
        db.commit()
        db.refresh(new_paper)

        return {
            "message": "Question paper saved successfully",
            "paper_id": new_paper.id,
            **result
        }

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ==========================================
# ORIGINAL GENERATE ENDPOINT
# ==========================================

@router.post("/generate-paper")
def generate_paper(
    request: QuestionPaperRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        result = generate_question_paper(
            subject=request.subject,
            topics=request.topics,
            marks=request.marks
        )

        new_paper = QuestionPaper(
            user_id=current_user.id,
            subject=request.subject,
            topics=request.topics,
            marks=request.marks,
            difficulty={
                "easy": request.examination_pattern["section_a"],
                "medium": request.examination_pattern["section_b"],
                "hard": request.examination_pattern["section_c"]
            },
            paper_json=result
        )

        db.add(new_paper)
        db.commit()
        db.refresh(new_paper)

        return {
            "message": "Question paper generated successfully",
            "paper_id": new_paper.id,
            "subject": new_paper.subject,
            "total_marks": new_paper.marks,
            "number_of_questions": result["number_of_questions"],
            "section_distribution": request.examination_pattern,
            "questions": result["questions"]
        }

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ==========================================
# UPDATE EXISTING QUESTION PAPER
# ==========================================

@router.put("/question-papers/{paper_id}")
def update_question_paper(
    paper_id: int,
    request: UpdateQuestionPaperRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        paper = get_user_paper(
            paper_id,
            current_user.id,
            db
        )

        cleaned_topics = list(dict.fromkeys(
            topic.strip()
            for topic in request.topics
            if topic.strip()
        ))

        if not cleaned_topics:
            raise HTTPException(
                status_code=422,
                detail="At least one valid topic is required"
            )

        questions = [
            question.model_dump()
            for question in request.questions
        ]

        existing_questions = (
            paper.paper_json or {}
        ).get("questions", [])

        if len(questions) != len(existing_questions):
            raise HTTPException(
                status_code=422,
                detail="Question count cannot be changed"
            )

        total_marks = 0

        for question in questions:
            if not question["question_text"].strip():
                raise HTTPException(
                    status_code=422,
                    detail="Question text cannot be empty"
                )

            if question["topic"] not in cleaned_topics:
                raise HTTPException(
                    status_code=422,
                    detail="Question topic must belong to selected topics"
                )

            total_marks += question["marks"]

        if total_marks != paper.marks:
            raise HTTPException(
                status_code=422,
                detail=f"Total marks must remain {paper.marks}"
            )

        paper.subject = request.subject.strip()
        paper.topics = cleaned_topics

        updated_paper_json = dict(paper.paper_json or {})
        updated_paper_json["subject"] = paper.subject
        updated_paper_json["topics"] = cleaned_topics
        updated_paper_json["questions"] = questions
        updated_paper_json["number_of_questions"] = len(questions)

        paper.paper_json = updated_paper_json

        db.commit()
        db.refresh(paper)

        return {
            "message": "Question paper updated successfully",
            "paper_id": paper.id,
            "subject": paper.subject,
            "topics": paper.topics,
            "total_marks": paper.marks,
            "number_of_questions": len(questions),
            "questions": questions
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ==========================================
# REGENERATE A SINGLE QUESTION
# ==========================================

@router.post(
    "/question-papers/{paper_id}/regenerate/{question_number}"
)
def regenerate_question(
    paper_id: int,
    question_number: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        paper = get_user_paper(
            paper_id,
            current_user.id,
            db
        )

        paper_data = dict(paper.paper_json or {})

        questions = [
            dict(question)
            for question in paper_data.get("questions", [])
        ]

        if not questions:
            raise HTTPException(
                status_code=404,
                detail="No questions found in this paper"
            )

        selected_index = next(
            (
                index
                for index, question in enumerate(questions)
                if question.get("question_number") == question_number
            ),
            None
        )

        if selected_index is None:
            raise HTTPException(
                status_code=404,
                detail="Question number not found"
            )

        existing_question = questions[selected_index]

        new_question = regenerate_single_question(
            subject=paper.subject,
            topics=paper.topics,
            existing_question=existing_question,
            existing_questions=questions
        )

        questions[selected_index] = new_question

        paper_data["questions"] = questions
        paper_data["subject"] = paper.subject
        paper_data["total_marks"] = paper.marks
        paper_data["number_of_questions"] = len(questions)

        paper.paper_json = paper_data

        db.commit()
        db.refresh(paper)

        return {
            "message": "Question regenerated successfully",
            "paper_id": paper.id,
            "question": new_question
        }

    except HTTPException:
        db.rollback()
        raise

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
