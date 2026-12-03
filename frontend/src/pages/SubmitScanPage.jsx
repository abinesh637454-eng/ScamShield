import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router";
import api from "../services/api.js";

const INPUT_OPTIONS = [
  { value: "email", label: "Email" },
  { value: "text", label: "Text Message" },
  { value: "url", label: "URL" },
];

// Helper matching backend URL validation (http or https with valid host)
const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
};

// Validation rules kept consistent with backend/src/routes/scanRoutes.js
const scanSchema = z
  .object({
    inputType: z.enum(["email", "text", "url"], {
      message: "Please select Email, Text Message, or URL",
    }),
    inputSubject: z
      .string()
      .trim()
      .max(300, "Subject must be 300 characters or fewer")
      .optional()
      .or(z.literal("")),
    submittedContent: z.string().trim().min(1, "Submitted content is required"),
    senderInfo: z
      .string()
      .trim()
      .max(300, "Sender details must be 300 characters or fewer")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.inputType === "url") {
      if (data.submittedContent.length > 2048) {
        ctx.addIssue({
          code: "custom",
          path: ["submittedContent"],
          message: "URL must be 2048 characters or fewer",
        });
      } else if (!isValidHttpUrl(data.submittedContent)) {
        ctx.addIssue({
          code: "custom",
          path: ["submittedContent"],
          message: "Please enter a valid URL starting with http:// or https://",
        });
      }
    } else if (data.submittedContent.length > 10000) {
      ctx.addIssue({
        code: "custom",
        path: ["submittedContent"],
        message: "Submitted content must be 10000 characters or fewer",
      });
    }
  });

