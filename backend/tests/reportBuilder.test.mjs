import test from "node:test";
import assert from "node:assert/strict";
import {
  checkEvidenceCompleteness,
  buildIncidentTimeline,
  generateComplaintDraft,
  buildReportPackage,
} from "../src/utils/reportBuilder.js";

const sampleUser = { name: "Asha Kumar", email: "asha@example.com" };
const sampleEmailScan = {
  inputType: "email",
  inputSubject: "Urgent KYC Update",
  submittedContent: "Your account will be blocked. Click http://bit.ly/demo",
  senderInfo: "sbi-help@gmail.com",
  riskLevel: "HIGH",
  riskScore: 80,
  createdAt: "2026-12-01T10:00:00.000Z",
};
const sampleIncident = {
  actionsTaken: ["clicked_link", "transferred_money"],
  createdAt: "2026-12-01T10:15:00.000Z",
};

test("1. Complete scan and incident with extra details yields high completeness score", () => {
  const result = checkEvidenceCompleteness({
    scan: sampleEmailScan,
    incident: sampleIncident,
    extraDetails: {
      incidentDescription: "Received email and clicked link",
      transactionRef: "UTR123456789",
      amountLost: "5000",
    },
  });
  assert.equal(result.completenessScore, 100);
  assert.equal(result.missingItems.length, 0);
});

test("2. Missing optional information still keeps core items and marks optional properly", () => {
  const result = checkEvidenceCompleteness({
    scan: {
      inputType: "text",
      submittedContent: "Suspicious SMS text",
      riskLevel: "LOW",
      createdAt: "2026-12-01T10:00:00.000Z",
    },
    incident: {
      actionsTaken: ["received_only"],
      createdAt: "2026-12-01T10:05:00.000Z",
    },
  });
  assert.ok(result.completenessScore > 50);
  assert.ok(result.missingItems.every((m) => m.optional === true));
});

test("3. Missing scan analysis is flagged without defaulting to LOW", () => {
  const unanalysedScan = {
    inputType: "text",
    submittedContent: "Old scan without analysis",
    riskLevel: null,
    createdAt: "2026-12-01T10:00:00.000Z",
  };
  const completeness = checkEvidenceCompleteness({ scan: unanalysedScan });
  assert.ok(
    completeness.missingItems.some((m) => m.item === "Automated scan analysis")
  );
  const draft = generateComplaintDraft({ user: sampleUser, scan: unanalysedScan });
  assert.ok(
    draft.sections.evidenceAvailable.automatedAnalysisNote.includes("not performed")
  );
});

test("4. Missing incident assessment records missing actionsTaken", () => {
  const result = checkEvidenceCompleteness({ scan: sampleEmailScan, incident: null });
  assert.ok(
    result.missingItems.some(
      (m) => m.item === "Actions taken after receiving the message" && !m.optional
    )
  );
});

test("5. Timeline omits analysis event when no dedicated analysis timestamp exists", () => {
  const timeline = buildIncidentTimeline({
    scan: sampleEmailScan,
    incident: sampleIncident,
    extraDetails: { incidentDate: "2026-12-01T09:30:00.000Z" },
    reportGeneratedAt: "2026-12-01T10:30:00.000Z",
  });
  assert.equal(timeline.length, 4);
  assert.equal(timeline[0].source, "user");
  assert.equal(timeline[1].source, "scan");
  assert.equal(timeline[2].source, "incident");
  assert.equal(timeline[3].source, "report");
  assert.ok(!timeline.some((e) => e.source === "detection"));
  for (let i = 1; i < timeline.length; i++) {
    assert.ok(
      new Date(timeline[i].timestamp).getTime() >=
        new Date(timeline[i - 1].timestamp).getTime()
    );
  }
});

test("5b. Timeline includes analysis event when a genuine analyzedAt timestamp is provided", () => {
  const timeline = buildIncidentTimeline({
    scan: { ...sampleEmailScan, analyzedAt: "2026-12-01T10:01:00.000Z" },
    incident: sampleIncident,
    extraDetails: { incidentDate: "2026-12-01T09:30:00.000Z" },
    reportGeneratedAt: "2026-12-01T10:30:00.000Z",
  });
  assert.equal(timeline.length, 5);
  assert.equal(timeline[2].source, "detection");
  assert.equal(timeline[2].timestamp, "2026-12-01T10:01:00.000Z");
});

