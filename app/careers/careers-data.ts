/**
 * Ashoka Group ATS — Career Page Data & Integration Adapter
 *
 * Structured to stay 100% compatible with the existing Ashoka Group ATS:
 * - Job fields: `customFormId`, `customQuizId`
 * - Screening Form question types: SHORT_ANSWER, PARAGRAPH, MULTIPLE_CHOICE, CHECKBOX, DROPDOWN
 * - MCQ Assessment Quiz config: timeLimitSeconds, negativeMarking, marks (never exposes correct answers to public frontend)
 *
 * IMPORTANT INTEGRATION NOTE:
 * Currently uses static mock data for UI demonstration because no live Ashoka Group ATS
 * backend endpoints are wired in this frontend repo yet. When `NEXT_PUBLIC_ATS_API_URL`
 * is configured, `submitAtsApplication` sends the full linked multipart/form-data payload
 * (candidate info + resume + screening answers + quiz responses) directly to the ATS API.
 */

export type EmploymentType = "Full-time" | "Part-time" | "Contract" | "Internship";
export type WorkMode = "On-site" | "Hybrid" | "Remote";

export type ScreeningQuestionType =
  | "SHORT_ANSWER"
  | "PARAGRAPH"
  | "MULTIPLE_CHOICE"
  | "CHECKBOX"
  | "DROPDOWN";

export interface AtsScreeningQuestion {
  id: string;
  type: ScreeningQuestionType;
  label: string;
  required: boolean;
  placeholder?: string;
  options?: string[];
}

export interface AtsScreeningForm {
  id: string;
  name: string;
  description: string;
  questions: AtsScreeningQuestion[];
}

/**
 * Public-safe MCQ question shape.
 * Intentionally omits `correctOptionIndex` / answer keys so answers are never exposed on the client.
 */
export interface AtsQuizQuestion {
  id: string;
  question: string;
  options: string[];
  marks: number;
}

export interface AtsAssessmentQuiz {
  id: string;
  name: string;
  description: string;
  timeLimitSeconds: number;
  negativeMarking: {
    enabled: boolean;
    deductionPerWrong?: number;
  };
  questions: AtsQuizQuestion[];
}

export interface AtsJob {
  id: string;
  atsJobId: string;
  slug: string;
  brand: "TeaMax Cafe";
  organization: "Ashoka Group";
  title: string;
  department: string;
  location: string;
  city: string;
  state: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experience: string;
  salary?: string;
  postedAt: string;
  status: "open" | "closed";
  summary: string;
  description: string;
  responsibilities: string[];
  requiredSkills: string[];
  benefits: string[];
  /** Indicates candidate resume is parsed & evaluated via Ashoka Group ATS AI screening */
  aiScreeningEnabled: boolean;
  /** Ashoka Group ATS assigned Screening Form ID (independent of quiz) */
  customFormId?: string | null;
  /** Ashoka Group ATS assigned MCQ Assessment Quiz ID (independent of form) */
  customQuizId?: string | null;
  /** Inline screening form returned by live ATS public API */
  screeningForm?: AtsScreeningForm | null;
  /** Inline public-safe MCQ quiz returned by live ATS public API */
  assessmentQuiz?: AtsAssessmentQuiz | null;
}

export interface AtsScreeningAnswer {
  questionId: string;
  questionLabel: string;
  questionType: ScreeningQuestionType;
  answer: string | string[];
}

export interface AtsScreeningSubmission {
  customFormId: string;
  formName: string;
  atsJobId: string;
  answers: AtsScreeningAnswer[];
  completedAt: string;
}

export interface AtsQuizResponse {
  questionId: string;
  questionText: string;
  selectedOptionIndex: number;
  selectedOptionLabel: string;
}

export interface AtsQuizSubmission {
  customQuizId: string;
  quizName: string;
  atsJobId: string;
  responses: AtsQuizResponse[];
  startedAt: string;
  completedAt: string;
  timeSpentSeconds: number;
  timedOut: boolean;
}

