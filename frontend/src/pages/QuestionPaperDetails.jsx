
import { useEffect, useState, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import html2pdf from "html2pdf.js";

import API from "../services/api";
import "./QuestionPaperDetails.css";

function QuestionPaperDetails() {
  const { paper_id } = useParams();
  const paperRef = useRef(null);

  const [paper, setPaper] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [downloading, setDownloading] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [regeneratingQuestion, setRegeneratingQuestion] = useState(null);

  const [editSubject, setEditSubject] = useState("");
  const [editTopics, setEditTopics] = useState("");
  const [editQuestions, setEditQuestions] = useState([]);

  // Convert backend errors into readable text
  const getErrorMessage = (err, fallback) => {
    const detail = err.response?.data?.detail;

    if (Array.isArray(detail)) {
      return detail
        .map((item) => {
          const field = Array.isArray(item.loc)
            ? item.loc.join(".")
            : "Field";

          return `${field}: ${item.msg || "Invalid value"}`;
        })
        .join(" | ");
    }

    if (typeof detail === "string") {
      return detail;
    }

    return fallback;
  };

  // Fetch question paper
  const fetchPaper = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get(`/question-papers/${paper_id}`);
      const data = response.data;

      setPaper(data);
      setEditSubject(data.subject || "");

      setEditTopics(
        Array.isArray(data.topics) ? data.topics.join(", ") : ""
      );

      setEditQuestions(
        data.paper?.questions?.map((question) => ({
          ...question,
        })) || []
      );
    } catch (err) {
      console.error("Paper details error:", err);
      setError(
        getErrorMessage(err, "Unable to load question paper.")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaper();
  }, [paper_id]);

  // Start editing
  const handleEdit = () => {
    setEditSubject(paper.subject || "");

    setEditTopics(
      Array.isArray(paper.topics) ? paper.topics.join(", ") : ""
    );

    setEditQuestions(
      paper.paper?.questions?.map((question) => ({
        ...question,
      })) || []
    );

    setError("");
    setSuccess("");
    setIsEditing(true);
  };

  // Update question fields
  const handleQuestionChange = (index, field, value) => {
    setEditQuestions((previous) =>
      previous.map((question, i) =>
        i === index
          ? { ...question, [field]: value }
          : question
      )
    );
  };

  // Save edited question paper
  const handleSaveChanges = async () => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const cleanedTopics = editTopics
        .split(",")
        .map((topic) => topic.trim())
        .filter(Boolean);

      if (editSubject.trim().length < 2) {
        setError("Subject must contain at least 2 characters.");
        return;
      }

      if (cleanedTopics.length === 0) {
        setError("Please enter at least one topic.");
        return;
      }

      if (editQuestions.length === 0) {
        setError("At least one question is required.");
        return;
      }

      const updatedQuestions = editQuestions.map((question) => ({
        ...question,
        question_text: question.question_text?.trim() || "",
        topic: question.topic?.trim() || "",
      }));

      if (
        updatedQuestions.some(
          (question) =>
            !question.question_text ||
            !question.topic ||
            !cleanedTopics.includes(question.topic)
        )
      ) {
        setError(
          "Every question must have text and a topic selected from the topic list."
        );
        return;
      }

      const updateData = {
        subject: editSubject.trim(),
        topics: cleanedTopics,
        questions: updatedQuestions,
      };

      console.log("Updating question paper:", updateData);

      const response = await API.put(
        `/question-papers/${paper_id}`,
        updateData
      );

      await fetchPaper();
      setIsEditing(false);

      setSuccess(
        response.data.message ||
          "Question paper updated successfully."
      );
    } catch (err) {
      console.error("Update question paper error:", err);
      setError(
        getErrorMessage(err, "Unable to update question paper.")
      );
    } finally {
      setSaving(false);
    }
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setIsEditing(false);
    setError("");
    setSuccess("");
  };

  // Regenerate one question using Gemini
  const handleRegenerateQuestion = async (questionNumber) => {
    const confirmed = window.confirm(
      `Are you sure you want to regenerate Question ${questionNumber}? The existing question will be replaced.`
    );

    if (!confirmed) return;

    try {
      setRegeneratingQuestion(questionNumber);
      setError("");
      setSuccess("");

      const response = await API.post(
        `/question-papers/${paper_id}/regenerate/${questionNumber}`
      );

      // Reload the paper to display the saved replacement
      await fetchPaper();

      setSuccess(
        response.data.message ||
          `Question ${questionNumber} regenerated successfully.`
      );
    } catch (err) {
      console.error("Regenerate question error:", err);

      setError(
        getErrorMessage(
          err,
          `Unable to regenerate Question ${questionNumber}.`
        )
      );
    } finally {
      setRegeneratingQuestion(null);
    }
  };

  // Download PDF
  const handleDownloadPDF = async () => {
    if (!paperRef.current) return;

    try {
      setDownloading(true);
      setError("");

      const safeSubject = paper.subject.replace(
        /[^a-z0-9]/gi,
        "_"
      );

      const options = {
        margin: [10, 10, 10, 10],
        filename: `Question_Paper_${paper.paper_id}_${safeSubject}.pdf`,
        image: {
          type: "jpeg",
          quality: 0.98,
        },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
        },
        jsPDF: {
          unit: "mm",
          format: "a4",
          orientation: "portrait",
        },
        pagebreak: {
          mode: ["css", "legacy"],
        },
      };

      await html2pdf()
        .set(options)
        .from(paperRef.current)
        .save();
    } catch (err) {
      console.error("PDF download error:", err);
      setError("Unable to download PDF. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="details-message">
        Loading question paper...
      </div>
    );
  }

  if (!paper) {
    return (
      <div className="details-message">
        <p>{error || "Question paper data not found."}</p>
        <Link to="/question-paper-history">
          Back to History
        </Link>
      </div>
    );
  }

  const questions = paper.paper?.questions || [];

  const sections = [
    {
      name: "Easy",
      title: "SECTION A - Short Answer Questions",
    },
    {
      name: "Medium",
      title: "SECTION B - Descriptive Questions",
    },
    {
      name: "Hard",
      title: "SECTION C - Long Answer Questions",
    },
  ];

  return (
    <div className="details-container">
      <div className="details-card">
        {/* Action Buttons */}
        <div className="details-actions">
          <Link to="/question-paper-history">
            ← Back to History
          </Link>

          <div className="details-buttons">
            {!isEditing && (
              <>
                <button
                  type="button"
                  onClick={handleEdit}
                  className="edit-paper-button"
                  disabled={regeneratingQuestion !== null}
                >
                  Edit Question Paper
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  disabled={regeneratingQuestion !== null}
                >
                  Print Question Paper
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  disabled={downloading || regeneratingQuestion !== null}
                  className="download-pdf-button"
                >
                  {downloading ? "Downloading..." : "Download PDF"}
                </button>
              </>
            )}

            {isEditing && (
              <>
                <button
                  type="button"
                  onClick={handleSaveChanges}
                  disabled={saving}
                  className="save-paper-button"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>

                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={saving}
                  className="cancel-edit-button"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="details-message details-error">
            {error}
          </div>
        )}

        {/* Success Message */}
        {success && (
          <div className="details-message details-success">
            {success}
          </div>
        )}

        {/* Editing Form */}
        {isEditing && (
          <div className="edit-paper-form">
            <h2>Edit Question Paper</h2>

            <div className="edit-field">
              <label>Subject Name</label>
              <input
                type="text"
                value={editSubject}
                onChange={(e) => setEditSubject(e.target.value)}
              />
            </div>

            <div className="edit-field">
              <label>Topics (comma separated)</label>
              <input
                type="text"
                value={editTopics}
                onChange={(e) => setEditTopics(e.target.value)}
              />
            </div>

            <h3>Edit Questions</h3>

            {editQuestions.map((question, index) => (
              <div
                className="edit-question-card"
                key={question.question_number}
              >
                <h4>
                  Question {question.question_number} ({question.marks} Marks)
                </h4>

                <label>Question Text</label>
                <textarea
                  value={question.question_text}
                  onChange={(e) =>
                    handleQuestionChange(
                      index,
                      "question_text",
                      e.target.value
                    )
                  }
                  rows={3}
                />

                <label>Topic</label>
                <select
                  value={question.topic}
                  onChange={(e) =>
                    handleQuestionChange(
                      index,
                      "topic",
                      e.target.value
                    )
                  }
                >
                  {editTopics
                    .split(",")
                    .map((topic) => topic.trim())
                    .filter(Boolean)
                    .map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                </select>
              </div>
            ))}
          </div>
        )}

        {/* Question Paper Preview */}
        <div
          className="details-paper"
          ref={paperRef}
          style={{
            display: isEditing ? "none" : "block",
          }}
        >
          <div className="details-header">
            <h1>University Examination</h1>
            <h2>{paper.subject}</h2>
            <p>Model Question Paper</p>
            <p>Paper ID: {paper.paper_id}</p>
            <p>Maximum Marks: {paper.total_marks}</p>
          </div>

          <div className="details-instructions">
            <h3>Instructions:</h3>
            <p>1. Answer all questions.</p>
            <p>2. Read each question carefully.</p>
            <p>3. Marks are indicated against each question.</p>
          </div>

          {sections.map((section) => {
            const sectionQuestions = questions.filter(
              (question) =>
                question.difficulty?.toLowerCase() ===
                section.name.toLowerCase()
            );

            if (sectionQuestions.length === 0) {
              return null;
            }

            return (
              <div
                className="details-section"
                key={section.name}
              >
                <h3>{section.title}</h3>

                {sectionQuestions.map((question) => (
                  <div
                    className="details-question"
                    key={question.question_number}
                  >
                    <div className="details-question-row">
                      <span>
                        Q{question.question_number}.{" "}
                        {question.question_text}
                      </span>

                      <strong>
                        [{question.marks} Marks]
                      </strong>
                    </div>

                    <small>Topic: {question.topic}</small>

                    {!isEditing && (
                      <div className="regenerate-question-actions">
                        <button
                          type="button"
                          className="regenerate-question-button"
                          onClick={() =>
                            handleRegenerateQuestion(
                              question.question_number
                            )
                          }
                          disabled={
                            regeneratingQuestion !== null ||
                            saving ||
                            downloading
                          }
                          data-html2canvas-ignore="true"
                        >
                          {regeneratingQuestion ===
                          question.question_number
                            ? "Regenerating..."
                            : "Regenerate Question"}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default QuestionPaperDetails;
