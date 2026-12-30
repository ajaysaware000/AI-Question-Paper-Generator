
import json
import os
import time

from google import genai
from dotenv import load_dotenv


# ==========================================
# GEMINI CONFIGURATION
# ==========================================

load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise ValueError(
        "GEMINI_API_KEY is missing! Check backend/.env"
    )

client = genai.Client(api_key=API_KEY)

MODEL_NAME = "gemini-3.5-flash-lite"


# ==========================================
# EXAMINATION PATTERNS
# ==========================================

EXAM_PATTERNS = {
    30: {"easy": 5, "medium": 2, "hard": 1},
    50: {"easy": 5, "medium": 4, "hard": 2},
    60: {"easy": 5, "medium": 6, "hard": 2},
    75: {"easy": 5, "medium": 5, "hard": 4},
    80: {"easy": 5, "medium": 6, "hard": 4},
    100: {"easy": 10, "medium": 8, "hard": 4}
}

MARKS_BY_DIFFICULTY = {
    "easy": 2,
    "medium": 5,
    "hard": 10
}


# ==========================================
# GEMINI API CALL WITH RETRIES
# ==========================================

def call_gemini(prompt, max_retries=3):

    for attempt in range(max_retries):

        try:
            print(
                f"Gemini request: Attempt {attempt + 1}/{max_retries}"
            )

            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=prompt,
                config={
                    "response_mime_type": "application/json"
                }
            )

            if not response.text:
                raise ValueError(
                    "Gemini returned an empty response."
                )

            return json.loads(response.text)

        except json.JSONDecodeError as error:
            raise ValueError(
                f"Gemini returned invalid JSON: {error}"
            )

        except Exception as error:

            if "503" in str(error) and attempt < max_retries - 1:

                wait_time = 5 * (attempt + 1)

                print(
                    f"Gemini temporarily unavailable. "
                    f"Retrying in {wait_time} seconds..."
                )

                time.sleep(wait_time)

            else:
                raise Exception(
                    f"Gemini API request failed: {error}"
                )


# ==========================================
# GET EXAMINATION PATTERN
# ==========================================

def get_examination_pattern(marks):

    if marks not in EXAM_PATTERNS:
        raise ValueError(
            "Unsupported examination marks. "
            "Choose 30, 50, 60, 75, 80 or 100."
        )

    pattern = EXAM_PATTERNS[marks]

    total_questions = sum(pattern.values())

    calculated_marks = (
        pattern["easy"] * 2
        + pattern["medium"] * 5
        + pattern["hard"] * 10
    )

    if calculated_marks != marks:
        raise ValueError(
            "Examination pattern does not match total marks."
        )

    return pattern, total_questions


# ==========================================
# GENERATE QUESTIONS USING GEMINI
# ==========================================

def generate_initial_questions(
    subject,
    topics,
    pattern
):

    total_questions = sum(pattern.values())

    prompt = f"""
You are an experienced university examination paper setter.

Generate a professional university examination question paper.

SUBJECT:
{subject}

ALLOWED TOPICS:
{json.dumps(topics)}

EXACT EXAMINATION PATTERN:

SECTION A - EASY QUESTIONS
Number of questions: {pattern['easy']}
Marks per question: 2
Total section marks: {pattern['easy'] * 2}

SECTION B - MEDIUM QUESTIONS
Number of questions: {pattern['medium']}
Marks per question: 5
Total section marks: {pattern['medium'] * 5}

SECTION C - HARD QUESTIONS
Number of questions: {pattern['hard']}
Marks per question: 10
Total section marks: {pattern['hard'] * 10}

TOTAL QUESTIONS:
{total_questions}

TOTAL MARKS:
{pattern['easy'] * 2 + pattern['medium'] * 5 + pattern['hard'] * 10}

IMPORTANT INSTRUCTIONS:

1. Generate exactly {pattern['easy']} Easy questions.
2. Generate exactly {pattern['medium']} Medium questions.
3. Generate exactly {pattern['hard']} Hard questions.
4. Easy questions must carry exactly 2 marks.
5. Medium questions must carry exactly 5 marks.
6. Hard questions must carry exactly 10 marks.
7. Use only the supplied topics.
8. Questions must be academically meaningful.
9. Avoid duplicate questions.
10. Use formal examination language.
11. Number questions sequentially from 1.
12. Do not provide answers or solutions.
13. Return valid JSON only.

OUTPUT FORMAT:

{{
    "questions": [
        {{
            "question_number": 1,
            "question_text": "Write a complete examination question.",
            "topic": "{topics[0]}",
            "marks": 2,
            "difficulty": "Easy",
            "section": "A"
        }}
    ]
}}

Return exactly {total_questions} questions.
"""

    result = call_gemini(prompt)

    if not isinstance(result, dict):
        raise ValueError("Invalid Gemini response.")

    questions = result.get("questions", [])

    if not isinstance(questions, list):
        raise ValueError(
            "Gemini did not return a valid question list."
        )

    return questions


