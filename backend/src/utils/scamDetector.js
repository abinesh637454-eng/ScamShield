// Rule-based multi-layer scam detection engine for ScamShield (Module 2).
// Produces a transparent heuristic risk score (not a probability or guarantee).

const URL_SHORTENERS = [
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "rb.gy",
  "cutt.ly",
  "is.gd",
  "ow.ly",
  "shorturl.at",
];

const SUSPICIOUS_TLDS = [".xyz", ".top", ".click", ".tk", ".ml", ".ga", ".cf", ".info"];

const FREE_EMAIL_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "protonmail.com",
];

const OFFICIAL_BRAND_TERMS = [
  "bank",
  "sbi",
  "hdfc",
  "icici",
  "axis",
  "rbi",
  "upi",
  "paytm",
  "phonepe",
  "gpay",
  "amazon",
  "flipkart",
  "customs",
  "income tax",
  "kyc",
  "support",
];

// Extract http/https URLs from free text without visiting or fetching them
const extractUrls = (text) => {
  const matches = text.match(/https?:\/\/[^\s<>"')]+/gi);
  return matches ? [...new Set(matches)] : [];
};

// Check if a hostname is a raw IPv4 address (e.g., 192.168.1.1)
const isIpAddress = (hostname) => {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
};

// Layer 1: Analyze message text for scam patterns while respecting safe warning context
const analyzeMessagePatterns = (text) => {
  const indicators = [];
  let score = 0;
  const lower = text.toLowerCase();

  // Check credential requests per sentence/clause so a warning in one sentence
  // cannot hide a genuine OTP/PIN request in another sentence
  const clauses = lower.split(/[.!?;\n]+|\bbut\b|\bhowever\b/);
  const hasGenuineCredentialRequest = clauses.some((clause) => {
    const isProtectiveWarning =
      /(never|do not|don't|dont)\s+(share|disclose|give|tell|forward)\b/.test(clause) ||
      /bank\s+(never|will not|won't)\s+ask/.test(clause);

    const requestsCredentials =
      /(share|send|enter|provide|verify|confirm|submit|reply\s+with)\s+(your\s+)?(otp|pin|password|cvv|passcode|mpin|atm\s+pin|bank\s+details|card\s+details)/.test(
        clause
      ) ||
      /(otp|pin|cvv|mpin)\s+(is\s+required|to\s+verify|to\s+complete|for\s+kyc)/.test(clause);

    return requestsCredentials && !isProtectiveWarning;
  });

  if (hasGenuineCredentialRequest) {
    score += 30;
    indicators.push({
      layer: "Message Pattern",
      title: "Requests sensitive credentials",
      explanation:
        "The message appears to ask you to share or enter an OTP, PIN, password, CVV, or banking details.",
      severity: "high",
    });
  }

  // Urgency and pressure tactics
  if (
    /(act\s+now|within\s+\d+\s+(hours?|minutes?)|immediately|urgent\s+action|expires\s+today|last\s+warning|final\s+notice)/.test(
      lower
    )
  ) {
    score += 15;
    indicators.push({
      layer: "Message Pattern",
      title: "Urgency or time pressure",
      explanation:
        "Creates pressure to act immediately, a common tactic to stop people from verifying the message.",
      severity: "medium",
    });
  }

  // Account blocking or legal threats
  if (
    /(account\s+(will\s+be\s+|has\s+been\s+)?(blocked|suspended|deactivated|frozen|closed)|sim\s+will\s+be\s+blocked|legal\s+action|police\s+case)/.test(
      lower
    )
  ) {
    score += 20;
    indicators.push({
      layer: "Message Pattern",
      title: "Account suspension or threat",
      explanation:
        "Threatens account blocking, service disconnection, or legal action to frighten the recipient.",
      severity: "medium",
    });
  }

  // Suspicious payment, fee, money-transfer, or UPI collect requests (excluding protective warnings)
  const hasPaymentRequest = clauses.some((clause) => {
    const isPaymentWarning =
      /(never|do not|don't|dont)\s+(send|transfer|pay|wire)\b/.test(clause);

    const requestsPayment =
      /(pay\s+(rs\.?|inr|₹)\s*\d+|(send|transfer|wire)\s+(me\s+)?(the\s+)?(money|funds|cash|amount|payment)\b|processing\s+fee|registration\s+fee|release\s+fee|approve\s+(the\s+)?(collect|upi)\s+request|scan\s+qr\s+to\s+receive|enter\s+upi\s+pin\s+to\s+receive)/.test(
        clause
      );

    return requestsPayment && !isPaymentWarning;
  });

  if (hasPaymentRequest) {
    score += 25;
    indicators.push({
      layer: "Message Pattern",
      title: "Suspicious payment or UPI request",
      explanation:
        "Asks for an upfront fee, money transfer, or UPI PIN/QR scan—real refunds or prizes never require paying first.",
      severity: "high",
    });
  }

  // Fake KYC, prize, job, or courier lures
  if (
    /(update\s+your\s+kyc|kyc\s+(pending|expired|update)|pan\s+card\s+update|won\s+a\s+(prize|lottery|reward)|claim\s+your\s+(reward|prize)|parcel\s+(held|on\s+hold)|customs\s+duty|work\s+from\s+home\s+earn|part[-\s]time\s+job\s+offer)/.test(
      lower
    )
  ) {
    score += 20;
    indicators.push({
      layer: "Message Pattern",
      title: "Common scam lure (KYC, prize, courier, or job)",
      explanation:
        "Matches common scam themes such as fake KYC updates, lottery prizes, held parcels, or easy-money job offers.",
      severity: "medium",
    });
  }

  return { score, indicators };
};

// Layer 2: Inspect URL structure without ever opening or fetching the link
const analyzeUrls = (urls) => {
  const indicators = [];
  let score = 0;

  for (const rawUrl of urls) {
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      continue;
    }

    const hostname = parsed.hostname.toLowerCase();

    if (isIpAddress(hostname)) {
      score += 25;
      indicators.push({
        layer: "URL Structure",
        title: "IP-address URL detected",
        explanation: `The link (${hostname}) uses a raw IP address instead of a normal domain name, which is unusual for legitimate services.`,
        severity: "high",
      });
    }

    if (URL_SHORTENERS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))) {
      score += 20;
      indicators.push({
        layer: "URL Structure",
        title: "Shortened URL hides destination",
        explanation: `Uses a URL shortener (${hostname}), making it hard to see the actual website before clicking.`,
        severity: "medium",
      });
    }

    if (rawUrl.includes("@")) {
      score += 25;
      indicators.push({
        layer: "URL Structure",
        title: "Deceptive '@' symbol in URL",
        explanation:
          "Contains an '@' symbol inside the web address, which can disguise the real destination host.",
        severity: "high",
      });
    }

    // Strip leading "www." so legitimate domains like www.example.co.in are not flagged
    const hostParts = hostname.split(".").filter(Boolean);
    const domainParts = hostParts[0] === "www" ? hostParts.slice(1) : hostParts;
    if (!isIpAddress(hostname) && domainParts.length >= 4) {
      score += 15;
      indicators.push({
        layer: "URL Structure",
        title: "Excessive subdomains",
        explanation: `The domain (${hostname}) has many subdomain levels, a technique sometimes used to imitate trusted brands.`,
        severity: "medium",
      });
    }

    // Note: HTTPS alone does not prove a site is safe, but plain HTTP lacks transport encryption
    if (parsed.protocol === "http:") {
      score += 10;
      indicators.push({
        layer: "URL Structure",
        title: "Unencrypted HTTP link",
        explanation:
          "Uses plain HTTP instead of HTTPS. Even HTTPS sites can be scams, but legitimate login/payment pages rarely use HTTP.",
        severity: "low",
      });
    }

    const hasSuspiciousTld = SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld));
    const hasManyHyphens = (hostname.match(/-/g) || []).length >= 2;
    const hasPhishPathWords = /(kyc|verify|login|secure|update|wallet|upi|refund)/i.test(
      hostname + parsed.pathname
    );

    if ((hasSuspiciousTld || hasManyHyphens) && hasPhishPathWords) {
      score += 15;
      indicators.push({
        layer: "URL Structure",
        title: "Suspicious domain pattern with account keywords",
        explanation: `Combines an unusual domain pattern (${hostname}) with account or verification keywords.`,
        severity: "medium",
      });
    }
  }

  return { score, indicators };
};

