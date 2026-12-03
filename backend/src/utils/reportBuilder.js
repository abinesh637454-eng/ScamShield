// Digital Evidence & Complaint Builder engine for ScamShield (Module 4).
// Organizes existing Scan, Incident, and User data into a completeness check,
// chronological timeline, and complaint-ready draft without inventing missing facts.

const ACTION_LABELS = {
  received_only: "Received the message but did nothing",
  replied: "Replied to the sender",
  clicked_link: "Clicked a suspicious link",
  downloaded_file: "Downloaded a suspicious file",
  installed_app: "Installed an unknown application",
  entered_personal_info: "Entered personal information",
  entered_banking_info: "Entered bank, card, or UPI-related information",
  shared_otp_or_password: "Shared an OTP, PIN, or password",
  transferred_money: "Transferred money or made a payment",
  granted_remote_access: "Granted remote access or screen-sharing permission",
};

// Validate a timestamp and return an ISO string, or null if missing/invalid
const toValidIsoTimestamp = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
};

// Best-effort redaction of recognizable credential patterns before placing text in a draft.
// Automated redaction cannot catch every possible secret, so user review is still required.
const redactSensitiveCredentials = (text) => {
  if (!text || typeof text !== "string") {
    return { redactedText: "", wasRedacted: false };
  }

  let result = text;
  let wasRedacted = false;

  const patterns = [
    {
      regex: /\b(otp|one[-\s]?time\s+password)\s*(?:is|:|=|-)?\s*\d{4,8}\b/gi,
      replacement: "$1: [REDACTED OTP]",
    },
    {
      regex: /\b(m?pin|atm\s*pin)\s*(?:is|:|=|-)?\s*\d{4,6}\b/gi,
      replacement: "$1: [REDACTED PIN]",
    },
    {
      regex: /\b(password|passcode|pwd)\s*(?:is|:|=|-)?\s*[^\s,;]{3,}/gi,
      replacement: "$1: [REDACTED PASSWORD]",
    },
    {
      regex: /\b(cvv|cvc)\s*(?:is|:|=|-)?\s*\d{3,4}\b/gi,
      replacement: "$1: [REDACTED CVV]",
    },
    {
      regex: /\b(account\s*(?:no|number|#)?|a\/c)\s*(?:is|:|=|-)?\s*\d{9,18}\b/gi,
      replacement: "$1: [REDACTED ACCOUNT NUMBER]",
    },
    {
      regex: /\b(?:\d[ -]*?){13,19}\b/g,
      replacement: "[REDACTED CARD NUMBER]",
    },
  ];

  for (const { regex, replacement } of patterns) {
    if (regex.test(result)) {
      wasRedacted = true;
      result = result.replace(regex, replacement);
    }
  }

  return { redactedText: result, wasRedacted };
};

// 1. Evidence Completeness Checker
export const checkEvidenceCompleteness = ({
  scan = null,
  incident = null,
  extraDetails = {},
} = {}) => {
  const availableItems = [];
  const missingItems = [];
  const recommendations = [];

  const details = extraDetails && typeof extraDetails === "object" ? extraDetails : {};
  const actions = Array.isArray(incident?.actionsTaken) ? incident.actionsTaken : [];
  const hasFinancialTransfer =
    actions.includes("transferred_money") || Boolean(details.amountLost?.toString().trim());

  // Helper to record each relevant check cleanly
  const recordCheck = ({ isPresent, label, missingReason, optional = false }) => {
    if (isPresent) {
      availableItems.push(label);
    } else {
      missingItems.push({
        item: label,
        optional,
        reason: missingReason,
      });
    }
  };

  recordCheck({
    isPresent: Boolean(scan?.inputType),
    label: "Evidence type (email, text, or URL)",
    missingReason: "Helps classify how the suspicious communication arrived.",
  });

  recordCheck({
    isPresent: Boolean(toValidIsoTimestamp(scan?.createdAt)),
    label: "Evidence submission date and time",
    missingReason: "Establishes when the evidence was recorded in ScamShield.",
  });

  recordCheck({
    isPresent: Boolean(scan?.submittedContent?.trim()),
    label: "Submitted message, email, or URL",
    missingReason: "The original suspicious content is needed for review.",
  });

  if (scan?.inputType === "email") {
    recordCheck({
      isPresent: Boolean(scan?.inputSubject?.trim()),
      label: "Email subject line",
      optional: true,
      missingReason: "Optional, but helps identify the suspicious email quickly.",
    });
  }

  recordCheck({
    isPresent: Boolean(scan?.senderInfo?.trim()),
    label: "Sender details (email, phone number, or handle)",
    optional: true,
    missingReason:
      "Optional if unknown, though sender details help investigators trace the source.",
  });

  recordCheck({
    isPresent: Boolean(scan?.riskLevel),
    label: "Automated scan analysis",
    optional: true,
    missingReason: "Automated rule-based analysis has not been run for this scan.",
  });

  recordCheck({
    isPresent: actions.length > 0,
    label: "Actions taken after receiving the message",
    missingReason: "Clarifies whether any links, apps, credentials, or money were involved.",
  });

  recordCheck({
    isPresent: Boolean(toValidIsoTimestamp(incident?.createdAt)),
    label: "Situation assessment timestamp",
    optional: true,
    missingReason: "Records when you documented what happened.",
  });

  recordCheck({
    isPresent: Boolean(details.incidentDescription?.trim()),
    label: "Additional incident description",
    optional: true,
    missingReason: "Optional context in your own words helps explain how the contact occurred.",
  });

  if (hasFinancialTransfer) {
    recordCheck({
      isPresent: Boolean(details.transactionRef?.trim()),
      label: "Transaction / UTR reference number",
      missingReason:
        "Important for banks and cybercrime helpline 1930 to trace a financial transfer.",
    });

    recordCheck({
      isPresent: Boolean(details.amountLost?.toString().trim()),
      label: "Approximate amount transferred",
      missingReason: "Helps document the financial impact in a complaint.",
    });
  }

  const totalChecks = availableItems.length + missingItems.length;
  const completenessScore =
    totalChecks === 0 ? 0 : Math.round((availableItems.length / totalChecks) * 100);

  for (const missing of missingItems) {
    if (!missing.optional) {
      recommendations.push(`Add ${missing.item.toLowerCase()}: ${missing.reason}`);
    }
  }

  if (recommendations.length === 0 && missingItems.length > 0) {
    recommendations.push(
      "Core details are present. You may add the optional details above if available."
    );
  }

  return {
    completenessScore,
    availableItems,
    missingItems,
    recommendations,
  };
};

// 2. Chronological Incident Timeline Builder
export const buildIncidentTimeline = ({
  scan = null,
  incident = null,
  extraDetails = {},
  reportGeneratedAt = null,
} = {}) => {
  const events = [];
  const details = extraDetails && typeof extraDetails === "object" ? extraDetails : {};

  const incidentDateIso = toValidIsoTimestamp(details.incidentDate);
  if (incidentDateIso) {
    events.push({
      event: "Suspicious communication received",
      description: "Date/time reported by the user for when the communication occurred.",
      timestamp: incidentDateIso,
      source: "user",
    });
  }

  const scanCreatedIso = toValidIsoTimestamp(scan?.createdAt);
  if (scanCreatedIso) {
    events.push({
      event: "Evidence submitted",
      description: `Suspicious ${scan.inputType || "communication"} saved in ScamShield.`,
      timestamp: scanCreatedIso,
      source: "scan",
    });
  }

  // Only emit analysis event when a genuine dedicated analysis timestamp is provided
  const analysisIso = toValidIsoTimestamp(scan?.analyzedAt || scan?.analysisCompletedAt);
  if (scan?.riskLevel && analysisIso) {
    events.push({
      event: "Rule-based scam analysis completed",
      description: `Automated heuristic check assigned ${scan.riskLevel} risk (${scan.riskScore ?? 0}/100).`,
      timestamp: analysisIso,
      source: "detection",
    });
  }

  const incidentCreatedIso = toValidIsoTimestamp(incident?.createdAt);
  if (incidentCreatedIso) {
    events.push({
      event: "Situation assessment submitted",
      description: "User recorded actions taken and received personalized safety steps.",
      timestamp: incidentCreatedIso,
      source: "incident",
    });
  }

  const reportIso = toValidIsoTimestamp(reportGeneratedAt);
  if (reportIso) {
    events.push({
      event: "Complaint draft generated",
      description: "Structured complaint-ready draft prepared for user review.",
      timestamp: reportIso,
      source: "report",
    });
  }

  // Sort chronologically (oldest first)
  events.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  return events;
};

// 3. Structured Complaint Draft Generator
export const generateComplaintDraft = ({
  user = null,
  scan = null,
  incident = null,
  extraDetails = {},
  reportGeneratedAt = null,
} = {}) => {
  const details = extraDetails && typeof extraDetails === "object" ? extraDetails : {};
  const completeness = checkEvidenceCompleteness({ scan, incident, extraDetails: details });
  const timeline = buildIncidentTimeline({
    scan,
    incident,
    extraDetails: details,
    reportGeneratedAt,
  });

  const actions = Array.isArray(incident?.actionsTaken) ? incident.actionsTaken : [];
  const readableActions = actions.map((code) => ACTION_LABELS[code] || code);

  const incidentDateIso = toValidIsoTimestamp(details.incidentDate);
  const hasFinancialTransfer =
    actions.includes("transferred_money") ||
    Boolean(details.amountLost?.toString().trim()) ||
    Boolean(details.transactionRef?.trim());

  const financialLossDetails = hasFinancialTransfer
    ? {
        reported: true,
        amountLost: details.amountLost?.toString().trim() || "[Please provide approximate amount]",
        transactionReference:
          details.transactionRef?.trim() || "[Please provide UTR / Transaction Reference]",
        bankOrPlatform:
          details.bankOrPlatform?.trim() || "[Please provide bank or payment app name]",
      }
    : {
        reported: false,
        note: "No financial transfer was reported.",
      };

  const rawContent = scan?.submittedContent?.trim() || "";
  const rawDescription = details.incidentDescription?.trim() || "";
  const rawSubject = scan?.inputSubject?.trim() || "";
  const rawSender = scan?.senderInfo?.trim() || "";

  const contentRedaction = redactSensitiveCredentials(rawContent);
  const descriptionRedaction = redactSensitiveCredentials(rawDescription);
  const subjectRedaction = redactSensitiveCredentials(rawSubject);
  const senderRedaction = redactSensitiveCredentials(rawSender);

  const anyRedacted =
    contentRedaction.wasRedacted ||
    descriptionRedaction.wasRedacted ||
    subjectRedaction.wasRedacted ||
    senderRedaction.wasRedacted;

  const privacyReviewNote = anyRedacted
    ? "Identifiable sensitive credential patterns were automatically redacted in this draft. Automated redaction cannot catch every possible secret, so please review and redact any remaining private details before sharing."
    : "Before sharing this draft, verify that any accidentally pasted passwords, OTPs, PINs, CVVs, or full card numbers are redacted.";

  const analysisNote = scan?.riskLevel
    ? `Rule-based indicator: ${scan.riskLevel} (${scan.riskScore ?? 0}/100). This automated check is an indicator only, not proof of fraud.`
    : "Automated scan analysis was not performed for this record.";

  return {
    statusLabel: "Complaint Draft – Not Yet Submitted",
    sections: {
      complainantInfo: {
        name: user?.name?.trim() || "[Please provide your full name]",
        email: user?.email?.trim() || "[Please provide your email address]",
      },
      incidentOverview: {
        incidentDate: incidentDateIso || "[Please provide incident date]",
        channel: scan?.inputType ? scan.inputType.toUpperCase() : "[Please specify channel]",
        description:
          descriptionRedaction.redactedText ||
          "[Please add a brief description of how the incident happened]",
      },
      communicationDetails: {
        inputType: scan?.inputType || "[Unavailable]",
        subject:
          scan?.inputType === "email"
            ? subjectRedaction.redactedText || "[No email subject provided]"
            : "Not applicable",
        senderInfo:
          senderRedaction.redactedText || "[Sender details not provided / Unknown]",
      },
      suspiciousCommunication: {
        content:
          contentRedaction.redactedText || "[No suspicious communication provided]",
        sensitiveDataRedacted: anyRedacted,
        privacyReviewNote,
      },
      actionsTaken:
        readableActions.length > 0
          ? readableActions
          : ["[No post-incident actions recorded]"],
      financialLossDetails,
      evidenceAvailable: {
        completenessScore: completeness.completenessScore,
        availableItems: completeness.availableItems,
        automatedAnalysisNote: analysisNote,
      },
      incidentTimeline: timeline,
      requestedAssistance:
        "I request appropriate review and assistance regarding this suspicious communication and any related activity, and I am preserving the available evidence for verification.",
      disclaimer:
        "Complaint Draft – Not Yet Submitted. This document is a draft prepared from user-provided information. ScamShield does not automatically submit official complaints, cannot guarantee recovery of money, and its rule-based risk assessment is not proof of fraud. Please review and redact any sensitive credentials before submitting to https://cybercrime.gov.in/ or your bank.",
    },
  };
};

// Convenience wrapper returning completeness, timeline, and complaintDraft together
export const buildReportPackage = (params = {}) => {
  const completeness = checkEvidenceCompleteness(params);
  const timeline = buildIncidentTimeline(params);
  const complaintDraft = generateComplaintDraft(params);

  return {
    completeness,
    timeline,
    complaintDraft,
  };
};
