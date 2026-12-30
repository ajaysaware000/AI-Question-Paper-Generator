
from app.services.ai_generator import generate_question_paper
from app.schemas.question_schema import DifficultyDistribution
from app.utils.validation import validate_question_paper

difficulty = DifficultyDistribution(
    easy=30,
    medium=40,
    hard=30
)

print("Generating question paper...")

result = generate_question_paper(
    subject="Mathematics",
    topics=["Matrices", "Vectors"],
    marks=30,
    number_of_questions=10,
    difficulty=difficulty
)

print("\nValidating generated question paper...")

validate_question_paper(
    paper=result,
    expected_marks=30,
    expected_questions=10,
    expected_topics=["Matrices", "Vectors"],
    difficulty=difficulty
)

print("\nQuestion Paper Validation Successful!")
print("Total Marks:", sum(q["marks"] for q in result["questions"]))
print("Total Questions:", len(result["questions"]))

for level in ["Easy", "Medium", "Hard"]:
    count = sum(
        q["difficulty"].lower() == level.lower()
        for q in result["questions"]
    )
    print(f"{level} Questions: {count}")