export interface AtsApplicationPayload {
  atsJobId: string;
  jobSlug: string;
  jobTitle: string;
  brand: "TeaMax Cafe";
  organization: "Ashoka Group";
  source: "teamax-careers-web";
  fullName: string;
  mobileNumber: string;
  resumeFile: File;
  screeningSubmission?: AtsScreeningSubmission;
  quizSubmission?: AtsQuizSubmission;
}

export interface AtsApplicationResult {
  success: boolean;
  isMockSubmission: boolean;
  applicationId: string;
  atsJobId: string;
  linkedFormId?: string | null;
  linkedQuizId?: string | null;
  message: string;
}

export const ATS_API_BASE_URL = process.env.NEXT_PUBLIC_ATS_API_URL || "";

/**
 * Static demo lookup tables mapping Ashoka Group ATS assessment IDs
 * (`customFormId`, `customQuizId`) to their full candidate-facing definitions.
 * In production, these will be fetched from the Ashoka Group ATS API by ID.
 */
export const MOCK_ATS_SCREENING_FORMS: Record<string, AtsScreeningForm> = {
  "ats-form-ops-01": {
    id: "ats-form-ops-01",
    name: "Cafe & Store Operations Questionnaire",
    description:
      "Role-specific screening questionnaire covering guest experience, food quality handling, and daily store operations.",
    questions: [
      {
        id: "q-ops-1",
        type: "SHORT_ANSWER",
        label: "Which city or area are you currently based in, and how soon can you join?",
        required: true,
        placeholder: "e.g. Hyderabad, Immediate / 15 days notice",
      },
      {
        id: "q-ops-2",
        type: "PARAGRAPH",
        label: "How would you handle a customer complaint about food quality?",
        required: true,
        placeholder: "Briefly describe the steps you would take to resolve the issue...",
      },
      {
        id: "q-ops-3",
        type: "MULTIPLE_CHOICE",
        label: "Are you comfortable working rotational retail shifts, including weekends?",
        required: true,
        options: [
          "Yes, comfortable with rotational shifts and weekends",
          "Prefer daytime shifts only",
          "Need flexible scheduling",
        ],
      },
      {
        id: "q-ops-4",
        type: "CHECKBOX",
        label: "Which cafe operations tools or areas have you handled previously?",
        required: true,
        options: [
          "POS Billing & Cash Reconciliation",
          "Inventory & Stock Management",
          "Staff Scheduling & Training",
          "FSSAI Hygiene & Kitchen Audits",
        ],
      },
      {
        id: "q-ops-5",
        type: "DROPDOWN",
        label: "Preferred store format to manage",
        required: true,
        options: [
          "TeaMax Express Kiosk",
          "TeaMax Standard Cafe",
          "TeaMax Flagship Lounge",
          "Open to any format",
        ],
      },
    ],
  },
};

export const MOCK_ATS_ASSESSMENT_QUIZZES: Record<string, AtsAssessmentQuiz> = {
  "ats-quiz-hygiene-01": {
    id: "ats-quiz-hygiene-01",
    name: "TeaMax Cafe Operations & Hygiene Quiz",
    description:
      "Timed multiple-choice assessment evaluating food hygiene practices, safety compliance, and cafe operations knowledge.",
    timeLimitSeconds: 300, // 5 minutes
    negativeMarking: {
      enabled: true,
      deductionPerWrong: 0.25,
    },
    questions: [
      {
        id: "qz-hyg-1",
        question: "Which practice is important for maintaining food hygiene?",
        options: [
          "Washing hands thoroughly before handling ingredients and after breaks",
          "Reusing the same cleaning cloth for counters and utensils",
          "Leaving milk at room temperature for quick access all day",
          "Storing raw and ready-to-eat items in the same open tray",
        ],
        marks: 2,
      },
      {
        id: "qz-hyg-2",
        question: "What does the FIFO method in cafe inventory management stand for?",
        options: [
          "First In, First Out — use older stock before newer stock",
          "Fast Inventory, Fast Orders — keep extra stock on counters",
          "Final Inspection For Outlets — weekly store audit",
          "Fresh Ingredients For Opening — morning-only prep",
        ],
        marks: 2,
      },
      {
        id: "qz-hyg-3",
        question: "When a guest reports that their tea tastes lukewarm, what is the best immediate action?",
        options: [
          "Apologize politely and prepare a fresh hot cup right away",
          "Ask the guest to wait until the rush hour ends",
          "Explain that the batch was brewed 20 minutes ago",
          "Offer a discount without replacing the beverage",
        ],
        marks: 2,
      },
      {
        id: "qz-hyg-4",
        question: "How should cold-chain items such as milk and ice cream bases be stored?",
        options: [
          "At recommended chilled/frozen temperatures with lids sealed and dated",
          "In open containers near the beverage counter",
          "Mixed with dry spices to save shelf space",
          "Defrosted and refrozen repeatedly between shifts",
        ],
        marks: 2,
      },
    ],
  },
};