// Layer 3: Inspect email subject and sender text when provided
const analyzeEmailContext = (inputSubject = "", senderInfo = "") => {
  const indicators = [];
  let score = 0;

  const subjectLower = inputSubject.toLowerCase();
  const senderLower = senderInfo.toLowerCase();

  if (
    /(urgent|suspended|blocked|kyc|verify\s+now|final\s+notice|claim\s+prize|action\s+required)/.test(
      subjectLower
    )
  ) {
    score += 10;
    indicators.push({
      layer: "Email Context",
      title: "Suspicious email subject line",
      explanation:
        "The subject line uses urgency, verification, or threat wording commonly seen in phishing emails.",
      severity: "low",
    });
  }

  if (senderLower) {
    const usesFreeMail = FREE_EMAIL_DOMAINS.some((domain) =>
      senderLower.includes(`@${domain}`)
    );
    const mentionsOfficialBrand = OFFICIAL_BRAND_TERMS.some((term) =>
      senderLower.includes(term)
    );

    if (usesFreeMail && mentionsOfficialBrand) {
      score += 20;
      indicators.push({
        layer: "Email Context",
        title: "Official-sounding sender using a free email service",
        explanation:
          "The sender references a bank, brand, or support team while using a public free-mail address.",
        severity: "medium",
      });
    }
  }

  return { score, indicators };
};