// Module 1 – Smart Evidence Intake form for emails, text messages, and URLs
const SubmitScanPage = () => {
  const navigate = useNavigate();
  const [selectedType, setSelectedType] = useState("email");
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [savedScan, setSavedScan] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(scanSchema),
    defaultValues: {
      inputType: "email",
      inputSubject: "",
      submittedContent: "",
      senderInfo: "",
    },
  });

  // Reset form fields when switching input type so stale values are never submitted
  const handleTypeChange = (nextType) => {
    setSelectedType(nextType);
    setServerError("");
    setSavedScan(null);
    reset({
      inputType: nextType,
      inputSubject: "",
      submittedContent: "",
      senderInfo: "",
    });
  };

  // Submit only the fields relevant to the chosen inputType
  const onSubmit = (data) => {
    setServerError("");
    setSavedScan(null);
    setIsLoading(true);

    const payload = {
      inputType: data.inputType,
      submittedContent: data.submittedContent.trim(),
    };

    if (data.inputType === "email" && data.inputSubject?.trim()) {
      payload.inputSubject = data.inputSubject.trim();
    }

    if (data.senderInfo?.trim()) {
      payload.senderInfo = data.senderInfo.trim();
    }

    api
      .post("/scans", payload)
      .then((response) => {
        const createdScan = response.data?.scan;
        if (createdScan?._id) {
          navigate(`/scans/${createdScan._id}`);
          return;
        }
        setSavedScan(createdScan || null);
      })
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
          return;
        }

        if (!error.response) {
          setServerError(
            "Cannot connect to the ScamShield server. Please make sure the backend is running on port 5000 and try again."
          );
          return;
        }

        const message =
          error.response.data?.message ||
          `Request failed (HTTP ${error.response.status}). Please try again.`;
        setServerError(message);
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  const handleSubmitAnother = () => {
    setSavedScan(null);
    setServerError("");
    reset({
      inputType: selectedType,
      inputSubject: "",
      submittedContent: "",
      senderInfo: "",
    });
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-stone-200 rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="mb-6">
          <span className="inline-block px-3 py-1 rounded-full bg-purple-100 text-purple-800 text-xs font-semibold uppercase tracking-wide mb-3">
            Module 1 · Smart Evidence Intake
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">
            Submit Suspicious Evidence
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Choose the type of suspicious communication you received and save it for analysis.
          </p>
        </div>

        {/* Sensitive information warning banner */}
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-amber-950">
          <p className="font-semibold">Before you submit:</p>
          <p className="mt-0.5">
            Do not submit passwords, OTPs, PINs, CVVs, full card numbers, or complete banking credentials. Please remove any sensitive details before submitting.
          </p>
        </div>

        {/* Input type selector */}
        <div className="mb-6">
          <p className="text-sm font-medium text-stone-700 mb-2">
            What type of evidence are you submitting?
          </p>
          <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Evidence type">
            {INPUT_OPTIONS.map((option) => {
              const isSelected = selectedType === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleTypeChange(option.value)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? "border-purple-700 bg-purple-700 text-white"
                      : "border-stone-300 bg-stone-50 text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {errors.inputType && (
            <p className="mt-1 text-xs text-red-600">{errors.inputType.message}</p>
          )}
        </div>

        {serverError && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {serverError}
          </div>
        )}

        {savedScan ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 space-y-3">
            <h2 className="text-base font-bold text-emerald-900">
              Evidence saved successfully
            </h2>
            <p className="text-sm text-emerald-800">
              Your {savedScan.inputType} submission has been stored in your ScamShield workspace. Automated scam detection will be added in Module 2.
            </p>
            <div className="rounded-lg bg-white border border-emerald-200 p-3.5 text-xs sm:text-sm text-stone-700 space-y-1">
              <p>
                <span className="font-semibold text-stone-900">Scan ID:</span>{" "}
                <span className="font-mono">{savedScan._id}</span>
              </p>
              <p>
                <span className="font-semibold text-stone-900">Submitted At:</span>{" "}
                {new Date(savedScan.createdAt).toLocaleString()}
              </p>
              <p>
                <span className="font-semibold text-stone-900">Type:</span>{" "}
                <span className="uppercase">{savedScan.inputType}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleSubmitAnother}
              className="rounded-xl bg-purple-700 hover:bg-purple-800 px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Submit Another Item
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {selectedType === "email" && (
              <div>
                <label
                  htmlFor="inputSubject"
                  className="block text-sm font-medium text-stone-700 mb-1"
                >
                  Email Subject <span className="text-stone-400 font-normal">(optional)</span>
                </label>
                <input
                  id="inputSubject"
                  type="text"
                  placeholder="e.g., Urgent KYC verification required"
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
                  {...register("inputSubject")}
                />
                {errors.inputSubject && (
                  <p className="mt-1 text-xs text-red-600">{errors.inputSubject.message}</p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="submittedContent"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                {selectedType === "email" && "Email Content"}
                {selectedType === "text" && "Message Content"}
                {selectedType === "url" && "Suspicious URL"}
              </label>

              {selectedType === "url" ? (
                <input
                  id="submittedContent"
                  type="url"
                  placeholder="https://example-suspicious-link.com/login"
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
                  {...register("submittedContent")}
                />
              ) : (
                <textarea
                  id="submittedContent"
                  rows={6}
                  placeholder={
                    selectedType === "email"
                      ? "Paste the suspicious email text here (remove any passwords, OTPs, or banking numbers)..."
                      : "Paste the suspicious SMS or chat message here (remove any OTPs or sensitive details)..."
                  }
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
                  {...register("submittedContent")}
                />
              )}

              {errors.submittedContent && (
                <p className="mt-1 text-xs text-red-600">{errors.submittedContent.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="senderInfo"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                Sender Information <span className="text-stone-400 font-normal">(optional)</span>
              </label>
              <input
                id="senderInfo"
                type="text"
                placeholder={
                  selectedType === "email"
                    ? "e.g., support@example-alert.com"
                    : selectedType === "text"
                    ? "e.g., +91 98XXXXXXXX or sender ID"
                    : "e.g., Where you received this link (WhatsApp, SMS, email)"
                }
                className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-purple-600 focus:bg-white focus:outline-none"
                {...register("senderInfo")}
              />
              {errors.senderInfo && (
                <p className="mt-1 text-xs text-red-600">{errors.senderInfo.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full sm:w-auto rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-60 px-6 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              {isLoading ? "Saving Evidence..." : "Submit Evidence"}
            </button>
          </form>
        )}
      </section>

      {/* Planned future feature notice for screenshots & OCR */}
      <section className="bg-white border border-stone-200 rounded-2xl p-6">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h2 className="text-base font-semibold text-stone-900">
            Screenshot Analysis
          </h2>
          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            Coming Soon
          </span>
        </div>
        <p className="text-sm text-stone-600">
          Uploading screenshots and extracting text automatically (OCR) is planned for a later phase. For now, please copy and paste the suspicious text, email, or URL above.
        </p>
      </section>
    </div>
  );
};

export default SubmitScanPage;