export function getJobScreeningForm(job: AtsJob): AtsScreeningForm | null {
  if (job.screeningForm) return job.screeningForm;
  if (!job.customFormId) return null;
  return MOCK_ATS_SCREENING_FORMS[job.customFormId] || null;
}

export function getJobAssessmentQuiz(job: AtsJob): AtsAssessmentQuiz | null {
  if (job.assessmentQuiz) return job.assessmentQuiz;
  if (!job.customQuizId) return null;
  return MOCK_ATS_ASSESSMENT_QUIZZES[job.customQuizId] || null;
}

export type ApplicationStepId = "basic" | "screening" | "quiz" | "review";

/**
 * Computes the ordered application steps for a job based on its assigned ATS assessments.
 * - Neither assigned: ["basic"] (retains simple 1-step apply flow)
 * - Only Screening Form: ["basic", "screening", "review"]
 * - Only MCQ Quiz: ["basic", "quiz", "review"]
 * - Both assigned: ["basic", "screening", "quiz", "review"]
 */
export function getApplicationStepsForJob(job: AtsJob): ApplicationStepId[] {
  const hasForm = Boolean(getJobScreeningForm(job));
  const hasQuiz = Boolean(getJobAssessmentQuiz(job));

  if (!hasForm && !hasQuiz) {
    return ["basic"];
  }

  const steps: ApplicationStepId[] = ["basic"];
  if (hasForm) steps.push("screening");
  if (hasQuiz) steps.push("quiz");
  steps.push("review");
  return steps;
}

