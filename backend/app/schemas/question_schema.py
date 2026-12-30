
from pydantic import BaseModel, Field, model_validator
from typing import List, Literal


# ==========================================
# EXAMINATION PATTERNS
# ==========================================

EXAM_PATTERNS = {
    30: {
        "section_a": 5,
        "section_b": 2,
        "section_c": 1,
        "total_questions": 8
    },
    50: {
        "section_a": 5,
        "section_b": 4,
        "section_c": 2,
        "total_questions": 11
    },
    60: {
        "section_a": 5,
        "section_b": 6,
        "section_c": 2,
        "total_questions": 13
    },
    75: {
        "section_a": 5,
        "section_b": 5,
        "section_c": 4,
        "total_questions": 14
    },
    80: {
        "section_a": 5,
        "section_b": 6,
        "section_c": 4,
        "total_questions": 15
    },
    100: {
        "section_a": 10,
        "section_b": 8,
        "section_c": 4,
        "total_questions": 22
    }
}


# ==========================================
# QUESTION PAPER REQUEST SCHEMA
# ==========================================

class QuestionPaperRequest(BaseModel):

    subject: str = Field(min_length=2)

    topics: List[str] = Field(min_length=1)

    marks: Literal[30, 50, 60, 75, 80, 100]

    @property
    def examination_pattern(self):
        return EXAM_PATTERNS[self.marks]

    @property
    def number_of_questions(self):
        return self.examination_pattern["total_questions"]


# ==========================================
# INDIVIDUAL QUESTION SCHEMA
# ==========================================

class QuestionSchema(BaseModel):

    question_number: int

    question_text: str

    topic: str

    marks: Literal[2, 5, 10]

    difficulty: str


# ==========================================
# GENERATED QUESTION PAPER RESPONSE
# ==========================================

class QuestionPaperResponse(BaseModel):

    id: int | None = None

    subject: str

    topics: List[str]

    total_marks: int

    number_of_questions: int

    questions: List[QuestionSchema]