# ==========================================
# CORRECT QUESTION COUNT AND DISTRIBUTION
# ==========================================

def correct_question_paper(
    questions,
    subject,
    topics,
    pattern
):

    total_questions = sum(pattern.values())

    for attempt in range(3):

        actual_counts = {
            "easy": 0,
            "medium": 0,
            "hard": 0
        }

        for question in questions:

            if not isinstance(question, dict):
                continue

            level = question.get("difficulty", "")

            if isinstance(level, str):
                level = level.strip().lower()

            if level in actual_counts:
                actual_counts[level] += 1

        if (
            len(questions) == total_questions
            and actual_counts == pattern
        ):
            return questions

        prompt = f"""
You are an expert examination paper editor.

Subject: {subject}

Allowed topics:
{json.dumps(topics)}

Required examination pattern:

Easy: {pattern['easy']} questions, 2 marks each.
Medium: {pattern['medium']} questions, 5 marks each.
Hard: {pattern['hard']} questions, 10 marks each.

Required total questions: {total_questions}

Current questions:
{json.dumps(questions, ensure_ascii=False)}

Correct the question paper.

STRICT RULES:

1. Return exactly {pattern['easy']} Easy questions.
2. Return exactly {pattern['medium']} Medium questions.
3. Return exactly {pattern['hard']} Hard questions.
4. Easy questions must carry 2 marks.
5. Medium questions must carry 5 marks.
6. Hard questions must carry 10 marks.
7. Use only the allowed topics.
8. Avoid duplicate questions.
9. Return complete academic questions.
10. Number questions sequentially.
11. Return valid JSON only.

Output format:

{{
    "questions": [
        {{
            "question_number": 1,
            "question_text": "Write a complete examination question.",
            "topic": "{topics[0]}",
            "marks": 2,
            "difficulty": "Easy",
            "section": "A"
        }}
    ]
}}
"""

        corrected = call_gemini(prompt)

        if not isinstance(corrected, dict):
            raise ValueError(
                "Invalid question correction response."
            )

        questions = corrected.get("questions", [])

        if not isinstance(questions, list):
            raise ValueError(
                "Invalid corrected question list."
            )

    raise ValueError(
        "Gemini could not generate the required examination pattern. "
        f"Expected {pattern}, received {actual_counts}."
    )


# ==========================================
# VALIDATE TOPICS AND DUPLICATES
# ==========================================

def validate_topics_and_duplicates(questions, topics):

    allowed_topics = {
        topic.strip().casefold()
        for topic in topics
    }

    question_texts = set()

    for question in questions:

        topic = question.get("topic", "")

        if not isinstance(topic, str):
            raise ValueError("Invalid topic format.")

        if topic.strip().casefold() not in allowed_topics:
            raise ValueError(
                f"Invalid topic found: {topic}"
            )

        question_text = question.get("question_text", "")

        if (
            not isinstance(question_text, str)
            or not question_text.strip()
        ):
            raise ValueError(
                "Question text cannot be empty."
            )

        normalized_text = question_text.strip().casefold()

        if normalized_text in question_texts:
            raise ValueError("Duplicate questions found.")

        question_texts.add(normalized_text)


# ==========================================
# FINAL QUESTION PAPER VALIDATION
# ==========================================

def validate_generated_paper(
    questions,
    expected_marks,
    pattern
):

    expected_questions = sum(pattern.values())

    if len(questions) != expected_questions:
        raise ValueError(
            f"Expected {expected_questions} questions, "
            f"received {len(questions)}."
        )

    actual_counts = {
        "easy": 0,
        "medium": 0,
        "hard": 0
    }

    total_marks = 0

    for index, question in enumerate(questions):

        level = question.get("difficulty", "")

        if not isinstance(level, str):
            raise ValueError("Invalid difficulty format.")

        level = level.strip().lower()

        if level not in actual_counts:
            raise ValueError(
                f"Invalid difficulty: {level}"
            )

        actual_counts[level] += 1

        expected_question_marks = MARKS_BY_DIFFICULTY[level]

        question_marks = question.get("marks")

        if (
            not isinstance(question_marks, int)
            or isinstance(question_marks, bool)
            or question_marks != expected_question_marks
        ):
            raise ValueError(
                f"Question {index + 1}: {level.title()} questions "
                f"must carry exactly {expected_question_marks} marks."
            )

        question["question_number"] = index + 1

        question["section"] = {
            "easy": "A",
            "medium": "B",
            "hard": "C"
        }[level]

        total_marks += question_marks

    if actual_counts != pattern:
        raise ValueError(
            f"Difficulty distribution mismatch. "
            f"Expected {pattern}, received {actual_counts}."
        )

    if total_marks != expected_marks:
        raise ValueError(
            f"Total marks mismatch. Expected {expected_marks}, "
            f"received {total_marks}."
        )

    print("Question count validated:", len(questions))
    print("Section distribution validated:", actual_counts)
    print("Total marks validated:", total_marks)

    return True


