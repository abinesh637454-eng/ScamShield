import test from "node:test";
import assert from "node:assert/strict";
import { generateGuidance } from "../src/utils/guidanceEngine.js";

test("1. Received-only situation produces NORMAL urgency without financial-loss advice", () => {
  const result = generateGuidance({ actionsTaken: ["received_only"], riskLevel: "LOW" });
  assert.equal(result.urgency, "NORMAL");
  assert.equal(result.guidanceItems.length, 1);
  assert.equal(result.guidanceItems[0].priority, "NORMAL");
  assert.ok(!result.guidanceItems[0].description.includes("1930"));
});

test("2. Replied situation advises stopping replies and blocking sender", () => {
  const result = generateGuidance({ actionsTaken: ["replied"], riskLevel: "MEDIUM" });
  assert.equal(result.urgency, "NORMAL");
  assert.ok(result.guidanceItems.some((i) => i.title.includes("block the sender")));
});

test("3. Clicked-link situation produces HIGH priority guidance", () => {
  const result = generateGuidance({ actionsTaken: ["clicked_link"], riskLevel: "HIGH" });
  assert.equal(result.urgency, "HIGH");
  assert.equal(result.guidanceItems[0].priority, "HIGH");
  assert.ok(result.guidanceItems[0].title.includes("Close the webpage"));
});

test("4. Downloaded-file situation produces HIGH priority guidance", () => {
  const result = generateGuidance({ actionsTaken: ["downloaded_file"] });
  assert.equal(result.urgency, "HIGH");
  assert.ok(result.guidanceItems.some((i) => i.title.includes("downloaded file")));
});

test("5. Installed-application situation produces HIGH priority guidance", () => {
  const result = generateGuidance({ actionsTaken: ["installed_app"] });
  assert.equal(result.urgency, "HIGH");
  assert.ok(result.guidanceItems.some((i) => i.title.includes("Uninstall")));
});

test("6. Personal-information disclosure produces HIGH priority guidance", () => {
  const result = generateGuidance({ actionsTaken: ["entered_personal_info"] });
  assert.equal(result.urgency, "HIGH");
  assert.ok(result.guidanceItems.some((i) => i.title.includes("impersonation")));
});

test("7. Banking/UPI disclosure produces IMMEDIATE priority guidance", () => {
  const result = generateGuidance({ actionsTaken: ["entered_banking_info"] });
  assert.equal(result.urgency, "IMMEDIATE");
  assert.equal(result.guidanceItems[0].priority, "IMMEDIATE");
});

test("8. OTP/PIN/password disclosure produces IMMEDIATE guidance without asking for OTP", () => {
  const result = generateGuidance({ actionsTaken: ["shared_otp_or_password"] });
  assert.equal(result.urgency, "IMMEDIATE");
  assert.ok(result.guidanceItems[0].description.includes("never enter your OTP"));
});

test("9. Money-transfer situation includes 1930 and cybercrime.gov.in without promising recovery", () => {
  const result = generateGuidance({ actionsTaken: ["transferred_money"], riskLevel: "HIGH" });
  assert.equal(result.urgency, "IMMEDIATE");
  const combinedText = result.guidanceItems.map((i) => i.description).join(" ");
  assert.ok(combinedText.includes("1930"));
  assert.ok(combinedText.includes("https://cybercrime.gov.in/"));
  assert.ok(combinedText.includes("cannot be guaranteed"));
});

test("10. Remote-access situation produces IMMEDIATE disconnect guidance", () => {
  const result = generateGuidance({ actionsTaken: ["granted_remote_access"] });
  assert.equal(result.urgency, "IMMEDIATE");
  assert.ok(result.guidanceItems[0].title.includes("Disconnect internet"));
});

test("11. Multiple actions selected together are sorted IMMEDIATE -> HIGH -> NORMAL without duplicates", () => {
  const result = generateGuidance({
    actionsTaken: ["received_only", "clicked_link", "transferred_money", "transferred_money"],
    riskLevel: "HIGH",
  });
  assert.equal(result.urgency, "IMMEDIATE");
  const titles = result.guidanceItems.map((i) => i.title);
  assert.equal(titles.length, new Set(titles).size);
  assert.equal(result.guidanceItems[0].priority, "IMMEDIATE");
  assert.equal(result.guidanceItems[result.guidanceItems.length - 1].priority, "NORMAL");
});

test("12. Empty actions returns safe fallback guidance", () => {
  const result = generateGuidance({ actionsTaken: [] });
  assert.equal(result.urgency, "NORMAL");
  assert.equal(result.guidanceItems.length, 1);
});

test("13. Invalid or unknown action values are safely ignored", () => {
  const result = generateGuidance({ actionsTaken: ["unknown_action", 123, null] });
  assert.equal(result.urgency, "NORMAL");
  assert.equal(result.guidanceItems.length, 1);
  assert.ok(result.guidanceItems[0].title.includes("Avoid interacting"));
});

test("14. Output is deterministic across LOW, MEDIUM, HIGH, and missing risk levels", () => {
  for (const level of ["LOW", "MEDIUM", "HIGH", null, undefined]) {
    const a = generateGuidance({ actionsTaken: ["clicked_link"], riskLevel: level });
    const b = generateGuidance({ actionsTaken: ["clicked_link"], riskLevel: level });
    assert.deepEqual(a, b);
  }
});
