import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import api from "../services/api.js";
import RiskBadge from "../components/RiskBadge.jsx";
import SituationForm from "../components/SituationForm.jsx";

const SEVERITY_STYLES = {
  high: "bg-red-50 text-red-800 border-red-200",
  medium: "bg-amber-50 text-amber-900 border-amber-200",
  low: "bg-stone-100 text-stone-700 border-stone-200",
};

const URGENCY_STYLES = {
  IMMEDIATE: "bg-red-50 text-red-900 border-red-300",
  HIGH: "bg-amber-50 text-amber-900 border-amber-300",
  NORMAL: "bg-emerald-50 text-emerald-900 border-emerald-200",
};

// Module 2 & 3 – Display scan analysis and situation-based emergency guidance
const ScanDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [scan, setScan] = useState(null);
  const [incident, setIncident] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSavingIncident, setIsSavingIncident] = useState(false);
  const [incidentError, setIncidentError] = useState("");

  useEffect(() => {
    // Load both the scan details and any existing incident assessment for this scan
    Promise.all([api.get(`/scans/${id}`), api.get("/incidents")])
      .then(([scanRes, incidentsRes]) => {
        setScan(scanRes.data?.scan || null);

        const allIncidents = incidentsRes.data?.incidents || [];
        const matched = allIncidents.find((inc) => {
          // scanId may be populated as an object or returned as a raw ID string
          const incScanId =
            typeof inc.scanId === "object" ? inc.scanId?._id : inc.scanId;
          return incScanId === id;
        });
        setIncident(matched || null);
      })
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
          return;
        }

        setErrorMessage(
          error.response?.data?.message || "Unable to load scan details."
        );
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [id, navigate]);

  // Send only scanId and actionsTaken; backend computes and saves the guidance
  const handleSaveSituation = (actionsTaken) => {
    setIncidentError("");
    setIsSavingIncident(true);

    api
      .post("/incidents", {
        scanId: id,
        actionsTaken,
      })
      .then((response) => {
        setIncident(response.data?.incident || null);
      })
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
          return;
        }

        setIncidentError(
          error.response?.data?.message ||
            "Unable to save your assessment. Please try again."
        );
      })
      .finally(() => {
        setIsSavingIncident(false);
      });
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-600">
        Loading scan analysis...
      </div>
    );
  }

  if (errorMessage || !scan) {
    return (
      <div className="bg-white border border-red-200 rounded-2xl p-8 space-y-4">
        <h1 className="text-xl font-bold text-stone-900">Scan Unavailable</h1>
        <p className="text-sm text-red-700">
          {errorMessage || "The requested scan could not be found."}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/submit"
            className="rounded-xl bg-purple-700 hover:bg-purple-800 px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            Back to Evidence Intake
          </Link>
          <Link
            to="/dashboard"
            className="rounded-xl border border-stone-300 bg-stone-50 hover:bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-700 transition-colors"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isAnalysed = Boolean(scan.riskLevel);
  const indicators = scan.detectedIndicators || [];
  const guidance = incident?.guidance || null;
  const showFinancialHelpline = Boolean(
    incident?.actionsTaken?.includes("transferred_money") ||
      guidance?.guidanceItems?.some((item) => item.description?.includes("1930"))
  );

  return (
    <div className="space-y-6">
      {/* Module 2: Header & Risk Summary Card */}
      <section className="bg-white border border-stone-200 rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-stone-200 pb-6 mb-6">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-purple-100 text-purple-800 text-xs font-semibold uppercase tracking-wide mb-2">
              Module 2 · Scam Detection Result
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">
              Scan Analysis Report
            </h1>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs sm:text-sm text-stone-600">
              <span>
                <strong className="text-stone-800">Scan ID:</strong>{" "}
                <span className="font-mono">{scan._id}</span>
              </span>
              <span>
                <strong className="text-stone-800">Type:</strong>{" "}
                <span className="uppercase">{scan.inputType}</span>
              </span>
              <span>
                <strong className="text-stone-800">Submitted:</strong>{" "}
                {new Date(scan.createdAt).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="shrink-0">
            <RiskBadge riskLevel={scan.riskLevel} />
          </div>
        </div>

        {isAnalysed ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-stone-200 bg-[#faf7f2] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  Rule-Based Heuristic Score
                </p>
                <p className="text-3xl font-bold text-stone-900 mt-1">
                  {scan.riskScore ?? 0}
                  <span className="text-base font-medium text-stone-500"> / 100</span>
                </p>
                <p className="text-xs text-stone-500 mt-1">
                  Heuristic score from matched rules, not a probability.
                </p>
              </div>

              <div className="md:col-span-2 rounded-xl border border-stone-200 bg-[#faf7f2] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  Assessment Summary
                </p>
                <p className="text-sm text-stone-800 mt-1.5 leading-relaxed">
                  {scan.summary}
                </p>
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold text-stone-900 mb-3">
                Detected Warning Signs ({indicators.length})
              </h2>

              {indicators.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  No suspicious indicators were detected by the current rules.
                </div>
              ) : (
                <div className="space-y-3">
                  {indicators.map((indicator, index) => (
                    <div
                      key={`${indicator.title}-${index}`}
                      className="rounded-xl border border-stone-200 bg-white p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <h3 className="text-sm font-semibold text-stone-900">
                          {indicator.title}
                        </h3>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                            {indicator.layer}
                          </span>
                          <span
                            className={`text-xs font-medium capitalize px-2.5 py-0.5 rounded-full border ${
                              SEVERITY_STYLES[indicator.severity] || SEVERITY_STYLES.low
                            }`}
                          >
                            Indicator severity: {indicator.severity}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-stone-600 leading-relaxed">
                        {indicator.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-700">
            <p className="font-semibold text-stone-900 mb-1">Not Analysed</p>
            <p>
              This scan was saved before automated rule-based detection was enabled, so no risk score or warning signs are recorded for it.
            </p>
          </div>
        )}

        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs sm:text-sm text-amber-950">
          The risk assessment is based on ScamShield&apos;s current rule-based detection patterns. It is an indicator, not proof that a message, sender, or website is fraudulent or safe.
        </div>
      </section>

      {/* Module 3: Situation Assessment & Personalized Guidance */}
      <section
        id="guidance"
        className="bg-white border border-stone-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6"
      >
        <div className="border-b border-stone-200 pb-4">
          <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold uppercase tracking-wide mb-2">
            Module 3 · Risk Intelligence &amp; Emergency Guidance
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-stone-900">
            What happened after you received this message?
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Tell us what actions you took so we can give you relevant safety steps right away.
          </p>
        </div>

        {incidentError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {incidentError}
          </div>
        )}

        {guidance && (
          <div className="space-y-4">
            <div
              className={`rounded-2xl border p-5 ${
                URGENCY_STYLES[guidance.urgency] || URGENCY_STYLES.NORMAL
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-wide">
                  Guidance Urgency: {guidance.urgency}
                </span>
                <span className="text-xs opacity-80">
                  Saved to your incident record
                </span>
              </div>
              <h3 className="text-lg font-bold">{guidance.headline}</h3>
              <p className="text-sm mt-1 leading-relaxed">{guidance.summary}</p>
            </div>

            {showFinancialHelpline && (
              <div className="rounded-2xl border-2 border-red-300 bg-red-50 p-5 space-y-2">
                <p className="text-sm font-bold text-red-900 uppercase tracking-wide">
                  Emergency Financial Fraud Channels (India)
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <a
                    href="tel:1930"
                    className="inline-flex items-center rounded-xl bg-red-700 hover:bg-red-800 px-4 py-2 text-sm font-bold text-white transition-colors"
                  >
                    1930 – National Cyber Crime Helpline
                  </a>
                  <a
                    href="https://cybercrime.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded-xl border border-red-300 bg-white hover:bg-red-100/60 px-4 py-2 text-sm font-semibold text-red-900 transition-colors"
                  >
                    Report at cybercrime.gov.in &rarr;
                  </a>
                </div>
                <p className="text-xs text-red-800 pt-1">
                  ScamShield does not file complaints automatically and cannot guarantee recovery of transferred money.
                </p>
              </div>
            )}

            <div className="space-y-3">
              {guidance.guidanceItems?.map((item, index) => (
                <div
                  key={`${item.title}-${index}`}
                  className="rounded-xl border border-stone-200 bg-[#faf7f2] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <h4 className="text-sm font-bold text-stone-900">
                      {item.title}
                    </h4>
                    <span
                      className={`text-xs font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                        URGENCY_STYLES[item.priority] || URGENCY_STYLES.NORMAL
                      }`}
                    >
                      {item.priority}
                    </span>
                  </div>
                  <p className="text-sm text-stone-700 leading-relaxed">
                    {item.description}
                  </p>
                  <p className="text-xs text-stone-500 mt-2">
                    <span className="font-semibold">Why shown:</span> {item.reason}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-stone-200">
          <SituationForm
            key={incident?._id || "new"}
            initialActions={incident?.actionsTaken || []}
            isSubmitting={isSavingIncident}
            hasExistingIncident={Boolean(incident)}
            onSubmitActions={handleSaveSituation}
          />
        </div>
      </section>

      {/* Submitted Evidence Preview */}
      <section className="bg-white border border-stone-200 rounded-2xl p-6">
        <h2 className="text-base font-bold text-stone-900 mb-3">
          Submitted Evidence Details
        </h2>
        <div className="space-y-2.5 text-sm text-stone-700">
          {scan.inputSubject && (
            <p>
              <span className="font-semibold text-stone-900">Subject:</span>{" "}
              {scan.inputSubject}
            </p>
          )}
          {scan.senderInfo && (
            <p>
              <span className="font-semibold text-stone-900">Sender:</span>{" "}
              {scan.senderInfo}
            </p>
          )}
          <div>
            <p className="font-semibold text-stone-900 mb-1">Content:</p>
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-sm text-stone-800 whitespace-pre-wrap break-words">
              {scan.submittedContent}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to={`/scans/${id}/report`}
            className="rounded-xl bg-amber-700 hover:bg-amber-800 px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            Prepare Complaint Draft
          </Link>
          <Link
            to="/submit"
            className="rounded-xl bg-purple-700 hover:bg-purple-800 px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            Submit Another Item
          </Link>
          <Link
            to="/dashboard"
            className="rounded-xl border border-stone-300 bg-stone-50 hover:bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-700 transition-colors"
          >
            Back to Dashboard
          </Link>
        </div>
      </section>
    </div>
  );
};

export default ScanDetailPage;