test("6. Missing or invalid timestamps are skipped safely without inventing dates", () => {
  const timeline = buildIncidentTimeline({
    scan: { inputType: "text", submittedContent: "Hi", createdAt: "not-a-date" },
    incident: { actionsTaken: ["received_only"], createdAt: null },
    extraDetails: { incidentDate: "invalid-date" },
  });
  assert.equal(timeline.length, 0);
});

test("7. Complaint draft uses clear placeholders for missing details and never invents data", () => {
  const draft = generateComplaintDraft({
    user: null,
    scan: { inputType: "url", submittedContent: "https://example.test" },
    incident: null,
  });
  assert.equal(draft.statusLabel, "Complaint Draft – Not Yet Submitted");
  assert.equal(draft.sections.complainantInfo.name, "[Please provide your full name]");
  assert.equal(draft.sections.incidentOverview.incidentDate, "[Please provide incident date]");
  assert.equal(
    draft.sections.communicationDetails.senderInfo,
    "[Sender details not provided / Unknown]"
  );
});

test("8. Financial loss details appear when supplied and use placeholders when omitted", () => {
  const draftWithDetails = generateComplaintDraft({
    user: sampleUser,
    scan: sampleEmailScan,
    incident: sampleIncident,
    extraDetails: {
      amountLost: "5000",
      transactionRef: "UTR998877",
      bankOrPlatform: "SBI UPI",
    },
  });
  assert.equal(draftWithDetails.sections.financialLossDetails.reported, true);
  assert.equal(draftWithDetails.sections.financialLossDetails.amountLost, "5000");
  assert.equal(
    draftWithDetails.sections.financialLossDetails.transactionReference,
    "UTR998877"
  );

  const draftWithoutRef = generateComplaintDraft({
    user: sampleUser,
    scan: sampleEmailScan,
    incident: sampleIncident,
  });
  assert.equal(draftWithoutRef.sections.financialLossDetails.reported, true);
  assert.equal(
    draftWithoutRef.sections.financialLossDetails.transactionReference,
    "[Please provide UTR / Transaction Reference]"
  );
});

test("9. Complaint draft includes non-submission, review, redaction, and non-recovery disclaimers", () => {
  const draft = generateComplaintDraft({
    user: sampleUser,
    scan: sampleEmailScan,
    incident: sampleIncident,
  });
  assert.ok(draft.sections.disclaimer.includes("Complaint Draft – Not Yet Submitted"));
  assert.ok(draft.sections.disclaimer.includes("does not automatically submit"));
  assert.ok(draft.sections.disclaimer.includes("cannot guarantee recovery"));
  assert.ok(
    draft.sections.suspiciousCommunication.privacyReviewNote.includes("redacted")
  );
});

test("10. Empty or invalid inputs do not throw and return deterministic output", () => {
  const a = buildReportPackage({});
  const b = buildReportPackage({});
  assert.deepEqual(a, b);
  assert.equal(a.completeness.completenessScore, 0);
  assert.equal(a.timeline.length, 0);
  assert.equal(a.complaintDraft.statusLabel, "Complaint Draft – Not Yet Submitted");
});

test("11. Sensitive credentials (OTP, PIN, password, CVV, card, account) are redacted in draft", () => {
  const sensitiveScan = {
    inputType: "text",
    submittedContent:
      "My OTP is 482910, ATM PIN 9182, password=SecretPass99, CVV 734, card 4111 2222 3333 4444, account no 123456789012.",
    createdAt: "2026-12-01T10:00:00.000Z",
  };
  const draft = generateComplaintDraft({
    user: sampleUser,
    scan: sensitiveScan,
    incident: sampleIncident,
  });
  const text = draft.sections.suspiciousCommunication.content;
  assert.ok(!text.includes("482910"));
  assert.ok(!text.includes("9182"));
  assert.ok(!text.includes("SecretPass99"));
  assert.ok(!text.includes("734"));
  assert.ok(!text.includes("4111 2222 3333 4444"));
  assert.ok(!text.includes("123456789012"));
  assert.equal(draft.sections.suspiciousCommunication.sensitiveDataRedacted, true);
  assert.ok(
    draft.sections.suspiciousCommunication.privacyReviewNote.includes("automatically redacted")
  );
  // Original scan object must not be mutated
  assert.ok(sensitiveScan.submittedContent.includes("482910"));
});
