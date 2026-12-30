
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { getQuestionPapers } from "../services/api";
import "./Dashboard.css";

function Dashboard() {
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPapers = async () => {
      try {
        const data = await getQuestionPapers();
        setPapers(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Dashboard data error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPapers();
  }, []);

  const totalPapers = papers.length;
  const totalMarks = papers.reduce(
    (sum, paper) => sum + (Number(paper.total_marks) || 0),
    0
  );
  const subjects = new Set(
    papers.map((paper) => paper.subject).filter(Boolean)
  ).size;

  const recentPapers = [...papers]
    .sort(
      (a, b) =>
        new Date(b.created_at || 0) - new Date(a.created_at || 0)
    )
    .slice(0, 5);

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome to your AI Question Paper Generator</p>
        </div>
        <Link to="/generate-paper" className="dashboard-primary-btn">
          + Create Question Paper
        </Link>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <span className="stat-icon">📄</span>
          <h3>Total Question Papers</h3>
          <h2>{loading ? "..." : totalPapers}</h2>
        </div>

        <div className="stat-card">
          <span className="stat-icon">📚</span>
          <h3>Subjects Covered</h3>
          <h2>{loading ? "..." : subjects}</h2>
        </div>

        <div className="stat-card">
          <span className="stat-icon">📝</span>
          <h3>Total Marks Generated</h3>
          <h2>{loading ? "..." : totalMarks}</h2>
        </div>
      </div>

      <div className="dashboard-actions">
        <h2>Quick Actions</h2>

        <div className="action-grid">
          <Link to="/generate-paper" className="action-card">
            <span>✍️</span>
            <h3>Generate Question Paper</h3>
            <p>Create a new question paper using AI.</p>
          </Link>

          <Link to="/question-paper-history" className="action-card">
            <span>📂</span>
            <h3>View Paper History</h3>
            <p>View and manage your saved question papers.</p>
          </Link>
        </div>
      </div>

      <div className="recent-papers">
        <div className="recent-papers-header">
          <h2>Recent Question Papers</h2>
          <Link to="/question-paper-history">View All</Link>
        </div>

        {loading ? (
          <p className="dashboard-message">Loading question papers...</p>
        ) : recentPapers.length === 0 ? (
          <p className="dashboard-message">
            No question papers created yet. Generate your first paper!
          </p>
        ) : (
          <div className="dashboard-table-wrapper">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Paper ID</th>
                  <th>Subject</th>
                  <th>Total Marks</th>
                  <th>Created At</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentPapers.map((paper) => (
                  <tr key={paper.paper_id}>
                    <td>#{paper.paper_id}</td>
                    <td>{paper.subject}</td>
                    <td>{paper.total_marks}</td>
                    <td>
                      {paper.created_at
                        ? new Date(paper.created_at).toLocaleDateString()
                        : "—"}
                    </td>
                    <td>
                      <Link
                        to={`/question-paper-history/${paper.paper_id}`}
                        className="dashboard-view-btn"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
