// Situation-based emergency and preventive guidance engine for ScamShield (Module 3).
// Generates deterministic next steps based on what the user actually did.

export const SUPPORTED_ACTIONS = [
  "received_only",
  "replied",
  "clicked_link",
  "downloaded_file",
  "installed_app",
  "entered_personal_info",
  "entered_banking_info",
  "shared_otp_or_password",
  "transferred_money",
  "granted_remote_access",
];

const PRIORITY_ORDER = {
  IMMEDIATE: 0,
  HIGH: 1,
  NORMAL: 2,
};

// Generate structured, non-duplicate recommendations for the user's selected actions
export const generateGuidance = ({ actionsTaken = [], riskLevel = null } = {}) => {
  const validActions = Array.isArray(actionsTaken)
    ? [...new Set(actionsTaken.filter((action) => SUPPORTED_ACTIONS.includes(action)))]
    : [];

  const guidanceItems = [];
  const seenTitles = new Set();

  // Helper to add a recommendation only once (prevents duplicates when multiple actions overlap)
  const addItem = (item) => {
    if (!seenTitles.has(item.title)) {
      seenTitles.add(item.title);
      guidanceItems.push(item);
    }
  };

  if (validActions.includes("transferred_money")) {
    addItem({
      title: "Call India Cybercrime Helpline 1930 immediately",
      description:
        "Report the financial fraud as soon as possible by dialing 1930 or submitting a complaint at https://cybercrime.gov.in/. Prompt reporting helps authorities act quickly, though recovery of money cannot be guaranteed.",
      priority: "IMMEDIATE",
      reason: "You reported transferring money or making a payment.",
    });
    addItem({
      title: "Contact your bank or payment app through official channels",
      description:
        "Call the official customer care number on the back of your debit/credit card or inside your official banking app to report the transaction. Keep the UTR/transaction reference number and screenshots ready.",
      priority: "IMMEDIATE",
      reason: "Your bank or payment provider may be able to flag the receiving account.",
    });
  }

  if (validActions.includes("granted_remote_access")) {
    addItem({
      title: "Disconnect internet and end screen-sharing right away",
      description:
        "Turn off mobile data and Wi-Fi immediately so the other person loses access to your screen. Close and uninstall any remote-support app (such as AnyDesk, TeamViewer, or QuickSupport), then restart your phone.",
      priority: "IMMEDIATE",
      reason: "You reported granting remote access or screen-sharing permission.",
    });
    addItem({
      title: "Avoid opening banking or UPI apps on that device for now",
      description:
        "Do not log in to banking, UPI, or email accounts on the affected device until the remote-access app is removed. If you need to call your bank, use a different trusted phone.",
      priority: "HIGH",
      reason: "Active remote access can expose anything typed or displayed on your screen.",
    });
  }

  if (validActions.includes("shared_otp_or_password")) {
    addItem({
      title: "Contact your bank or service provider to secure the account",
      description:
        "Reach out to the affected bank or online service using their official website or phone number to check for unauthorized activity. Change any compromised passwords from a safe device (never enter your OTP or password into ScamShield).",
      priority: "IMMEDIATE",
      reason: "You reported sharing an OTP, PIN, or password.",
    });
  }

  if (validActions.includes("entered_banking_info")) {
    addItem({
      title: "Alert your bank or card issuer using an official number",
      description:
        "Inform your bank that card, account, or UPI details may have been exposed on a suspicious page. Ask them about temporarily blocking or replacing the card and review recent account statements.",
      priority: "IMMEDIATE",
      reason: "You reported entering bank, card, or UPI-related details.",
    });
  }

  if (validActions.includes("installed_app")) {
    addItem({
      title: "Uninstall the unknown application",
      description:
        "Turn off Wi-Fi and mobile data, go to your phone Settings → Apps, and uninstall the unknown app (especially if it was installed from an APK file sent via chat or SMS). Then run your phone's built-in security scan.",
      priority: "HIGH",
      reason: "You reported installing an unknown application.",
    });
  }

  if (validActions.includes("downloaded_file")) {
    addItem({
      title: "Delete the downloaded file without opening it",
      description:
        "Do not open or run the downloaded file. Remove it from your Downloads folder and run a built-in device security scan.",
      priority: "HIGH",
      reason: "You reported downloading a suspicious file.",
    });
  }

  if (validActions.includes("entered_personal_info")) {
    addItem({
      title: "Stay alert for follow-up impersonation calls or messages",
      description:
        "Scammers sometimes use leaked names, addresses, or ID numbers to sound convincing in follow-up calls. Never share OTPs, PINs, or copies of ID documents with unexpected callers.",
      priority: "HIGH",
      reason: "You reported entering personal information.",
    });
  }

  if (validActions.includes("clicked_link")) {
    addItem({
      title: "Close the webpage and stop interacting with it",
      description:
        "Close the browser tab immediately, do not download anything from the site, and do not enter any further details. Check if you entered any login or payment information on that page.",
      priority: "HIGH",
      reason: "You reported clicking a suspicious link.",
    });
  }

  if (validActions.includes("replied")) {
    addItem({
      title: "Stop replying and block the sender",
      description:
        "End the conversation immediately without sharing personal or financial details. Keep screenshots of the chat or email in case you decide to report it.",
      priority: "NORMAL",
      reason: "You reported replying to the sender.",
    });
  }

  if (validActions.includes("received_only")) {
    addItem({
      title: "Do not reply or click links; verify independently",
      description:
        "Ignore any urgent requests in the message. If it claims to be from a bank, courier, or government office, verify it only through their official website or helpline, and preserve the message if you wish to report it.",
      priority: "NORMAL",
      reason: "You only received the message and did not take further action.",
    });
  }

  // Fallback when no valid action is selected yet
  if (guidanceItems.length === 0) {
    addItem({
      title: "Avoid interacting with the suspicious communication",
      description:
        "Select any actions you took above to receive tailored next steps. Until you verify the message through official channels, do not click links, share OTPs, or send money.",
      priority: "NORMAL",
      reason: "No specific post-incident action has been selected yet.",
    });
  }

  // Sort deterministically by priority: IMMEDIATE -> HIGH -> NORMAL
  guidanceItems.sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  );

  const urgency = guidanceItems[0]?.priority || "NORMAL";

  let headline = "Recommended Precautionary Steps";
  if (urgency === "IMMEDIATE") {
    headline = "Urgent Action Recommended";
  } else if (urgency === "HIGH") {
    headline = "Important Safety Steps Recommended";
  }

  const normalizedRisk =
    typeof riskLevel === "string" ? riskLevel.toUpperCase() : null;

  let riskNote = "";
  if (normalizedRisk === "HIGH") {
    riskNote =
      " The scan showed strong warning indicators (this is a heuristic estimate, not proof of fraud).";
  } else if (normalizedRisk === "MEDIUM") {
    riskNote =
      " The scan showed moderate warning indicators, so extra caution is advised.";
  }

  let summary =
    "Follow the preventive steps below to stay safe and verify any unexpected requests through official channels.";

  if (urgency === "IMMEDIATE") {
    summary =
      "Based on the actions you selected, act promptly using official banking and cybercrime reporting channels below." +
      riskNote;
  } else if (urgency === "HIGH") {
    summary =
      "Based on the actions you selected, stop interacting with the suspicious source and secure your device or information." +
      riskNote;
  } else if (riskNote) {
    summary += riskNote;
  }

  return {
    urgency,
    headline,
    summary,
    guidanceItems,
  };
};