export const MOCK_CAREER_JOBS: AtsJob[] = [
  {
    id: "job-101",
    atsJobId: "TMX-ATS-2026-101",
    slug: "store-manager-hyderabad",
    brand: "TeaMax Cafe",
    organization: "Ashoka Group",
    title: "Store Manager – TeaMax Café",
    department: "Cafe Operations",
    location: "Hyderabad, Telangana",
    city: "Hyderabad",
    state: "Telangana",
    workMode: "On-site",
    employmentType: "Full-time",
    experience: "2–4 Years",
    salary: "₹28,000 – ₹38,000 / month",
    postedAt: "2026-12-10",
    status: "open",
    summary:
      "Lead daily café operations, uphold TeaMax beverage and hygiene standards, and mentor a high-energy store team in Hyderabad.",
    description:
      "As a Store Manager at TeaMax Café, you will own the complete guest experience and day-to-day operational excellence of a busy flagship outlet. Working closely with Ashoka Group's F&B operations leadership, you will drive consistent product quality, inventory discipline, staff scheduling, and warm neighborhood hospitality.",
    responsibilities: [
      "Oversee daily opening, shift handovers, cash reconciliation, and closing checklists.",
      "Ensure every tea, coffee, shake, and snack meets TeaMax recipe and FSSAI hygiene standards.",
      "Train, schedule, and motivate baristas and café associates to maintain fast, friendly service.",
      "Manage store inventory, supplier indents, and wastage control using the TeaMax POS system.",
      "Track daily sales targets, resolve guest feedback promptly, and support local store promotions.",
    ],
    requiredSkills: [
      "2+ years of hands-on experience in QSR, café, or hospitality store management",
      "Strong team leadership, shift planning, and customer service skills",
      "Working knowledge of POS billing, inventory reconciliation, and food safety norms",
      "Clear communication in English, Hindi, and/or Telugu",
      "Comfortable working flexible retail shifts including weekends",
    ],
    benefits: [
      "Structured career growth across Ashoka Group's expanding F&B network",
      "Performance-linked monthly store incentives",
      "On-duty meals and signature beverages",
      "Comprehensive leadership & operations training",
    ],
    aiScreeningEnabled: true,
    customFormId: "ats-form-ops-01",
    customQuizId: "ats-quiz-hygiene-01",
  },
  {
    id: "job-102",
    atsJobId: "TMX-ATS-2026-102",
    slug: "franchise-development-executive",
    brand: "TeaMax Cafe",
    organization: "Ashoka Group",
    title: "Franchise Development Executive",
    department: "Franchise & Business Development",
    location: "Hyderabad, Telangana",
    city: "Hyderabad",
    state: "Telangana",
    workMode: "Hybrid",
    employmentType: "Full-time",
    experience: "1–3 Years",
    salary: "₹3.6 – ₹5.4 LPA + Incentives",
    postedAt: "2026-12-14",
    status: "open",
    summary:
      "Guide aspiring entrepreneurs across India through TeaMax Cafe's zero-royalty franchise model from first enquiry to store onboarding.",
    description:
      "TeaMax Café is one of India's fastest-growing 3-in-1 café franchise networks under the Ashoka Group. As a Franchise Development Executive at our Hyderabad headquarters, you will engage inbound franchise leads, conduct discovery calls and discovery meetings, explain investment and ROI structures transparently, and coordinate smoothly with our setup and onboarding teams.",
    responsibilities: [
      "Connect with inbound franchise enquiries across pan-India markets via calls, video meetings, and office visits.",
      "Present TeaMax Café's Express, Café, and Lounge franchise models with clarity and accuracy.",
      "Evaluate prospective franchise locations, partner readiness, and investment alignment.",
      "Maintain accurate lead pipelines and follow-up milestones in the CRM.",
      "Coordinate with legal, design, and project onboarding teams to ensure smooth partner launches.",
    ],
    requiredSkills: [
      "1–3 years of experience in B2B sales, franchise consulting, or business development",
      "Confident presentation, consultative selling, and negotiation skills",
      "Proficiency in English and Hindi (additional regional languages are a plus)",
      "Hands-on familiarity with CRM tools and pipeline tracking",
      "Self-driven mindset with strong follow-through",
    ],
    benefits: [
      "Attractive performance incentives on franchise closures",
      "Hybrid work flexibility with our Kompally, Hyderabad corporate team",
      "Direct exposure to national F&B brand expansion",
      "Mentorship from senior Ashoka Group business leaders",
    ],
    aiScreeningEnabled: true,
    customFormId: null,
    customQuizId: null,
  },
  {
    id: "job-103",
    atsJobId: "TMX-ATS-2026-103",
    slug: "barista-cafe-associate-bengaluru",
    brand: "TeaMax Cafe",
    organization: "Ashoka Group",
    title: "Barista & Café Associate",
    department: "Hospitality & Beverage Craft",
    location: "Bengaluru, Karnataka",
    city: "Bengaluru",
    state: "Karnataka",
    workMode: "On-site",
    employmentType: "Full-time",
    experience: "0–2 Years",
    salary: "₹18,000 – ₹24,000 / month",
    postedAt: "2026-12-17",
    status: "open",
    summary:
      "Craft signature TeaMax chai, coffee, shakes, and quick bites while creating a warm, welcoming space for everyday guests.",
    description:
      "If you love great tea, coffee, and making people feel at home, this role is for you. As a Barista & Café Associate at TeaMax Café in Bengaluru, you will prepare our signature beverages and snacks following our chef-less standardized recipes, keep the counter spotless, and deliver fast, friendly hospitality to every guest.",
    responsibilities: [
      "Prepare signature teas, coffees, fresh juices, thick shakes, and café snacks to standardized recipes.",
      "Greet guests warmly, take POS orders accurately, and recommend popular combos.",
      "Maintain high cleanliness and hygiene across the beverage bar, seating area, and equipment.",
      "Assist the Store Manager with stock checks, replenishment, and shift readiness.",
      "Collaborate with teammates during peak hours to keep wait times low.",
    ],
    requiredSkills: [
      "0–2 years of experience in a café, QSR, or hospitality setting (freshers with passion are welcome)",
      "Friendly, energetic attitude and genuine interest in customer service",
      "Ability to follow standardized recipes and hygiene checklists consistently",
      "Basic comfort with billing/POS screens",
      "Team player willing to learn and grow into Shift Supervisor or Store Manager roles",
    ],
    benefits: [
      "Full hands-on training in TeaMax beverage craft — no prior culinary degree needed",
      "Fast-track progression to Shift Lead and Store Manager",
      "On-duty refreshments and team meals",
      "Supportive, people-first café culture",
    ],
    aiScreeningEnabled: true,
    customFormId: null,
    customQuizId: "ats-quiz-hygiene-01",
  },
];

