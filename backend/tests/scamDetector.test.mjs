import test from "node:test";
import assert from "node:assert/strict";
import { analyzeScanContent } from "../src/utils/scamDetector.js";

test("1. Normal email receives LOW risk", () => {
  const result = analyzeScanContent({
    inputType: "email",
    inputSubject: "Team meeting notes for Tuesday",
    submittedContent: "Hi team, please find the agenda for tomorrow's sync.",
    senderInfo: "colleague@company.com",
  });
  assert.equal(result.riskLevel, "LOW");
  assert.equal(result.riskScore, 0);
  assert.equal(result.indicators.length, 0);
});

test("2. Suspicious phishing email receives HIGH risk", () => {
  const result = analyzeScanContent({
    inputType: "email",
    inputSubject: "URGENT: Your KYC is pending",
    submittedContent:
      "Your bank account will be blocked within 24 hours. Update your KYC and share your OTP at http://bit.ly/fake-kyc",
    senderInfo: "sbi-support-team@gmail.com",
  });
  assert.equal(result.riskLevel, "HIGH");
  assert.ok(result.riskScore >= 55);
  assert.ok(result.indicators.length >= 4);
});

test("3. Normal text message receives LOW risk", () => {
  const result = analyzeScanContent({
    inputType: "text",
    submittedContent: "Hey, are we still meeting for coffee at 5 PM?",
  });
  assert.equal(result.riskLevel, "LOW");
  assert.equal(result.riskScore, 0);
});

test("4. Suspicious courier/payment text message receives HIGH risk", () => {
  const result = analyzeScanContent({
    inputType: "text",
    submittedContent:
      "Your parcel held at customs. Pay Rs 50 processing fee within 24 hours at https://tinyurl.com/parcel-demo",
  });
  assert.equal(result.riskLevel, "HIGH");
  assert.ok(result.riskScore >= 55);
});

test("5. Normal HTTPS URL receives LOW risk", () => {
  const result = analyzeScanContent({
    inputType: "url",
    submittedContent: "https://www.rbi.org.in/",
  });
  assert.equal(result.riskLevel, "LOW");
  assert.equal(result.riskScore, 0);
});

test("6. Structurally suspicious IP/HTTP URL is flagged", () => {
  const result = analyzeScanContent({
    inputType: "url",
    submittedContent: "http://192.168.1.45/kyc/verify",
  });
  assert.ok(result.riskLevel === "MEDIUM" || result.riskLevel === "HIGH");
  assert.ok(result.indicators.some((i) => i.title.includes("IP-address")));
  assert.ok(result.indicators.some((i) => i.title.includes("HTTP")));
});

test("7. Safe warning mentioning OTP is NOT flagged as credential harvesting", () => {
  const result = analyzeScanContent({
    inputType: "text",
    submittedContent:
      "Security alert: Never share your OTP, PIN, or CVV with anyone. Our bank will never ask for it.",
  });
  assert.equal(result.riskLevel, "LOW");
  assert.equal(result.riskScore, 0);
  assert.equal(result.indicators.length, 0);
});

test("8. Single generic keyword does not produce HIGH risk", () => {
  const result = analyzeScanContent({
    inputType: "email",
    inputSubject: "Action required: review your profile",
    submittedContent: "Please review your notification preferences when you have time.",
  });
  assert.equal(result.riskLevel, "LOW");
  assert.ok(result.riskScore < 25);
});

test("9. Mixed message with protective OTP warning AND genuine OTP request still flags request", () => {
  const result = analyzeScanContent({
    inputType: "text",
    submittedContent:
      "Never share your OTP with strangers. However, to complete your verification, please reply with your OTP now.",
  });
  assert.equal(result.riskLevel, "MEDIUM");
  assert.ok(result.riskScore >= 30);
  assert.ok(result.indicators.some((i) => i.title === "Requests sensitive credentials"));
});

test("10. Single-sentence contrast with 'but' still detects genuine OTP request", () => {
  const result = analyzeScanContent({
    inputType: "text",
    submittedContent:
      "Do not share your OTP with anyone else, but enter your OTP below to confirm your account.",
  });
  assert.ok(result.riskScore >= 30);
  assert.ok(result.indicators.some((i) => i.title === "Requests sensitive credentials"));
});

test("11. Direct money-transfer request ('send me the money immediately') is detected", () => {
  const result = analyzeScanContent({
    inputType: "text",
    submittedContent: "send me the money immediately",
  });
  assert.equal(result.riskLevel, "MEDIUM");
  assert.equal(result.riskScore, 40);
  assert.ok(result.indicators.some((i) => i.title === "Suspicious payment or UPI request"));
  assert.ok(result.indicators.some((i) => i.title === "Urgency or time pressure"));
});

test("12. Ordinary mention of money is NOT flagged as suspicious", () => {
  const result = analyzeScanContent({
    inputType: "text",
    submittedContent: "I saved money on groceries this week.",
  });
  assert.equal(result.riskLevel, "LOW");
  assert.equal(result.riskScore, 0);
  assert.equal(result.indicators.length, 0);
});
