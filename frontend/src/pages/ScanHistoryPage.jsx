import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import api from "../services/api.js";
import RiskBadge from "../components/RiskBadge.jsx";

const STATUS_BADGE_STYLES = {
  PENDING: "bg-stone-100 text-stone-700 border-stone-300",
  REPORTED: "bg-amber-50 text-amber-900 border-amber-300",
  RESOLVED: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

// Module 5 – Searchable and filterable Scan History & Scam Tracker
const ScanHistoryPage = () => {
  const navigate = useNavigate();

  const [scans, setScans] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Status update feedback state
  const [updatingIncidentId, setUpdatingIncidentId] = useState("");
  const [statusFeedback, setStatusFeedback] = useState("");
  const [statusError, setStatusError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/scans"), api.get("/incidents"), api.get("/reports")])
      .then(([scansRes, incidentsRes, reportsRes]) => {
        setScans(scansRes.data?.scans || []);
        setIncidents(incidentsRes.data?.incidents || []);
        setReports(reportsRes.data?.reports || []);
      })
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
          return;
        }
        setErrorMessage(
          error.response?.data?.message || "Unable to load your scan history."
        );
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [navigate]);

  // Match each scan with its optional incident and report using scanId
  const findIncidentForScan = (scanId) => {
    return incidents.find((inc) => {
      const incScanId =
        typeof inc.scanId === "object" ? inc.scanId?._id : inc.scanId;
      return incScanId === scanId;
    });
  };

  const findReportForScan = (scanId) => {
    return reports.find((rep) => {
      const repScanId =
        typeof rep.scanId === "object" ? rep.scanId?._id : rep.scanId;
      return repScanId === scanId;
    });
  };

  const handleStatusChange = (incidentId, nextStatus) => {
    setStatusFeedback("");
    setStatusError("");
    setUpdatingIncidentId(incidentId);

    api
      .patch(`/incidents/${incidentId}/status`, { status: nextStatus })
      .then((response) => {
        const updated = response.data?.incident;
        if (updated) {
          setIncidents((prev) =>
            prev.map((inc) =>
              inc._id === incidentId
                ? { ...inc, status: updated.status, statusUpdatedAt: updated.statusUpdatedAt }
                : inc
            )
          );
          setStatusFeedback(`Incident status updated to ${updated.status}.`);
        }
      })
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
          return;
        }
        setStatusError(
          error.response?.data?.message || "Unable to update incident status."
        );
      })
      .finally(() => {
        setUpdatingIncidentId("");
      });
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setTypeFilter("ALL");
    setRiskFilter("ALL");
    setStatusFilter("ALL");
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();

  // Combine loaded scans with their matched incident/report and apply search + filters
  const filteredRows = scans
    .map((scan) => ({
      scan,
      incident: findIncidentForScan(scan._id) || null,
      report: findReportForScan(scan._id) || null,
    }))
    .filter(({ scan, incident }) => {
      if (typeFilter !== "ALL" && scan.inputType !== typeFilter) {
        return false;
      }

      if (riskFilter === "NOT_ANALYSED") {
        if (scan.riskLevel) return false;
      } else if (riskFilter !== "ALL" && scan.riskLevel !== riskFilter) {
        return false;
      }

      const currentStatus = incident ? incident.status || "PENDING" : "NO_INCIDENT";
      if (statusFilter !== "ALL" && currentStatus !== statusFilter) {
        return false;
      }

      if (normalizedSearch) {
        const haystack = [
          scan._id,
          scan.inputType,
          scan.inputSubject || "",
          scan.submittedContent || "",
          scan.senderInfo || "",
        ]
          .join(" ")
          .toLowerCase();

        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }

      return true;
    });

  if (isLoading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-600">
        Loading your scan history and tracker...
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="bg-white border border-red-200 rounded-2xl p-8 space-y-4">
        <p className="text-sm text-red-700">{errorMessage}</p>
        <Link
          to="/dashboard"
          className="inline-block rounded-xl bg-purple-700 hover:bg-purple-800 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-stone-200 rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-stone-200 pb-5 mb-5">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-purple-100 text-purple-800 text-xs font-semibold uppercase tracking-wide mb-2">
              Module 5 · Scam Tracker
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">
              Scan History &amp; Incident Tracker
            </h1>
            <p className="text-sm text-stone-600 mt-1">
              Revisit saved scans, view complaint drafts, and track your self-reported incident statuses.
            </p>
          </div>
          <Link
            to="/submit"
            className="self-start sm:self-auto rounded-xl bg-purple-700 hover:bg-purple-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            + New Evidence Scan
          </Link>
        </div>

        {/* User-managed tracking label explanation */}
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs sm:text-sm text-amber-950">
          Tracking statuses (<strong>PENDING</strong>, <strong>REPORTED</strong>, <strong>RESOLVED</strong>) are user-managed labels for your own organization. ScamShield does not verify official complaint submission or resolution.
        </div>

        {/* Search & Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <label htmlFor="searchQuery" className="block text-xs font-medium text-stone-600 mb-1">
              Search (Scan ID, type, or content)
            </label>
            <input
              id="searchQuery"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ID, keyword, or message..."
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="typeFilter" className="block text-xs font-medium text-stone-600 mb-1">
              Evidence Type
            </label>
            <select
              id="typeFilter"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="email">Email</option>
              <option value="text">Text</option>
              <option value="url">URL</option>
            </select>
          </div>

          <div>
            <label htmlFor="riskFilter" className="block text-xs font-medium text-stone-600 mb-1">
              Scan Risk
            </label>
            <select
              id="riskFilter"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Risks</option>
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="NOT_ANALYSED">NOT ANALYSED</option>
            </select>
          </div>

          <div>
            <label htmlFor="statusFilter" className="block text-xs font-medium text-stone-600 mb-1">
              Incident Status
            </label>
            <select
              id="statusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="REPORTED">REPORTED</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="NO_INCIDENT">No Assessment</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
          <span>
            Showing <strong>{filteredRows.length}</strong> of <strong>{scans.length}</strong> scans
          </span>
          <button
            type="button"
            onClick={handleResetFilters}
            className="font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>

        {statusFeedback && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {statusFeedback}
          </div>
        )}

        {statusError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
            {statusError}
          </div>
        )}
      </section>

      {/* Results List */}
      {filteredRows.length === 0 ? (
        <section className="bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-3">
          <p className="text-base font-semibold text-stone-900">
            {scans.length === 0
              ? "No scans submitted yet"
              : "No scans match your current search or filters"}
          </p>
          <p className="text-sm text-stone-600">
            {scans.length === 0
              ? "Submit an email, text message, or URL to start building your ScamShield history."
              : "Try clearing your search text or resetting the filters."}
          </p>
          {scans.length === 0 ? (
            <Link
              to="/submit"
              className="inline-block rounded-xl bg-purple-700 hover:bg-purple-800 px-4 py-2 text-sm font-semibold text-white"
            >
              Submit Suspicious Evidence
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-xl border border-stone-300 bg-stone-50 hover:bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-700 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </section>
      ) : (
        <section className="space-y-4">
          {filteredRows.map(({ scan, incident, report }) => {
            const currentStatus = incident ? incident.status || "PENDING" : null;
            const isUpdating = incident && updatingIncidentId === incident._id;

            return (
              <div
                key={scan._id}
                className="bg-white border border-stone-200 rounded-2xl shadow-sm p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                        {scan.inputType}
                      </span>
                      <RiskBadge riskLevel={scan.riskLevel} />
                      {currentStatus ? (
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                            STATUS_BADGE_STYLES[currentStatus] || STATUS_BADGE_STYLES.PENDING
                          }`}
                        >
                          Status: {currentStatus}
                        </span>
                      ) : (
                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200">
                          No Assessment
                        </span>
                      )}
                      {report && (
                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                          Draft Ready
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-stone-500 pt-1">
                      <span className="font-mono" title={scan._id}>
                        ID: ...{scan._id.slice(-8)}
                      </span>{" "}
                      · Submitted {new Date(scan.createdAt).toLocaleString()}
                    </p>
                  </div>

                  {incident && (
                    <div className="flex items-center gap-2 shrink-0">
                      <label
                        htmlFor={`status-${incident._id}`}
                        className="text-xs font-medium text-stone-600"
                      >
                        Update status:
                      </label>
                      <select
                        id={`status-${incident._id}`}
                        value={currentStatus}
                        disabled={isUpdating}
                        onChange={(e) => handleStatusChange(incident._id, e.target.value)}
                        className="rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-800 focus:border-purple-600 focus:bg-white focus:outline-none disabled:opacity-60"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="REPORTED">REPORTED</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-stone-200 bg-[#faf7f2] p-3.5 text-sm text-stone-800">
                  {scan.inputSubject && (
                    <p className="font-semibold text-stone-900 mb-1">
                      {scan.inputSubject}
                    </p>
                  )}
                  <p className="line-clamp-2 break-words">{scan.submittedContent}</p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Link
                    to={`/scans/${scan._id}`}
                    className="rounded-xl bg-purple-700 hover:bg-purple-800 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white transition-colors"
                  >
                    View Analysis
                  </Link>
                  <Link
                    to={`/scans/${scan._id}#guidance`}
                    className="rounded-xl border border-stone-300 bg-stone-50 hover:bg-stone-100 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-stone-700 transition-colors"
                  >
                    View Guidance
                  </Link>
                  {report && (
                    <Link
                      to={`/scans/${scan._id}/report`}
                      className="rounded-xl bg-amber-700 hover:bg-amber-800 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white transition-colors"
                    >
                      View Complaint Draft
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};

export default ScanHistoryPage;
