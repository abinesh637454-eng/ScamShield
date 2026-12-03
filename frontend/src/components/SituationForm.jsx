import { useState } from "react";

const SITUATION_OPTIONS = [
  {
    value: "received_only",
    label: "I received the message but did nothing.",
    hint: "You have not replied, clicked any link, or shared any details.",
  },
  {
    value: "replied",
    label: "I replied to the sender.",
    hint: "You answered the email, SMS, or chat message.",
  },
  {
    value: "clicked_link",
    label: "I clicked a suspicious link.",
    hint: "You opened a link included in the message or email.",
  },
  {
    value: "downloaded_file",
    label: "I downloaded a suspicious file.",
    hint: "You saved a document, attachment, or file from the sender or link.",
  },
  {
    value: "installed_app",
    label: "I installed an unknown application.",
    hint: "You installed an app or APK file suggested by the sender or webpage.",
  },
  {
    value: "entered_personal_info",
    label: "I entered personal information.",
    hint: "Such as your name, address, date of birth, Aadhaar, or PAN details.",
  },
  {
    value: "entered_banking_info",
    label: "I entered bank, card, or UPI-related information.",
    hint: "Such as card number, bank account details, or UPI ID.",
  },
  {
    value: "shared_otp_or_password",
    label: "I shared an OTP, PIN, or password.",
    hint: "Do not enter your real OTP, PIN, or password here—just check this box.",
  },
  {
    value: "transferred_money",
    label: "I transferred money or made a payment.",
    hint: "You sent money via UPI, bank transfer, card, or wallet.",
  },
  {
    value: "granted_remote_access",
    label: "I granted remote access or screen-sharing permission.",
    hint: "Such as installing AnyDesk, TeamViewer, QuickSupport, or sharing your screen.",
  },
];

// Reusable Module 3 questionnaire for selecting post-scam actions
const SituationForm = ({
  initialActions = [],
  isSubmitting = false,
  hasExistingIncident = false,
  onSubmitActions,
}) => {
  const [selectedActions, setSelectedActions] = useState(initialActions);
  const [validationError, setValidationError] = useState("");

  const toggleAction = (actionValue) => {
    setValidationError("");
    setSelectedActions((prev) =>
      prev.includes(actionValue)
        ? prev.filter((item) => item !== actionValue)
        : [...prev, actionValue]
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (selectedActions.length === 0) {
      setValidationError("Please select at least one option that describes what happened.");
      return;
    }

    onSubmitActions(selectedActions);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-stone-900">
          What did you do after receiving this suspicious message?
        </h3>
        <p className="text-sm text-stone-600 mt-0.5">
          Select all options that apply. Never enter actual passwords, PINs, OTPs, or banking credentials.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {SITUATION_OPTIONS.map((option) => {
          const isChecked = selectedActions.includes(option.value);
          return (
            <label
              key={option.value}
              className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                isChecked
                  ? "border-purple-600 bg-purple-50/60"
                  : "border-stone-200 bg-stone-50/70 hover:bg-stone-100/70"
              }`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleAction(option.value)}
                className="mt-1 h-4 w-4 accent-purple-700 cursor-pointer"
              />
              <div>
                <span className="block text-sm font-medium text-stone-900">
                  {option.label}
                </span>
                <span className="block text-xs text-stone-600 mt-0.5">
                  {option.hint}
                </span>
              </div>
            </label>
          );
        })}
      </div>

      {validationError && (
        <p className="text-sm text-red-600">{validationError}</p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
      >
        {isSubmitting
          ? "Generating Guidance..."
          : hasExistingIncident
          ? "Update My Safety Guidance"
          : "Get Personalized Safety Steps"}
      </button>
    </form>
  );
};

export default SituationForm;
