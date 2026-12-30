
import { useState, useRef } from "react";
import API from "../services/api";
import html2pdf from "html2pdf.js";
import "./GeneratePaper.css";

const EXAM_PATTERNS = {
  30: { section_a: 5, section_b: 2, section_c: 1, total: 8 },
  50: { section_a: 5, section_b: 4, section_c: 2, total: 11 },
  60: { section_a: 5, section_b: 6, section_c: 2, total: 13 },
  75: { section_a: 5, section_b: 5, section_c: 4, total: 14 },
  80: { section_a: 5, section_b: 6, section_c: 4, total: 15 },
  100: { section_a: 10, section_b: 8, section_c: 4, total: 22 },
};

const SECTIONS = [
  {
    key: "section_a",
    difficulty: "Easy",
    title: "SECTION A - Short Answer Questions",
    marks: 2,
  },
  {
    key: "section_b",
    difficulty: "Medium",
    title: "SECTION B - Descriptive Questions",
    marks: 5,
  },
  {
    key: "section_c",
    difficulty: "Hard",
    title: "SECTION C - Long Answer Questions",
    marks: 10,
  },
];

function GeneratePaper() {
  const [formData, setFormData] = useState({
    subject: "",
    topics: "",
    marks: 30,
  });

  const [paper, setPaper] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSaved, setIsSaved] = useState(false);

  const paperRef = useRef(null);

  const selectedPattern = EXAM_PATTERNS[formData.marks];

  // Handle form changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: name === "marks" ? Number(value) : value,
    }));
  };

  // Read backend error messages
  const getErrorMessage = (err, fallback) => {
    const detail = err.response?.data?.detail;

    if (Array.isArray(detail)) {
      return detail.map((item) => item.msg).join(", ");
    }

    if (typeof detail === "string") {
      return detail;
    }

    return err.message || fallback;
  };

  // ==========================================
  // GENERATE PREVIEW WITHOUT SAVING
  // ==========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");
    setPaper(null);
    setIsSaved(false);

    if (formData.subject.trim().length < 2) {
      setError("Subject must contain at least 2 characters.");
      return;
    }

    const topics = formData.topics
      .split(",")
      .map((topic) => topic.trim())
      .filter(Boolean);

    if (topics.length === 0) {
      setError("Please enter at least one topic.");
      return;
    }

    try {
      setLoading(true);

      const requestData = {
        subject: formData.subject.trim(),
        topics,
        marks: Number(formData.marks),
      };

      console.log("Generating preview:", requestData);

      // New preview API - does not save to SQLite
      const response = await API.post(
        "/preview-paper",
        requestData
      );

      const generatedPaper = response.data;

      if (
        !generatedPaper ||
        !Array.isArray(generatedPaper.questions) ||
        generatedPaper.questions.length === 0
      ) {
        throw new Error(
          "Paper was generated, but no questions were received."
        );
      }

      setPaper(generatedPaper);
      setSuccess(
        "Preview generated successfully. Review your paper before saving."
      );

      setTimeout(() => {
        document
          .getElementById("generated-paper")
          ?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
      }, 100);

    } catch (err) {
      console.error("Preview generation error:", err);

      setError(
        getErrorMessage(
          err,
          "Unable to generate question paper preview."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // SAVE PREVIEW TO SQLITE
  // ==========================================

  const handleSavePaper = async () => {
    if (!paper || isSaved) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const saveData = {
        subject: paper.subject,
        topics: paper.topics,
        marks: paper.total_marks,
        questions: paper.questions,
      };

      console.log("Saving question paper:", saveData);

      const response = await API.post(
        "/save-paper",
        saveData
      );

      const savedPaper = response.data;

      setPaper((previous) => ({
        ...previous,
        ...savedPaper,
        paper_id: savedPaper.paper_id,
      }));

      setIsSaved(true);

      setSuccess(
        `Question paper saved successfully! Paper ID: #${savedPaper.paper_id}`
      );

    } catch (err) {
      console.error("Save question paper error:", err);

      setError(
        getErrorMessage(
          err,
          "Unable to save question paper."
        )
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // DISCARD PREVIEW
  // ==========================================

  const handleDiscardPreview = () => {
    const confirmed = window.confirm(
      "Are you sure you want to discard this preview? Unsaved changes will be lost."
    );

    if (!confirmed) return;

    setPaper(null);
    setIsSaved(false);
    setError("");
    setSuccess("");
  };

  // ==========================================
  // PRINT QUESTION PAPER
  // ==========================================

  const handlePrint = () => {
    window.print();
  };

  // ==========================================
  // DOWNLOAD QUESTION PAPER AS PDF
  // ==========================================

  const handleDownloadPDF = async () => {
    if (!paperRef.current || !paper) return;

    try {
      setDownloading(true);
      setError("");

      const safeSubject = paper.subject.replace(
        /[^a-z0-9]/gi,
        "_"
      );

      const paperIdentifier = isSaved
        ? paper.paper_id
        : "Preview";

      const options = {
        margin: [12, 12, 12, 12],

        filename: `Question_Paper_${paperIdentifier}_${safeSubject}.pdf`,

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

  return (
    <div className="generator-container">
      <div className="generator-card">

        {/* PAGE HEADER */}
        <div className="generator-header">
          <h1>AI Question Paper Generator</h1>
          <p>Configure your examination question paper</p>
        </div>

        {/* GENERATION FORM */}
        <form onSubmit={handleSubmit}>

          <div className="form-group">
            <label>Subject</label>

            <input
              type="text"
              name="subject"
              placeholder="Enter subject name"
              value={formData.subject}
              onChange={handleChange}
              required
              minLength={2}
              disabled={loading || saving}
            />
          </div>

          <div className="form-group">
            <label>Topics (comma separated)</label>

            <input
              type="text"
              name="topics"
              placeholder="Enter topics separated by commas"
              value={formData.topics}
              onChange={handleChange}
              required
              disabled={loading || saving}
            />
          </div>

          <div className="form-group">
            <label>Total Marks</label>

            <select
              name="marks"
              value={formData.marks}
              onChange={handleChange}
              disabled={loading || saving}
            >
              {[30, 50, 60, 75, 80, 100].map((mark) => (
                <option key={mark} value={mark}>
                  {mark} Marks
                </option>
              ))}
            </select>
          </div>

          {/* EXAMINATION PATTERN */}
          <div className="pattern-preview">
            <h3>Examination Pattern</h3>

            <p>
              Total Questions: {selectedPattern.total}
            </p>

            <div className="pattern-row">
              <span>Section A - Easy</span>
              <strong>
                {selectedPattern.section_a} × 2 ={" "}
                {selectedPattern.section_a * 2} Marks
              </strong>
            </div>

            <div className="pattern-row">
              <span>Section B - Medium</span>
              <strong>
                {selectedPattern.section_b} × 5 ={" "}
                {selectedPattern.section_b * 5} Marks
              </strong>
            </div>

            <div className="pattern-row">
              <span>Section C - Hard</span>
              <strong>
                {selectedPattern.section_c} × 10 ={" "}
                {selectedPattern.section_c * 10} Marks
              </strong>
            </div>
          </div>

          <button
            type="submit"
            className="generate-button"
            disabled={loading || saving}
          >
            {loading
              ? "Generating Preview..."
              : "Generate Question Paper Preview"}
          </button>

        </form>

        {/* ERROR MESSAGE */}
        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {/* SUCCESS MESSAGE */}
        {success && (
          <div className="success-message">
            {success}
          </div>
        )}

        {/* QUESTION PAPER PREVIEW */}
        {paper && (
          <>
            {/* PREVIEW STATUS */}
            <div className="preview-status">
              <h3>
                {isSaved
                  ? "Question Paper Saved"
                  : "Question Paper Preview"}
              </h3>

              <p>
                {isSaved
                  ? `Saved successfully. Paper ID: #${paper.paper_id}`
                  : "This paper has not been saved yet. Review it before saving."}
              </p>
            </div>

            <div
              className="paper-preview"
              id="generated-paper"
              ref={paperRef}
            >

              <div className="paper-header">
                <h2>University Examination</h2>
                <h3>{paper.subject}</h3>
                <p>Model Question Paper</p>

                {isSaved && (
                  <p>Paper ID: {paper.paper_id}</p>
                )}

                <p>Maximum Marks: {paper.total_marks}</p>
              </div>

              <div className="paper-instructions">
                <h3>Instructions:</h3>
                <p>1. Answer all questions.</p>
                <p>2. Read each question carefully.</p>
                <p>3. Marks are indicated against each question.</p>
              </div>

              {SECTIONS.map((section) => {
                const sectionQuestions = paper.questions.filter(
                  (question) =>
                    question.difficulty?.toLowerCase() ===
                    section.difficulty.toLowerCase()
                );

                if (sectionQuestions.length === 0) return null;

                return (
                  <div
                    className="question-section"
                    key={section.key}
                  >
                    <h3 className="section-heading">
                      {section.title} ({section.marks} Marks Each)
                    </h3>

                    <p className="section-instructions">
                      Answer all questions.
                    </p>

                    {sectionQuestions.map((question) => (
                      <div
                        className="question-item"
                        key={question.question_number}
                      >
                        <div className="question-content">
                          <span>
                            Q{question.question_number}.{" "}
                            {question.question_text}
                          </span>

                          <span className="question-marks">
                            [{question.marks} Marks]
                          </span>
                        </div>

                        <small>
                          Topic: {question.topic}
                        </small>
                      </div>
                    ))}
                  </div>
                );
              })}

            </div>

            {/* PREVIEW ACTION BUTTONS */}
            <div className="paper-actions">

              {!isSaved && (
                <>
                  <button
                    type="button"
                    onClick={handleSavePaper}
                    className="save-preview-button"
                    disabled={saving || downloading}
                  >
                    {saving
                      ? "Saving Question Paper..."
                      : "Save Question Paper"}
                  </button>

                  <button
                    type="button"
                    onClick={handleDiscardPreview}
                    className="discard-preview-button"
                    disabled={saving || downloading}
                  >
                    Discard Preview
                  </button>
                </>
              )}

              {isSaved && (
                <button
                  type="button"
                  onClick={() => {
                    window.location.href =
                      `/question-paper-history/${paper.paper_id}`;
                  }}
                  className="save-preview-button"
                >
                  View Saved Question Paper
                </button>
              )}

              <button
                type="button"
                onClick={handlePrint}
                className="generate-button"
                disabled={saving || downloading}
              >
                Print Question Paper
              </button>

              <button
                type="button"
                onClick={handleDownloadPDF}
                className="download-pdf-button"
                disabled={downloading || saving}
              >
                {downloading
                  ? "Downloading PDF..."
                  : "Download PDF"}
              </button>

            </div>
          </>
        )}

      </div>
    </div>
  );
}

export default GeneratePaper;