export function getAtsJobs(): AtsJob[] {
  return MOCK_CAREER_JOBS.filter((job) => job.status === "open");
}

export async function fetchLiveAtsJobs(): Promise<AtsJob[] | null> {
  if (!ATS_API_BASE_URL) return null;
  try {
    const res = await fetch(
      `${ATS_API_BASE_URL.replace(/\/+$/, "")}/jobs?brand=teamax`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data?.jobs)) {
      return data.jobs as AtsJob[];
    }
    return null;
  } catch {
    return null;
  }
}

export function getAtsJobBySlug(slug: string): AtsJob | undefined {
  const normalized = slug.trim().toLowerCase();
  return MOCK_CAREER_JOBS.find(
    (job) => job.slug.toLowerCase() === normalized && job.status === "open"
  );
}

/**
 * Submits a candidate application (including linked screening answers & quiz responses)
 * to Ashoka Group ATS.
 *
 * - When `NEXT_PUBLIC_ATS_API_URL` is configured: sends `multipart/form-data` to `/applications`.
 * - When unconfigured (current demo mode): returns a clearly marked mock submission result
 *   without pretending data was persisted to a live ATS database.
 */
export async function submitAtsApplication(
  payload: AtsApplicationPayload
): Promise<AtsApplicationResult> {
  if (ATS_API_BASE_URL) {
    const formData = new FormData();
    formData.append("atsJobId", payload.atsJobId);
    formData.append("jobSlug", payload.jobSlug);
    formData.append("jobTitle", payload.jobTitle);
    formData.append("brand", payload.brand);
    formData.append("organization", payload.organization);
    formData.append("source", payload.source);
    formData.append("fullName", payload.fullName.trim());
    formData.append("mobileNumber", payload.mobileNumber.trim());
    formData.append("resume", payload.resumeFile, payload.resumeFile.name);

    if (payload.screeningSubmission) {
      formData.append(
        "screeningSubmission",
        JSON.stringify(payload.screeningSubmission)
      );
    }

    if (payload.quizSubmission) {
      formData.append("quizSubmission", JSON.stringify(payload.quizSubmission));
    }

    const res = await fetch(`${ATS_API_BASE_URL.replace(/\/+$/, "")}/applications`, {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({}));
      throw new Error(
        errorBody?.message || "Could not submit your application. Please try again."
      );
    }

    const data = await res.json();
    return {
      ...data,
      isMockSubmission: false,
    } as AtsApplicationResult;
  }

  // Static demo mode — clearly flagged as mock so we never pretend it saved to live ATS
  await new Promise((resolve) => setTimeout(resolve, 600));

  const randomSuffix = Math.floor(10000 + Math.random() * 90000);

  return {
    success: true,
    isMockSubmission: true,
    applicationId: `DEMO-ATS-${randomSuffix}`,
    atsJobId: payload.atsJobId,
    linkedFormId: payload.screeningSubmission?.customFormId ?? null,
    linkedQuizId: payload.quizSubmission?.customQuizId ?? null,
    message:
      "Demo preview completed: your application and assessment responses were validated and structured for Ashoka Group ATS. (Static demo mode — live ATS API endpoint is not connected yet.)",
  };
}
