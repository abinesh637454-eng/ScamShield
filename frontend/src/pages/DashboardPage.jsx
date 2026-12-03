import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import api from "../services/api.js";
import RiskBadge from "../components/RiskBadge.jsx";

// Module 5 – Authenticated User Dashboard with live MongoDB statistics and recent scans
const DashboardPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [summary, setSummary] = useState(null);
  const [recentScans, setRecentScans] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    // Load authenticated user profile and live MongoDB summary together
    Promise.all([api.get("/auth/me"), api.get("/dashboard/summary")])
      .then(([meRes, summaryRes]) => {
        setUser(meRes.data?.user || null);
        setSummary(summaryRes.data?.summary || null);
        setRecentScans(summaryRes.data?.recentScans || []);
      })
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
          return;
        }
        setErrorMessage(
          error.response?.data?.message || "Unable to load your dashboard."
        );
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [navigate]);

  if (isLoading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-600">
        Loading your workspace...
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="bg-white border border-red-200 rounded-2xl p-8">
        <p className="text-sm text-red-700 mb-4">{errorMessage}</p>
        <button
          type="button"
          onClick={() => {
            localStorage.removeItem("token");
            navigate("/login", { replace: true });
          }}
          className="rounded-xl bg-purple-700 hover:bg-purple-800 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          Back to Login
        </button>
      </div>
    );
  }

  if (!user || !summary) {
    return null;
  }

  const scanStats = [
    { label: "Total Scans", value: summary.totalScans, accent: "text-purple-800" },
    { label: "Low Risk", value: summary.lowRiskScans, accent: "text-emerald-700" },
    { label: "Medium Risk", value: summary.mediumRiskScans, accent: "text-amber-700" },
    { label: "High Risk", value: summary.highRiskScans, accent: "text-red-700" },
    { label: "Not Analysed", value: summary.unanalysedScans, accent: "text-stone-600" },
  ];

  const incidentStats = [
    { label: "Total Incidents", value: summary.totalIncidents, accent: "text-purple-800" },
    { label: "Pending", value: summary.pendingIncidents, accent: "text-stone-700" },
    { label: "Reported", value: summary.reportedIncidents, accent: "text-amber-700" },
    { label: "Resolved", value: summary.resolvedIncidents, accent: "text-emerald-700" },
    { label: "Complaint Drafts", value: summary.totalReports, accent: "text-purple-800" },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Actions */}
      <section className="bg-white border border-stone-200 rounded-2xl shadow-sm p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-purple-100 text-purple-800 text-xs font-semibold uppercase tracking-wide mb-3">
            Workspace
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">
            Welcome, {user.name}
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Signed in as <span className="font-medium text-stone-800">{user.email}</span>
          </p>
          <p className="text-sm text-stone-700 mt-3">
            You&apos;re successfully signed in. Your ScamShield workspace is ready.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            to="/submit"
            className="rounded-xl bg-purple-700 hover:bg-purple-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            Submit Suspicious Evidence
          </Link>
          <Link
            to="/history"
            className="rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 px-5 py-2.5 text-sm font-semibold text-amber-900 transition-colors"
          >
            Open Scam Tracker
          </Link>
        </div>
      </section>

      {/* Live Scan Statistics */}
      <section aria-labelledby="scan-stats-heading" className="space-y-3">
        <h2 id="scan-stats-heading" className="text-lg font-bold text-stone-900">
          Evidence Scan Summary
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {scanStats.map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-stone-200 rounded-2xl p-4"
            >
              <p className="text-xs font-medium text-stone-500">{stat.label}</p>
              <p className={`text-2xl font-bold mt-1 ${stat.accent}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Incident & Report Statistics */}
      <section aria-labelledby="incident-stats-heading" className="space-y-3">
        <h2 id="incident-stats-heading" className="text-lg font-bold text-stone-900">
          Incident &amp; Report Summary
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {incidentStats.map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-stone-200 rounded-2xl p-4"
            >
              <p className="text-xs font-medium text-stone-500">{stat.label}</p>
              <p className={`text-2xl font-bold mt-1 ${stat.accent}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Scans */}
      <section className="bg-white border border-stone-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-stone-900">Recent Scans</h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Your five most recent evidence submissions.
            </p>
          </div>
          <Link
            to="/history"
            className="text-sm font-semibold text-amber-700 hover:text-amber-800"
          >
            View All Scans &rarr;
          </Link>
        </div>

        {recentScans.length === 0 ? (
          <div className="rounded-xl border border-stone-200 bg-[#faf7f2] p-5 text-sm text-stone-600">
            No scans yet. Use <strong>Submit Suspicious Evidence</strong> above to analyze an email, text message, or URL.
          </div>
        ) : (
          <div className="divide-y divide-stone-200">
            {recentScans.map((scan) => (
              <div
                key={scan._id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                      {scan.inputType}
                    </span>
                    <RiskBadge riskLevel={scan.riskLevel} />
                    {scan.inputSubject && (
                      <span className="text-sm font-medium text-stone-800">
                        {scan.inputSubject}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500">
                    Submitted {new Date(scan.createdAt).toLocaleString()}
                  </p>
                </div>

                <Link
                  to={`/scans/${scan._id}`}
                  className="self-start sm:self-auto rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 px-3.5 py-1.5 text-xs font-semibold text-purple-800 transition-colors"
                >
                  View Analysis
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default DashboardPage;
