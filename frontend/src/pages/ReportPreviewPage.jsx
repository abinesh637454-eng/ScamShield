import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import api from "../services/api.js";

// Helper to highlight backend missing-info placeholders like "[Please provide ...]"
const DraftValue = ({ value }) => {
  const text = value || "";
  const isPlaceholder = text.startsWith("[") && text.endsWith("]");

  if (isPlaceholder) {
    return (
      <span className="inline-block rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-medium text-amber-900 print:border-stone-400 print:bg-white print:text-black">
        {text}
      </span>
    );
  }

  return <span>{text}</span>;
};

// Module 4 – Digital Evidence & Complaint Builder + Printable Report Preview
const ReportPreviewPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [scan, setScan] = useState(null);
  const [incident, setIncident] = useState(null);
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // Optional extraDetails form fields supported by reportBuilder.js
  const [incidentDate, setIncidentDate] = useState("");
  const [incidentDescription, setIncidentDescription] = useState("");
  const [amountLost, setAmountLost] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [bankOrPlatform, setBankOrPlatform] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [formError, setFormError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    // Load scan, optional incident, and any existing report for this scan
    Promise.all([api.get(`/scans/${id}`), api.get("/incidents"), api.get("/reports")])
      .then(([scanRes, incidentsRes, reportsRes]) => {
        setScan(scanRes.data?.scan || null);

        const allIncidents = incidentsRes.data?.incidents || [];
        const matchedIncident = allIncidents.find((inc) => {
          const incScanId =
            typeof inc.scanId === "object" ? inc.scanId?._id : inc.scanId;
          return incScanId === id;
        });
        setIncident(matchedIncident || null);

        const allReports = reportsRes.data?.reports || [];
        const matchedReport = allReports.find((rep) => {
          const repScanId =
            typeof rep.scanId === "object" ? rep.scanId?._id : rep.scanId;
          return repScanId === id;
        });
        setReport(matchedReport || null);
      })
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
          return;
        }

        setErrorMessage(
          error.response?.data?.message || "Unable to load report builder data."
        );
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [id, navigate]);

  const showFinancialFields = Boolean(
    incident?.actionsTaken?.includes("transferred_money") ||
      amountLost.trim() ||
      transactionRef.trim() ||
      bankOrPlatform.trim()
  );

  // Send only scanId and supported optional extraDetails to POST /api/reports
  const handleGenerateReport = (event) => {
    event.preventDefault();
    setFormError("");
    setStatusMessage("");

    if (incidentDescription.trim().length > 2000) {
      setFormError("Incident description must be 2000 characters or fewer.");
      return;
    }

    const extraDetails = {};
    if (incidentDate.trim()) {
      extraDetails.incidentDate = incidentDate.trim();
    }
    if (incidentDescription.trim()) {
      extraDetails.incidentDescription = incidentDescription.trim();
    }
    if (showFinancialFields) {
      if (amountLost.trim()) extraDetails.amountLost = amountLost.trim();
      if (transactionRef.trim()) extraDetails.transactionRef = transactionRef.trim();
      if (bankOrPlatform.trim()) extraDetails.bankOrPlatform = bankOrPlatform.trim();
    }

    setIsGenerating(true);

    api
      .post("/reports", {
        scanId: id,
        extraDetails,
      })
      .then((response) => {
        setReport(response.data?.report || null);
        setStatusMessage(
          response.status === 200
            ? "Complaint draft updated using the currently supplied details."
            : "Complaint draft generated and saved to your account."
        );
      })
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
          return;
        }

        setFormError(
          error.response?.data?.message ||
            "Unable to generate report draft. Please try again."
        );
      })
      .finally(() => {
        setIsGenerating(false);
      });
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-600">
        Loading complaint builder...
      </div>
    );
  }

  if (errorMessage || !scan) {
    return (
      <div className="bg-white border border-red-200 rounded-2xl p-8 space-y-4">
        <h1 className="text-xl font-bold text-stone-900">Report Builder Unavailable</h1>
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

  const completeness = report?.completeness || null;
  const timeline = report?.timeline || [];
  const draft = report?.complaintDraft || null;
  const sections = draft?.sections || null;

  return (
    <div className="space-y-6">
      {/* Top action bar (hidden when printing) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-purple-100 text-purple-800 text-xs font-semibold uppercase tracking-wide mb-2">
            Module 4 · Digital Evidence &amp; Complaint Builder
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">
            Complaint Draft &amp; Report Preview
          </h1>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to={`/scans/${id}`}
            className="rounded-xl border border-stone-300 bg-white hover:bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-700 transition-colors"
          >
            &larr; Back to Scan Details
          </Link>
          {draft && (
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl bg-amber-700 hover:bg-amber-800 px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Print / Save as PDF
            </button>
          )}
        </div>
      </div>

      {/* Optional Incident Details Form (hidden when printing) */}
      <section className="no-print bg-white border border-stone-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-stone-900">
            {report ? "Update Optional Incident Details" : "Add Optional Incident Details"}
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            {report
              ? "Regenerating rebuilds the draft using the details currently entered below (previous optional inputs are not auto-filled). Never enter passwords, OTPs, PINs, or CVVs."
              : "Provide any helpful factual details before generating your draft. All fields below are optional—never enter passwords, OTPs, PINs, CVVs, or full card numbers."}
          </p>
        </div>

        {!incident && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
            No post-incident situation assessment is saved for this scan yet. You can still generate a draft now (actions taken will show a placeholder) or{" "}
            <Link to={`/scans/${id}`} className="font-semibold underline">
              complete the situation assessment first
            </Link>
            .
          </div>
        )}

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {formError}
          </div>
        )}

        {statusMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {statusMessage}
          </div>
        )}

        <form onSubmit={handleGenerateReport} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="incidentDate"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                Approximate Incident Date &amp; Time{" "}
                <span className="text-stone-400 font-normal">(optional)</span>
              </label>
              <input
                id="incidentDate"
                type="datetime-local"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
              />
            </div>

            {showFinancialFields && (
              <div>
                <label
                  htmlFor="amountLost"
                  className="block text-sm font-medium text-stone-700 mb-1"
                >
                  Approximate Amount Transferred (INR){" "}
                  <span className="text-stone-400 font-normal">(optional)</span>
                </label>
                <input
                  id="amountLost"
                  type="text"
                  placeholder="e.g., 5000"
                  value={amountLost}
                  onChange={(e) => setAmountLost(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
                />
              </div>
            )}
          </div>

          {showFinancialFields && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="transactionRef"
                  className="block text-sm font-medium text-stone-700 mb-1"
                >
                  UTR / Transaction Reference{" "}
                  <span className="text-stone-400 font-normal">(optional)</span>
                </label>
                <input
                  id="transactionRef"
                  type="text"
                  placeholder="e.g., UTR123456789"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="bankOrPlatform"
                  className="block text-sm font-medium text-stone-700 mb-1"
                >
                  Bank or Payment App Name{" "}
                  <span className="text-stone-400 font-normal">(optional)</span>
                </label>
                <input
                  id="bankOrPlatform"
                  type="text"
                  placeholder="e.g., SBI / UPI app"
                  value={bankOrPlatform}
                  onChange={(e) => setBankOrPlatform(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="incidentDescription"
              className="block text-sm font-medium text-stone-700 mb-1"
            >
              Brief Incident Description{" "}
              <span className="text-stone-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="incidentDescription"
              rows={3}
              placeholder="Briefly describe how the message arrived and what happened (do not include passwords, OTPs, or PINs)..."
              value={incidentDescription}
              onChange={(e) => setIncidentDescription(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isGenerating}
            className="rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            {isGenerating
              ? "Generating Draft..."
              : report
              ? "Regenerate Complaint Draft"
              : "Generate Complaint Draft"}
          </button>
        </form>
      </section>

      {/* Evidence Completeness & Incident Timeline (hidden when printing since draft includes them) */}
      {completeness && (
        <section className="no-print bg-white border border-stone-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-stone-900">
                Evidence Information Completeness
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Measures how many helpful reporting details are available (not a scam probability).
              </p>
            </div>
            <div className="text-2xl font-bold text-purple-800">
              {completeness.completenessScore}%
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
              <h3 className="text-sm font-semibold text-emerald-900 mb-2">
                Available Information ({completeness.availableItems?.length || 0})
              </h3>
              <ul className="space-y-1.5 text-sm text-emerald-900 list-disc list-inside">
                {(completeness.availableItems || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <h3 className="text-sm font-semibold text-amber-900 mb-2">
                Missing or Optional Information ({completeness.missingItems?.length || 0})
              </h3>
              {completeness.missingItems?.length === 0 ? (
                <p className="text-sm text-stone-700">
                  All checked reporting details are currently available.
                </p>
              ) : (
                <ul className="space-y-2 text-sm text-stone-800">
                  {completeness.missingItems.map((m, idx) => (
                    <li key={idx}>
                      <span className="font-medium">{m.item}</span>{" "}
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-amber-200 text-amber-900">
                        {m.optional ? "Optional" : "Recommended"}
                      </span>
                      <p className="text-xs text-stone-600 mt-0.5">{m.reason}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {completeness.recommendations?.length > 0 && (
            <div className="rounded-xl border border-stone-200 bg-[#faf7f2] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-600 mb-1.5">
                Recommendations
              </h3>
              <ul className="space-y-1 text-sm text-stone-700 list-disc list-inside">
                {completeness.recommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {timeline.length > 0 && (
        <section className="no-print bg-white border border-stone-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-bold text-stone-900">
            Chronological Incident Timeline
          </h2>
          <ol className="space-y-3 border-l-2 border-purple-200 pl-4">
            {timeline.map((ev, idx) => (
              <li key={idx} className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-stone-900">
                    {ev.event}
                  </span>
                  <span className="text-xs uppercase px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200">
                    {ev.source}
                  </span>
                </div>
                <p className="text-xs text-stone-500">
                  {new Date(ev.timestamp).toLocaleString()}
                </p>
                <p className="text-sm text-stone-700">{ev.description}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Printable Document-Style Complaint Draft Preview */}
      {sections && (
        <article className="print-document bg-white border border-stone-300 rounded-2xl shadow-sm p-6 sm:p-10 space-y-6 text-stone-900">
          <header className="border-b-2 border-stone-800 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-800 print:text-black">
                {draft.statusLabel || "COMPLAINT DRAFT – NOT YET SUBMITTED"}
              </p>
              <h2 className="text-2xl font-bold mt-1">
                Cybercrime Incident Complaint Draft
              </h2>
            </div>
            <div className="text-xs text-stone-600 print:text-black">
              <p>Generated: {new Date(report.generatedAt).toLocaleString()}</p>
              <p className="font-mono">Report ID: {report._id}</p>
            </div>
          </header>

          <section className="print-avoid-break space-y-1.5 text-sm">
            <h3 className="text-base font-bold border-b border-stone-200 pb-1">
              1. Complainant Information
            </h3>
            <p>
              <strong>Name:</strong>{" "}
              <DraftValue value={sections.complainantInfo?.name} />
            </p>
            <p>
              <strong>Email:</strong>{" "}
              <DraftValue value={sections.complainantInfo?.email} />
            </p>
          </section>

          <section className="print-avoid-break space-y-1.5 text-sm">
            <h3 className="text-base font-bold border-b border-stone-200 pb-1">
              2. Incident Overview
            </h3>
            <p>
              <strong>Incident Date:</strong>{" "}
              <DraftValue
                value={
                  sections.incidentOverview?.incidentDate?.startsWith("[")
                    ? sections.incidentOverview.incidentDate
                    : new Date(sections.incidentOverview?.incidentDate).toLocaleString()
                }
              />
            </p>
            <p>
              <strong>Channel:</strong>{" "}
              <DraftValue value={sections.incidentOverview?.channel} />
            </p>
            <p>
              <strong>Description:</strong>{" "}
              <DraftValue value={sections.incidentOverview?.description} />
            </p>
          </section>

          <section className="print-avoid-break space-y-1.5 text-sm">
            <h3 className="text-base font-bold border-b border-stone-200 pb-1">
              3. Communication Details
            </h3>
            <p>
              <strong>Type:</strong>{" "}
              <DraftValue value={sections.communicationDetails?.inputType} />
            </p>
            <p>
              <strong>Subject:</strong>{" "}
              <DraftValue value={sections.communicationDetails?.subject} />
            </p>
            <p>
              <strong>Sender Details:</strong>{" "}
              <DraftValue value={sections.communicationDetails?.senderInfo} />
            </p>
          </section>

          <section className="print-avoid-break space-y-2 text-sm">
            <h3 className="text-base font-bold border-b border-stone-200 pb-1">
              4. Suspicious Communication Content
            </h3>
            <div className="rounded-lg border border-stone-300 bg-stone-50 p-3.5 whitespace-pre-wrap break-words print:bg-white">
              <DraftValue value={sections.suspiciousCommunication?.content} />
            </div>
            <p className="text-xs text-stone-600 print:text-black">
              {sections.suspiciousCommunication?.privacyReviewNote}
            </p>
          </section>

          <section className="print-avoid-break space-y-1.5 text-sm">
            <h3 className="text-base font-bold border-b border-stone-200 pb-1">
              5. Actions Taken by Affected Person
            </h3>
            <ul className="list-disc list-inside space-y-1">
              {(sections.actionsTaken || []).map((action, idx) => (
                <li key={idx}>
                  <DraftValue value={action} />
                </li>
              ))}
            </ul>
          </section>

          <section className="print-avoid-break space-y-1.5 text-sm">
            <h3 className="text-base font-bold border-b border-stone-200 pb-1">
              6. Financial Loss Details
            </h3>
            {sections.financialLossDetails?.reported ? (
              <>
                <p>
                  <strong>Approximate Amount:</strong>{" "}
                  <DraftValue value={sections.financialLossDetails.amountLost} />
                </p>
                <p>
                  <strong>Transaction / UTR Reference:</strong>{" "}
                  <DraftValue
                    value={sections.financialLossDetails.transactionReference}
                  />
                </p>
                <p>
                  <strong>Bank or Payment Platform:</strong>{" "}
                  <DraftValue value={sections.financialLossDetails.bankOrPlatform} />
                </p>
              </>
            ) : (
              <p>{sections.financialLossDetails?.note}</p>
            )}
          </section>

          <section className="print-avoid-break space-y-1.5 text-sm">
            <h3 className="text-base font-bold border-b border-stone-200 pb-1">
              7. Evidence Available &amp; Automated Check Note
            </h3>
            <p>
              <strong>Evidence Completeness:</strong>{" "}
              {sections.evidenceAvailable?.completenessScore ?? 0}%
            </p>
            <p>{sections.evidenceAvailable?.automatedAnalysisNote}</p>
          </section>

          <section className="print-avoid-break space-y-1.5 text-sm">
            <h3 className="text-base font-bold border-b border-stone-200 pb-1">
              8. Incident Timeline
            </h3>
            {sections.incidentTimeline?.length > 0 ? (
              <ul className="space-y-1">
                {sections.incidentTimeline.map((item, idx) => (
                  <li key={idx}>
                    <strong>{new Date(item.timestamp).toLocaleString()}:</strong>{" "}
                    {item.event} — {item.description}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No timestamped events recorded.</p>
            )}
          </section>

          <section className="print-avoid-break space-y-1.5 text-sm">
            <h3 className="text-base font-bold border-b border-stone-200 pb-1">
              9. Requested Assistance
            </h3>
            <p>{sections.requestedAssistance}</p>
          </section>

          <section className="print-avoid-break rounded-lg border border-stone-300 bg-stone-50 p-4 text-xs text-stone-700 print:bg-white print:text-black">
            <h3 className="font-bold uppercase tracking-wide mb-1">
              10. Disclaimer &amp; Review Instructions
            </h3>
            <p>{sections.disclaimer}</p>
          </section>
        </article>
      )}
    </div>
  );
};

export default ReportPreviewPage;