// Main entry point: analyze submitted scan fields and return risk assessment
export const analyzeScanContent = ({
  inputType = "text",
  inputSubject = "",
  submittedContent = "",
  senderInfo = "",
}) => {
  const combinedText = `${inputSubject} ${submittedContent}`.trim();
  const messageResult = analyzeMessagePatterns(combinedText);

  const urls =
    inputType === "url" ? [submittedContent.trim()] : extractUrls(submittedContent);
  const urlResult = analyzeUrls(urls);

  const emailResult =
    inputType === "email" || inputSubject || senderInfo
      ? analyzeEmailContext(inputSubject, senderInfo)
      : { score: 0, indicators: [] };

  const indicators = [
    ...messageResult.indicators,
    ...urlResult.indicators,
    ...emailResult.indicators,
  ];

  // Cap heuristic risk score at 100
  const riskScore = Math.min(
    100,
    messageResult.score + urlResult.score + emailResult.score
  );

  let riskLevel = "LOW";
  if (riskScore >= 55) {
    riskLevel = "HIGH";
  } else if (riskScore >= 25) {
    riskLevel = "MEDIUM";
  }

  let summary =
    "No strong scam warning signs were detected by our rule-based checks. This is an automated estimate—always verify unexpected requests through official channels.";

  if (riskLevel === "HIGH") {
    summary =
      "Multiple strong scam indicators were detected. Treat this communication with caution and do not click links, share OTPs, or send money. This risk assessment is an estimate based on the submitted details.";
  } else if (riskLevel === "MEDIUM") {
    summary =
      "Some suspicious warning signs were detected. Verify the sender independently through an official website or helpline before taking any action. This risk assessment is an estimate based on the submitted details.";
  }

  return {
    riskLevel,
    riskScore,
    indicators,
    summary,
  };
};
