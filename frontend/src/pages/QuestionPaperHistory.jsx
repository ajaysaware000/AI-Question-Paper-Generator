
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import "./QuestionPaperHistory.css";

function QuestionPaperHistory() {
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  // Search, filter and sorting states
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMarks, setSelectedMarks] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");

  const fetchQuestionPapers = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/question-papers");
      setPapers(response.data);

    } catch (err) {
      console.error("History fetch error:", err);

      setError(
        err.response?.data?.detail ||
        "Unable to load question paper history."
      );

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestionPapers();
  }, []);

  // Search, filter and sort papers
  const filteredPapers = useMemo(() => {
    let result = [...papers];

    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase().trim();

      result = result.filter((paper) => {
        const subject = (paper.subject || "").toLowerCase();

        const topics = Array.isArray(paper.topics)
          ? paper.topics.join(" ").toLowerCase()
          : (paper.topics || "").toLowerCase();

        return subject.includes(search) || topics.includes(search);
      });
    }

    if (selectedMarks !== "all") {
      result = result.filter(
        (paper) => Number(paper.total_marks) === Number(selectedMarks)
      );
    }

    result.sort((a, b) => {
      const dateA = new Date(a.created_at || 0).getTime();
      const dateB = new Date(b.created_at || 0).getTime();

      return sortOrder === "newest"
        ? dateB - dateA
        : dateA - dateB;
    });

    return result;
  }, [papers, searchTerm, selectedMarks, sortOrder]);

  // Assign a separate display number to each user's paper.
  // The actual paper_id remains unchanged for API operations.
  const displayNumbers = useMemo(() => {
    const orderedPapers = [...papers].sort((a, b) => {
      const dateA = new Date(a.created_at || 0).getTime();
      const dateB = new Date(b.created_at || 0).getTime();

      if (dateB !== dateA) {
        return dateB - dateA;
      }

      return b.paper_id - a.paper_id;
    });

    const numbers = {};

    orderedPapers.forEach((paper, index) => {
      numbers[paper.paper_id] = index + 1;
    });

    return numbers;
  }, [papers]);

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedMarks("all");
    setSortOrder("newest");
  };

  const handleDelete = async (paper) => {
    const displayNumber = displayNumbers[paper.paper_id];

    const confirmed = window.confirm(
      `Are you sure you want to delete Paper #${displayNumber} (${paper.subject})? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(paper.paper_id);
      setError("");
      setSuccess("");

      await API.delete(`/question-papers/${paper.paper_id}`);

      setPapers((previous) =>
        previous.filter(
          (item) => item.paper_id !== paper.paper_id
        )
      );

      setSuccess(
        `Question Paper #${displayNumber} deleted successfully.`
      );

    } catch (err) {
      console.error("Delete paper error:", err);

      setError(
        err.response?.data?.detail ||
        "Unable to delete question paper."
      );

    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleString();
  };

  return (
    <div className="history-container">
      <div className="history-card">

        <div className="history-header">
          <div>
            <h1>Question Paper History</h1>
            <p>
              View and manage your previously generated question papers.
            </p>
          </div>

          <Link
            to="/generate-paper"
            className="history-generate-link"
          >
            + Generate New Paper
          </Link>
        </div>

        {loading && (
          <div className="history-message">
            Loading question papers...
          </div>
        )}

        {error && (
          <div className="history-error">
            {error}
          </div>
        )}

        {success && (
          <div className="history-success">
            {success}
          </div>
        )}

        {!loading && !error && papers.length === 0 && (
          <div className="history-empty">
            <h3>No Question Papers Found</h3>
            <p>Generate your first question paper to see it here.</p>
          </div>
        )}

        {!loading && papers.length > 0 && (
          <>
            <div className="history-summary">
              Total Generated Papers: <strong>{papers.length}</strong>
            </div>

            {/* Search and Filter Section */}
            <div className="history-filter-section">

              <div className="history-filter-group search-group">
                <label htmlFor="paper-search">
                  Search Papers
                </label>

                <input
                  id="paper-search"
                  type="text"
                  placeholder="Search by subject or topic..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="history-filter-group">
                <label htmlFor="marks-filter">
                  Filter by Total Marks
                </label>

                <select
                  id="marks-filter"
                  value={selectedMarks}
                  onChange={(e) => setSelectedMarks(e.target.value)}
                >
                  <option value="all">All Marks</option>
                  <option value="30">30 Marks</option>
                  <option value="50">50 Marks</option>
                  <option value="60">60 Marks</option>
                  <option value="75">75 Marks</option>
                  <option value="80">80 Marks</option>
                  <option value="100">100 Marks</option>
                </select>
              </div>

              <div className="history-filter-group">
                <label htmlFor="sort-papers">
                  Sort By
                </label>

                <select
                  id="sort-papers"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>

              <button
                type="button"
                className="history-clear-button"
                onClick={clearFilters}
              >
                Clear Filters
              </button>

            </div>

            <div className="history-results-count">
              Showing <strong>{filteredPapers.length}</strong> of{" "}
              <strong>{papers.length}</strong> question papers
            </div>

            {filteredPapers.length === 0 ? (
              <div className="history-empty">
                <h3>No Matching Question Papers</h3>
                <p>Try changing your search or filter options.</p>
              </div>
            ) : (
              <div className="history-table-wrapper">
                <table className="history-table">

                  <thead>
                    <tr>
                      <th>Paper ID</th>
                      <th>Subject</th>
                      <th>Topics</th>
                      <th>Total Marks</th>
                      <th>Created At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredPapers.map((paper) => {
                      const displayNumber = displayNumbers[paper.paper_id];

                      return (
                        <tr key={paper.paper_id}>

                          {/* User-specific display number */}
                          <td>#{displayNumber}</td>

                          <td>{paper.subject}</td>

                          <td>
                            {Array.isArray(paper.topics)
                              ? paper.topics.join(", ")
                              : paper.topics}
                          </td>

                          <td>{paper.total_marks}</td>

                          <td>{formatDate(paper.created_at)}</td>

                          <td>
                            <div className="history-actions">

                              <Link
                                to={`/question-paper-history/${paper.paper_id}`}
                                className="history-view-button"
                              >
                                View
                              </Link>

                              <button
                                type="button"
                                className="history-delete-button"
                                onClick={() => handleDelete(paper)}
                                disabled={deletingId === paper.paper_id}
                              >
                                {deletingId === paper.paper_id
                                  ? "Deleting..."
                                  : "Delete"}
                              </button>

                            </div>
                          </td>

                        </tr>
                      );
                    })}
                  </tbody>

                </table>
              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
}

export default QuestionPaperHistory;
