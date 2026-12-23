"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  FileText,
  Info,
  Play,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  type AtsJob,
  type AtsApplicationResult,
  type AtsScreeningAnswer,
  type AtsScreeningSubmission,
  type AtsQuizSubmission,
  type ApplicationStepId,
  getJobScreeningForm,
  getJobAssessmentQuiz,
  getApplicationStepsForJob,
  submitAtsApplication,
} from "./careers-data";

const ACCEPTED_EXTENSIONS = [".pdf", ".doc", ".docx"];
const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

const STEP_LABELS: Record<ApplicationStepId, string> = {
  basic: "Basic Info",
  screening: "Screening Form",
  quiz: "MCQ Quiz",
  review: "Review & Submit",
};

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ApplyForm({
  job,
  onSuccess,
}: {
  job: AtsJob;
  onSuccess?: (result: AtsApplicationResult) => void;
}) {
  const screeningForm = useMemo(() => getJobScreeningForm(job), [job]);
  const assessmentQuiz = useMemo(() => getJobAssessmentQuiz(job), [job]);
  const steps = useMemo(() => getApplicationStepsForJob(job), [job]);
  const isMultiStep = steps.length > 1;

  const [stepIndex, setStepIndex] = useState(0);
  const currentStep = steps[stepIndex] || "basic";

  // Step 1: Basic Information
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Step 2: Screening Form answers (keyed by question.id)
  const [screeningAnswers, setScreeningAnswers] = useState<
    Record<string, string | string[]>
  >({});
  const [screeningCompletedAt, setScreeningCompletedAt] = useState<string | null>(
    null
  );

  // Step 3: MCQ Quiz state
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizStartedAt, setQuizStartedAt] = useState<string | null>(null);
  const [quizCompletedAt, setQuizCompletedAt] = useState<string | null>(null);
  const [quizResponses, setQuizResponses] = useState<Record<string, number>>({});
  const [quizSecondsLeft, setQuizSecondsLeft] = useState<number>(
    assessmentQuiz?.timeLimitSeconds ?? 0
  );
  const [quizTimedOut, setQuizTimedOut] = useState(false);

  // Form submission state
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AtsApplicationResult | null>(null);

  // Reset form state if job changes
  useEffect(() => {
    setStepIndex(0);
    setFullName("");
    setEmail("");
    setMobileNumber("");
    setResumeFile(null);
    setScreeningAnswers({});
    setScreeningCompletedAt(null);
    setQuizStarted(false);
    setQuizStartedAt(null);
    setQuizCompletedAt(null);
    setQuizResponses({});
    setQuizSecondsLeft(assessmentQuiz?.timeLimitSeconds ?? 0);
    setQuizTimedOut(false);
    setError("");
    setSubmitting(false);
    setResult(null);
  }, [job.id, assessmentQuiz?.timeLimitSeconds]);

  // Countdown timer for MCQ Quiz when active
  useEffect(() => {
    if (
      currentStep !== "quiz" ||
      !assessmentQuiz ||
      !quizStarted ||
      quizTimedOut ||
      quizCompletedAt
    ) {
      return;
    }

    if (quizSecondsLeft <= 0) {
      setQuizTimedOut(true);
      setQuizCompletedAt(new Date().toISOString());
      return;
    }

    const intervalId = window.setInterval(() => {
      setQuizSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          setQuizTimedOut(true);
          setQuizCompletedAt(new Date().toISOString());
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [
    currentStep,
    assessmentQuiz,
    quizStarted,
    quizTimedOut,
    quizCompletedAt,
    quizSecondsLeft,
  ]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setError("");
    const file = event.target.files?.[0];
    if (!file) {
      setResumeFile(null);
      return;
    }

    const lower = file.name.toLowerCase();
    const isValidExt = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!isValidExt) {
      setError("Please upload your resume in PDF, DOC, or DOCX format.");
      setResumeFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_RESUME_BYTES) {
      setError("Resume file must be under 5 MB.");
      setResumeFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setResumeFile(file);
  }

  function validateBasicStep(): boolean {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const digitsOnly = mobileNumber.replace(/\D/g, "");

    if (trimmedName.length < 2) {
      setError("Please enter your full name.");
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return false;
    }

    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      setError("Please enter a valid 10-digit mobile number.");
      return false;
    }

    if (!resumeFile) {
      setError("Please upload your resume (PDF, DOC, or DOCX).");
      return false;
    }

    return true;
  }

  function validateScreeningStep(): boolean {
    if (!screeningForm) return true;

    for (const q of screeningForm.questions) {
      if (!q.required) continue;
      const val = screeningAnswers[q.id];
      if (q.type === "CHECKBOX") {
        if (!Array.isArray(val) || val.length === 0) {
          setError(`Please select at least one option for: "${q.label}"`);
          return false;
        }
      } else {
        if (typeof val !== "string" || val.trim().length === 0) {
          setError(`Please answer the required question: "${q.label}"`);
          return false;
        }
      }
    }

    return true;
  }

  function validateQuizStep(): boolean {
    if (!assessmentQuiz) return true;

    if (!quizStarted) {
      setError("Please start and complete the assessment quiz before continuing.");
      return false;
    }

    if (quizTimedOut) {
      return true;
    }

    const unanswered = assessmentQuiz.questions.filter(
      (q) => quizResponses[q.id] === undefined
    );

    if (unanswered.length > 0) {
      setError(
        `Please answer all ${assessmentQuiz.questions.length} quiz questions (${unanswered.length} remaining) before continuing.`
      );
      return false;
    }

    return true;
  }

  function handleToggleCheckbox(questionId: string, option: string) {
    setError("");
    setScreeningAnswers((prev) => {
      const current = Array.isArray(prev[questionId])
        ? (prev[questionId] as string[])
        : [];
      const exists = current.includes(option);
      const next = exists
        ? current.filter((item) => item !== option)
        : [...current, option];
      return { ...prev, [questionId]: next };
    });
  }

  function handleStartQuiz() {
    setError("");
    setQuizStarted(true);
    setQuizStartedAt(new Date().toISOString());
    setQuizSecondsLeft(assessmentQuiz?.timeLimitSeconds ?? 300);
    setQuizTimedOut(false);
    setQuizCompletedAt(null);
  }

  function handleNextStep() {
    setError("");

    if (currentStep === "basic") {
      if (!validateBasicStep()) return;
    } else if (currentStep === "screening") {
      if (!validateScreeningStep()) return;
      setScreeningCompletedAt(new Date().toISOString());
    } else if (currentStep === "quiz") {
      if (!validateQuizStep()) return;
      if (!quizCompletedAt) {
        setQuizCompletedAt(new Date().toISOString());
      }
    }

    if (stepIndex < steps.length - 1) {
      setStepIndex((prev) => prev + 1);
    }
  }

  function handlePrevStep() {
    setError("");
    if (stepIndex > 0) {
      setStepIndex((prev) => prev - 1);
    }
  }

  function buildScreeningSubmission(): AtsScreeningSubmission | undefined {
    if (!screeningForm) return undefined;
    const answers: AtsScreeningAnswer[] = screeningForm.questions.map((q) => ({
      questionId: q.id,
      questionLabel: q.label,
      questionType: q.type,
      answer: screeningAnswers[q.id] ?? (q.type === "CHECKBOX" ? [] : ""),
    }));

    return {
      customFormId: screeningForm.id,
      formName: screeningForm.name,
      atsJobId: job.atsJobId,
      answers,
      completedAt: screeningCompletedAt || new Date().toISOString(),
    };
  }

  function buildQuizSubmission(): AtsQuizSubmission | undefined {
    if (!assessmentQuiz) return undefined;
    const completedAt = quizCompletedAt || new Date().toISOString();
    const totalLimit = assessmentQuiz.timeLimitSeconds;
    const timeSpentSeconds = Math.min(
      totalLimit,
      Math.max(0, totalLimit - quizSecondsLeft)
    );

    const responses = assessmentQuiz.questions
      .filter((q) => quizResponses[q.id] !== undefined)
      .map((q) => {
        const selectedOptionIndex = quizResponses[q.id];
        return {
          questionId: q.id,
          questionText: q.question,
          selectedOptionIndex,
          selectedOptionLabel: q.options[selectedOptionIndex] || "",
        };
      });

    return {
      customQuizId: assessmentQuiz.id,
      quizName: assessmentQuiz.name,
      atsJobId: job.atsJobId,
      responses,
      startedAt: quizStartedAt || completedAt,
      completedAt,
      timeSpentSeconds,
      timedOut: quizTimedOut,
    };
  }

  async function handleFinalSubmit(event?: React.FormEvent<HTMLFormElement>) {
    if (event) event.preventDefault();
    setError("");

    // Guard against bypassing any mandatory step
    if (!validateBasicStep()) {
      setStepIndex(0);
      return;
    }

    if (screeningForm && !validateScreeningStep()) {
      const idx = steps.indexOf("screening");
      if (idx >= 0) setStepIndex(idx);
      return;
    }

    if (assessmentQuiz && !validateQuizStep()) {
      const idx = steps.indexOf("quiz");
      if (idx >= 0) setStepIndex(idx);
      return;
    }

    if (!resumeFile) return;

    try {
      setSubmitting(true);
      const response = await submitAtsApplication({
        atsJobId: job.atsJobId,
        jobSlug: job.slug,
        jobTitle: job.title,
        brand: job.brand,
        organization: job.organization,
        source: "teamax-careers-web",
        fullName: fullName.trim(),
        email: email.trim(),
        mobileNumber: mobileNumber.trim(),
        resumeFile,
        screeningSubmission: buildScreeningSubmission(),
        quizSubmission: buildQuizSubmission(),
      });

      setResult(response);
      onSuccess?.(response);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  // FINAL CONFIRMATION STATE
  if (result) {
    return (
      <div className="tm-apply-success" role="status" aria-live="polite">
        <h3>
          <CheckCircle2 size={20} />
          {result.isMockSubmission
            ? "Application Preview Completed"
            : "Application Submitted"}
        </h3>
        <p>{result.message}</p>
        <div className="tm-apply-ref">
          Ref ID: {result.applicationId} · Job: {result.atsJobId}
        </div>
        {(result.linkedFormId || result.linkedQuizId) && (
          <div className="tm-apply-linked-meta">
            {result.linkedFormId && (
              <span>Linked Screening Form: {result.linkedFormId}</span>
            )}
            {result.linkedQuizId && (
              <span>Linked Assessment Quiz: {result.linkedQuizId}</span>
            )}
          </div>
        )}
        {result.isMockSubmission && (
          <div className="tm-apply-demo-banner">
            <Info size={15} />
            <span>
              Static demo mode: connect the Ashoka Group ATS API endpoint
              (`NEXT_PUBLIC_ATS_API_URL`) to persist applications and evaluate
              quiz scores server-side.
            </span>
          </div>
        )}
      </div>
    );
  }

  const totalQuizMarks = assessmentQuiz
    ? assessmentQuiz.questions.reduce((acc, q) => acc + q.marks, 0)
    : 0;
  const answeredQuizCount = assessmentQuiz
    ? assessmentQuiz.questions.filter((q) => quizResponses[q.id] !== undefined)
      .length
    : 0;

  return (
    <div className="tm-apply-flow">
      {/* MULTI-STEP PROGRESS INDICATOR (only when job has assessments) */}
      {isMultiStep && (
        <ol className="tm-apply-stepper" aria-label="Application progress">
          {steps.map((stepId, idx) => {
            const isActive = idx === stepIndex;
            const isDone = idx < stepIndex;
            return (
              <li
                key={stepId}
                className={`tm-apply-step-item ${isActive ? "is-active" : ""} ${isDone ? "is-done" : ""
                  }`}
                aria-current={isActive ? "step" : undefined}
              >
                <span className="tm-apply-step-num">
                  {isDone ? <CheckCircle2 size={14} /> : idx + 1}
                </span>
                <span className="tm-apply-step-label">
                  {STEP_LABELS[stepId]}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {/* ================================================================
          STEP 1: BASIC INFORMATION
         ================================================================ */}
      {currentStep === "basic" && (
        <form
          className="tm-apply-form"
          onSubmit={(e) => {
            if (!isMultiStep) {
              handleFinalSubmit(e);
            } else {
              e.preventDefault();
              handleNextStep();
            }
          }}
          noValidate
        >
          <div className="tm-apply-field">
            <label htmlFor={`fullName-${job.id}`}>
              Full Name <span>*</span>
            </label>
            <input
              id={`fullName-${job.id}`}
              name="fullName"
              type="text"
              required
              autoComplete="name"
              placeholder="Enter your full name"
              className="tm-apply-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="tm-apply-field">
            <label htmlFor={`email-${job.id}`}>
              Email Address <span>*</span>
            </label>
            <input
              id={`email-${job.id}`}
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="e.g. name@example.com"
              className="tm-apply-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="tm-apply-field">
            <label htmlFor={`mobile-${job.id}`}>
              Mobile Number <span>*</span>
            </label>
            <input
              id={`mobile-${job.id}`}
              name="mobileNumber"
              type="tel"
              required
              autoComplete="tel"
              inputMode="tel"
              placeholder="e.g. +91 98765 43210"
              className="tm-apply-input"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
            />
          </div>

          <div className="tm-apply-field">
            <label htmlFor={`resume-${job.id}`}>
              Resume Upload <span>*</span>
            </label>
            <div
              className={`tm-upload-dropzone ${resumeFile ? "is-selected" : ""}`}
            >
              <input
                ref={fileInputRef}
                id={`resume-${job.id}`}
                name="resume"
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="tm-upload-input"
                onChange={handleFileChange}
                aria-label="Upload resume file"
              />
              <div className="tm-upload-title">
                {resumeFile ? (
                  <>
                    <FileText size={18} />
                    <span>{resumeFile.name}</span>
                  </>
                ) : (
                  <>
                    <Upload size={18} />
                    <span>Click to upload your resume</span>
                  </>
                )}
              </div>
              <div className="tm-upload-hint">
                {resumeFile
                  ? `${(resumeFile.size / 1024).toFixed(0)} KB · Click to replace`
                  : "PDF, DOC or DOCX (max 5 MB)"}
              </div>
            </div>
          </div>



          {error && (
            <div className="tm-apply-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="tm-careers-btn tm-careers-btn-primary"
            disabled={submitting}
            style={{ width: "100%", height: "48px" }}
          >
            {isMultiStep ? (
              <>
                Continue to {STEP_LABELS[steps[1]]}
                <ArrowRight size={16} />
              </>
            ) : submitting ? (
              "Submitting Application..."
            ) : (
              <>
                Submit Application
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
      )}

      {/* ================================================================
          STEP 2: SCREENING FORM (if assigned)
         ================================================================ */}
      {currentStep === "screening" && screeningForm && (
        <div className="tm-assessment-step">
          <div className="tm-assessment-header">
            <span className="tm-assessment-badge">
              <ClipboardList size={14} />
              Screening Form
            </span>
            <h3>{screeningForm.name}</h3>
            <p>{screeningForm.description}</p>
          </div>

          <div className="tm-screening-questions">
            {screeningForm.questions.map((q, qIdx) => {
              const value = screeningAnswers[q.id];
              return (
                <div key={q.id} className="tm-apply-field tm-question-block">
                  <label htmlFor={`sf-${job.id}-${q.id}`}>
                    {qIdx + 1}. {q.label}{" "}
                    {q.required ? <span>*</span> : null}
                  </label>

                  {q.type === "SHORT_ANSWER" && (
                    <input
                      id={`sf-${job.id}-${q.id}`}
                      type="text"
                      className="tm-apply-input"
                      placeholder={q.placeholder || "Enter your answer"}
                      value={typeof value === "string" ? value : ""}
                      onChange={(e) => {
                        setError("");
                        setScreeningAnswers((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }));
                      }}
                    />
                  )}

                  {q.type === "PARAGRAPH" && (
                    <textarea
                      id={`sf-${job.id}-${q.id}`}
                      rows={3}
                      className="tm-apply-textarea"
                      placeholder={q.placeholder || "Write your response"}
                      value={typeof value === "string" ? value : ""}
                      onChange={(e) => {
                        setError("");
                        setScreeningAnswers((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }));
                      }}
                    />
                  )}

                  {q.type === "DROPDOWN" && q.options && (
                    <select
                      id={`sf-${job.id}-${q.id}`}
                      className="tm-careers-select"
                      value={typeof value === "string" ? value : ""}
                      onChange={(e) => {
                        setError("");
                        setScreeningAnswers((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }));
                      }}
                    >
                      <option value="">Select an option</option>
                      {q.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {q.type === "MULTIPLE_CHOICE" && q.options && (
                    <div
                      className="tm-option-group"
                      role="radiogroup"
                      aria-label={q.label}
                    >
                      {q.options.map((opt) => {
                        const checked = value === opt;
                        return (
                          <label
                            key={opt}
                            className={`tm-option-card ${checked ? "is-checked" : ""
                              }`}
                          >
                            <input
                              type="radio"
                              name={`sf-${job.id}-${q.id}`}
                              value={opt}
                              checked={checked}
                              onChange={() => {
                                setError("");
                                setScreeningAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: opt,
                                }));
                              }}
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {q.type === "CHECKBOX" && q.options && (
                    <div
                      className="tm-option-group"
                      role="group"
                      aria-label={q.label}
                    >
                      {q.options.map((opt) => {
                        const checked =
                          Array.isArray(value) && value.includes(opt);
                        return (
                          <label
                            key={opt}
                            className={`tm-option-card ${checked ? "is-checked" : ""
                              }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleCheckbox(q.id, opt)}
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <div className="tm-apply-error" role="alert">
              {error}
            </div>
          )}

          <div className="tm-apply-nav-row">
            <button
              type="button"
              className="tm-careers-btn tm-careers-btn-ghost"
              onClick={handlePrevStep}
            >
              <ArrowLeft size={15} />
              Back
            </button>
            <button
              type="button"
              className="tm-careers-btn tm-careers-btn-primary"
              onClick={handleNextStep}
            >
              Continue to {STEP_LABELS[steps[stepIndex + 1]]}
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ================================================================
          STEP 3: MCQ ASSESSMENT QUIZ (if assigned)
         ================================================================ */}
      {currentStep === "quiz" && assessmentQuiz && (
        <div className="tm-assessment-step">
          <div className="tm-assessment-header">
            <span className="tm-assessment-badge">
              <FileCheck2 size={14} />
              Assessment Quiz
            </span>
            <h3>{assessmentQuiz.name}</h3>
            <p>{assessmentQuiz.description}</p>

            <div className="tm-quiz-rules-bar">
              <span>
                <FileCheck2 size={14} />
                {assessmentQuiz.questions.length} Questions · {totalQuizMarks}{" "}
                Marks
              </span>
              <span>
                <Clock size={14} />
                Time Limit: {Math.ceil(assessmentQuiz.timeLimitSeconds / 60)}{" "}
                min
              </span>
              {assessmentQuiz.negativeMarking.enabled && (
                <span>
                  <AlertTriangle size={14} />
                  Negative Marking: -
                  {assessmentQuiz.negativeMarking.deductionPerWrong ?? 0.25} per
                  wrong answer
                </span>
              )}
            </div>
          </div>

          {!quizStarted ? (
            <div className="tm-quiz-start-card">
              <p>
                Once you start, the{" "}
                <strong>
                  {Math.ceil(assessmentQuiz.timeLimitSeconds / 60)}-minute timer
                </strong>{" "}
                will begin. Answer all {assessmentQuiz.questions.length}{" "}
                multiple-choice questions to proceed. Your responses will be
                evaluated in Ashoka Group ATS.
              </p>
              <button
                type="button"
                className="tm-careers-btn tm-careers-btn-yellow"
                onClick={handleStartQuiz}
              >
                <Play size={15} />
                Start Assessment Quiz
              </button>
            </div>
          ) : (
            <>
              <div
                className={`tm-quiz-timer-strip ${quizSecondsLeft <= 60 ? "is-urgent" : ""
                  }`}
                role="timer"
                aria-live="polite"
              >
                <span>
                  Answered: <strong>{answeredQuizCount}</strong> /{" "}
                  {assessmentQuiz.questions.length}
                </span>
                <span className="tm-quiz-timer-clock">
                  <Clock size={15} />
                  {quizTimedOut
                    ? "Time Expired"
                    : `Time Left: ${formatTimer(quizSecondsLeft)}`}
                </span>
              </div>

              {quizTimedOut && (
                <div className="tm-apply-demo-banner">
                  <AlertTriangle size={15} />
                  <span>
                    Time is up — your selected answers have been locked. Click
                    Continue to review and submit your application.
                  </span>
                </div>
              )}

              <div className="tm-screening-questions">
                {assessmentQuiz.questions.map((q, qIdx) => {
                  const selectedIdx = quizResponses[q.id];
                  return (
                    <div key={q.id} className="tm-apply-field tm-question-block">
                      <div className="tm-quiz-q-head">
                        <label>
                          {qIdx + 1}. {q.question} <span>*</span>
                        </label>
                        <span className="tm-quiz-marks-pill">
                          {q.marks} {q.marks === 1 ? "mark" : "marks"}
                        </span>
                      </div>

                      <div
                        className="tm-option-group"
                        role="radiogroup"
                        aria-label={q.question}
                      >
                        {q.options.map((opt, optIdx) => {
                          const checked = selectedIdx === optIdx;
                          return (
                            <label
                              key={opt}
                              className={`tm-option-card ${checked ? "is-checked" : ""
                                } ${quizTimedOut ? "is-disabled" : ""}`}
                            >
                              <input
                                type="radio"
                                name={`qz-${job.id}-${q.id}`}
                                value={optIdx}
                                checked={checked}
                                disabled={quizTimedOut}
                                onChange={() => {
                                  if (quizTimedOut) return;
                                  setError("");
                                  setQuizResponses((prev) => ({
                                    ...prev,
                                    [q.id]: optIdx,
                                  }));
                                }}
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {error && (
            <div className="tm-apply-error" role="alert">
              {error}
            </div>
          )}

          <div className="tm-apply-nav-row">
            <button
              type="button"
              className="tm-careers-btn tm-careers-btn-ghost"
              onClick={handlePrevStep}
            >
              <ArrowLeft size={15} />
              Back
            </button>
            <button
              type="button"
              className="tm-careers-btn tm-careers-btn-primary"
              onClick={handleNextStep}
            >
              Continue to Review &amp; Submit
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ================================================================
          STEP 4: REVIEW & SUBMIT
         ================================================================ */}
      {currentStep === "review" && (
        <div className="tm-assessment-step">
          <div className="tm-assessment-header">
            <span className="tm-assessment-badge">
              <CheckCircle2 size={14} />
              Final Review
            </span>
            <h3>Review &amp; Submit Application</h3>
            <p>
              Please confirm your details and completed assessment steps for{" "}
              <strong>{job.title}</strong>.
            </p>
          </div>

          <div className="tm-review-cards">
            <div className="tm-review-card">
              <div className="tm-review-card-head">
                <h4>Basic Information</h4>
                <button
                  type="button"
                  className="tm-review-edit-link"
                  onClick={() => setStepIndex(0)}
                >
                  Edit
                </button>
              </div>
              <dl className="tm-review-dl">
                <div>
                  <dt>Full Name</dt>
                  <dd>{fullName}</dd>
                </div>
                <div>
                  <dt>Mobile Number</dt>
                  <dd>{mobileNumber}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{email}</dd>
                </div>
                <div>
                  <dt>Resume</dt>
                  <dd>{resumeFile?.name}</dd>
                </div>
              </dl>
            </div>

            {screeningForm && (
              <div className="tm-review-card">
                <div className="tm-review-card-head">
                  <h4>Screening Form · {screeningForm.name}</h4>
                  <button
                    type="button"
                    className="tm-review-edit-link"
                    onClick={() => setStepIndex(steps.indexOf("screening"))}
                  >
                    Edit
                  </button>
                </div>
                <p className="tm-review-status">
                  <CheckCircle2 size={15} />
                  Completed ({screeningForm.questions.length} of{" "}
                  {screeningForm.questions.length} questions answered)
                </p>
              </div>
            )}

            {assessmentQuiz && (
              <div className="tm-review-card">
                <div className="tm-review-card-head">
                  <h4>Assessment Quiz · {assessmentQuiz.name}</h4>
                  {!quizTimedOut && (
                    <button
                      type="button"
                      className="tm-review-edit-link"
                      onClick={() => setStepIndex(steps.indexOf("quiz"))}
                    >
                      Review
                    </button>
                  )}
                </div>
                <p className="tm-review-status">
                  <CheckCircle2 size={15} />
                  {quizTimedOut ? "Submitted on Timeout" : "Completed"} (
                  {answeredQuizCount} of {assessmentQuiz.questions.length}{" "}
                  answered · Time used:{" "}
                  {formatTimer(
                    assessmentQuiz.timeLimitSeconds - quizSecondsLeft
                  )}
                  )
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="tm-apply-error" role="alert">
              {error}
            </div>
          )}

          <div className="tm-apply-nav-row">
            <button
              type="button"
              className="tm-careers-btn tm-careers-btn-ghost"
              onClick={handlePrevStep}
              disabled={submitting}
            >
              <ArrowLeft size={15} />
              Back
            </button>
            <button
              type="button"
              className="tm-careers-btn tm-careers-btn-primary"
              disabled={submitting}
              onClick={() => handleFinalSubmit()}
            >
              {submitting ? "Submitting..." : "Submit Application"}
              {!submitting && <ArrowRight size={15} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