# ==========================================
# MAIN QUESTION PAPER GENERATOR
# ==========================================

def generate_question_paper(
    subject,
    topics,
    marks
):

    if not subject or len(subject.strip()) < 2:
        raise ValueError("Please provide a valid subject.")

    if not topics:
        raise ValueError("Please provide at least one topic.")

    topics = [
        topic.strip()
        for topic in topics
        if isinstance(topic, str) and topic.strip()
    ]

    if not topics:
        raise ValueError("Please provide valid topics.")

    # Get fixed examination pattern
    pattern, total_questions = get_examination_pattern(marks)

    print("Selected total marks:", marks)
    print("Expected examination pattern:", pattern)
    print("Expected total questions:", total_questions)

    # Generate initial questions
    questions = generate_initial_questions(
        subject=subject,
        topics=topics,
        pattern=pattern
    )

    # Correct count and difficulty distribution
    questions = correct_question_paper(
        questions=questions,
        subject=subject,
        topics=topics,
        pattern=pattern
    )

    # Validate topics and duplicate questions
    validate_topics_and_duplicates(
        questions=questions,
        topics=topics
    )

    # Validate exact marks and question distribution
    validate_generated_paper(
        questions=questions,
        expected_marks=marks,
        pattern=pattern
    )

    # Final response
    return {
        "subject": subject,
        "total_marks": marks,
        "number_of_questions": total_questions,
        "questions": questions
    }

# ==========================================
# REGENERATE A SINGLE QUESTION USING GEMINI
# ==========================================

def regenerate_single_question(
    subject,
    topics,
    existing_question,
    existing_questions
):
    """
    Generate one replacement question while preserving
    the original question's marks and difficulty.
    """

    difficulty = existing_question["difficulty"].strip().lower()
    marks = existing_question["marks"]

    if difficulty not in MARKS_BY_DIFFICULTY:
     raise ValueError("Invalid question difficulty.")

# Preserve the original marks, including older question papers.

    existing_texts = [
        question["question_text"]
        for question in existing_questions
        if question["question_number"]
        != existing_question["question_number"]
    ]

    prompt = f"""
You are an experienced university examination paper setter.

Generate exactly ONE new examination question.

SUBJECT:
{subject}

ALLOWED TOPICS:
{json.dumps(topics)}

REQUIREMENTS:

Difficulty: {difficulty.title()}
Marks: {marks}
Question number: {existing_question["question_number"]}

RULES:

1. Generate exactly one question.
2. Maintain the specified difficulty.
3. Maintain exactly {marks} marks.
4. Use only the supplied topics.
5. Do not repeat or closely duplicate existing questions.
6. Use formal academic examination language.
7. Do not provide answers or solutions.
8. Return valid JSON only.

EXISTING QUESTIONS TO AVOID:
{json.dumps(existing_texts, ensure_ascii=False)}

OUTPUT FORMAT:

{{
    "question": {{
        "question_number": {existing_question["question_number"]},
        "question_text": "New examination question",
        "topic": "{topics[0]}",
        "marks": {marks},
        "difficulty": "{difficulty.title()}",
        "section": "{existing_question.get("section", "")}"
    }}
}}
"""

    result = call_gemini(prompt)

    if not isinstance(result, dict):
        raise ValueError("Invalid Gemini response.")

    new_question = result.get("question")

    if not isinstance(new_question, dict):
        raise ValueError("Gemini did not return a valid question.")

    # Validate question fields
    question_text = new_question.get("question_text", "")
    topic = new_question.get("topic", "")
    generated_marks = new_question.get("marks")
    generated_difficulty = str(
        new_question.get("difficulty", "")
    ).strip().lower()

    if not isinstance(question_text, str) or not question_text.strip():
        raise ValueError("Generated question text is empty.")

    allowed_topics = {
        topic.strip().casefold()
        for topic in topics
    }

    if not isinstance(topic, str) or topic.strip().casefold() not in allowed_topics:
        raise ValueError("Gemini generated a question with an invalid topic.")

    if generated_marks != marks:
        raise ValueError("Generated question has incorrect marks.")

    if generated_difficulty != difficulty:
        raise ValueError("Generated question has incorrect difficulty.")

    existing_normalized = {
        text.strip().casefold()
        for text in existing_texts
    }

    if question_text.strip().casefold() in existing_normalized:
        raise ValueError("Gemini generated a duplicate question.")

    # Preserve original question number and section
    new_question["question_number"] = existing_question["question_number"]
    new_question["marks"] = marks
    new_question["difficulty"] = difficulty.title()
    new_question["section"] = existing_question.get(
        "section",
        new_question.get("section", "")
    )

    return new_question
