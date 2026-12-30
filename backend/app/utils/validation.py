
def validate_question_paper(
    paper,
    expected_marks,
    expected_questions,
    expected_topics,
    difficulty
):
    questions = paper.get("questions", [])

    # 1. Validate question count
    if len(questions) != expected_questions:
        raise ValueError(
            f"Expected {expected_questions} questions, "
            f"but received {len(questions)}."
        )

    # 2. Validate question format and marks
    for question in questions:

        if not isinstance(question, dict):
            raise ValueError("Invalid question format.")

        if not question.get("question_text"):
            raise ValueError("Question text cannot be empty.")

        question_marks = question.get("marks")

        if (
            not isinstance(question_marks, int)
            or isinstance(question_marks, bool)
            or question_marks <= 0
        ):
            raise ValueError(
                "Every question must have positive integer marks."
            )

    # 3. Validate total marks
    total = sum(
        question["marks"] for question in questions
    )

    if total != expected_marks:
        raise ValueError(
            f"Total marks mismatch: Expected {expected_marks}, "
            f"received {total}."
        )

    # 4. Validate topics
    allowed_topics = {
        topic.strip().casefold()
        for topic in expected_topics
    }

    for question in questions:

        topic = question.get("topic", "")

        if not isinstance(topic, str):
            raise ValueError("Invalid topic format.")

        topic = topic.strip().casefold()

        if topic not in allowed_topics:
            raise ValueError(
                f"Invalid topic found: {question.get('topic')}"
            )

    # 5. Validate duplicate questions
    question_texts = [
        question["question_text"].strip().casefold()
        for question in questions
    ]

    if len(question_texts) != len(set(question_texts)):
        raise ValueError("Duplicate questions found.")

    # 6. Count difficulty levels
    actual = {
        "easy": 0,
        "medium": 0,
        "hard": 0
    }

    for question in questions:

        level = question.get("difficulty", "")

        if not isinstance(level, str):
            raise ValueError("Invalid difficulty format.")

        level = level.strip().lower()

        if level not in actual:
            raise ValueError(
                f"Invalid difficulty: {level}"
            )

        actual[level] += 1

    # 7. Calculate exact expected difficulty counts
    percentages = difficulty.model_dump()

    exact_counts = {
        level: expected_questions * percentage / 100
        for level, percentage in percentages.items()
    }

    expected_counts = {
        level: int(count)
        for level, count in exact_counts.items()
    }

    remaining = (
        expected_questions - sum(expected_counts.values())
    )

    sorted_levels = sorted(
        exact_counts,
        key=lambda level: (
            exact_counts[level] - expected_counts[level]
        ),
        reverse=True
    )

    for level in sorted_levels[:remaining]:
        expected_counts[level] += 1

    # 8. Validate difficulty distribution
    for level in expected_counts:

        if actual[level] != expected_counts[level]:
            raise ValueError(
                f"Difficulty distribution mismatch for {level}. "
                f"Expected {expected_counts[level]} questions, "
                f"received {actual[level]}."
            )

    return True
