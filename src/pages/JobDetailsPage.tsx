import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  Loader2,
  MapPin,
  Send,
  Upload,
  X,
} from "lucide-react";
import api from "../api/axios";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { fetchCurrentUser } from "../store/slices/authSlice";
import type {
  Application,
  ApplicationStatus,
  ExperienceLevel,
  Job,
  JobResponse,
  JobType,
} from "../types";

const JOB_TYPE_LABELS: Record<JobType, string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  contract: "Contract",
  internship: "Internship",
  remote: "Remote",
};

const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  entry: "Entry Level",
  mid: "Mid Level",
  senior: "Senior",
  lead: "Lead",
};

const STATUS_BADGE_STYLES: Record<
  ApplicationStatus,
  { label: string; classes: string }
> = {
  applied: {
    label: "Applied",
    classes: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  },
  shortlisted: {
    label: "Shortlisted",
    classes: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  interview: {
    label: "Interview",
    classes: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  rejected: {
    label: "Rejected",
    classes: "bg-red-50 text-red-700 ring-red-200",
  },
  hired: {
    label: "Hired",
    classes: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
};

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx"];
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

interface JobFetchState {
  key: string;
  job: Job | null;
  error: string;
  notFound: boolean;
}

interface AppsFetchState {
  key: string;
  applications: Application[];
  error: string;
}

interface ApplyResponse {
  success: boolean;
  message?: string;
  application: Application;
}

interface MyApplicationsResponse {
  success: boolean;
  count?: number;
  applications: Application[];
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const formatSalary = (salaryMin?: number, salaryMax?: number): string => {
  const hasMin = typeof salaryMin === "number" && salaryMin > 0;
  const hasMax = typeof salaryMax === "number" && salaryMax > 0;

  if (hasMin && hasMax) {
    return `${currencyFormatter.format(salaryMin)} - ${currencyFormatter.format(salaryMax)}`;
  }
  if (hasMin) return `From ${currencyFormatter.format(salaryMin)}`;
  if (hasMax) return `Up to ${currencyFormatter.format(salaryMax)}`;
  return "Not disclosed";
};

const formatDate = (dateString?: string): string => {
  if (!dateString) return "Recently";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Recently";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (isAxiosError<{ message?: string }>(err)) {
    return err.response?.data?.message || err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
};

const getCompanyInfo = (company: Job["company"]) =>
  typeof company === "object" && company !== null ? company : null;

const getEmployerId = (employer: Job["employer"]): string =>
  typeof employer === "string" ? employer : employer?._id || "";

const getApplicationJobId = (job: Application["job"]): string =>
  typeof job === "string" ? job : job?._id || "";

const getSafeWebsiteHref = (url?: string): string | null => {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z\d+\-.]*:/i.test(trimmed)) return null;
  return `https://${trimmed}`;
};

const validateResumeFile = (file: File): string => {
  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  const hasValidMime = !file.type || ALLOWED_MIME_TYPES.has(file.type);

  if (!hasValidExt || !hasValidMime) {
    return "Only PDF, DOC, and DOCX resume files are allowed.";
  }
  if (file.size > MAX_RESUME_BYTES) {
    return "Resume file size must be 5 MB or less.";
  }
  return "";
};

function JobDetailsSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-4 w-28 animate-pulse rounded bg-gray-200" />
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="animate-pulse rounded-2xl border border-gray-200 bg-white p-6">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-xl bg-gray-200" />
              <div className="flex-1 space-y-2">
                <div className="h-6 w-2/3 rounded bg-gray-200" />
                <div className="h-4 w-1/3 rounded bg-gray-100" />
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <div className="h-6 w-24 rounded-full bg-gray-100" />
              <div className="h-6 w-24 rounded-full bg-gray-100" />
              <div className="h-6 w-32 rounded-full bg-gray-100" />
            </div>
          </div>
          <div className="animate-pulse space-y-3 rounded-2xl border border-gray-200 bg-white p-6">
            <div className="h-5 w-40 rounded bg-gray-200" />
            <div className="h-4 w-full rounded bg-gray-100" />
            <div className="h-4 w-11/12 rounded bg-gray-100" />
            <div className="h-4 w-4/5 rounded bg-gray-100" />
          </div>
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-gray-200 bg-white p-6" />
      </div>
    </div>
  );
}

function JobDetailsContent({ jobId }: { jobId: string }) {
  const dispatch = useAppDispatch();
  const { user, loading: authLoading } = useAppSelector((state) => state.auth);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [jobReloadKey, setJobReloadKey] = useState(0);
  const [appsReloadKey, setAppsReloadKey] = useState(0);

  const [jobState, setJobState] = useState<JobFetchState>({
    key: "",
    job: null,
    error: "",
    notFound: false,
  });

  const [appsState, setAppsState] = useState<AppsFetchState>({
    key: "",
    applications: [],
    error: "",
  });

  const [submittedApplication, setSubmittedApplication] =
    useState<Application | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [coverNote, setCoverNote] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const isSeeker = user?.role === "seeker";
  const seekerId = isSeeker ? user?._id || "" : "";

  const jobRequestKey = `${jobId}|${jobReloadKey}`;
  const jobLoading = Boolean(jobId) && jobState.key !== jobRequestKey;
  const job = jobLoading ? null : jobState.job;
  const jobError = jobLoading ? "" : jobState.error;
  const jobNotFound = !jobLoading && jobState.notFound;

  const appsRequestKey = seekerId && jobId ? `${seekerId}|${appsReloadKey}` : "";
  const shouldCheckApplications = Boolean(seekerId && jobId);
  const appsLoading =
    shouldCheckApplications && appsState.key !== appsRequestKey;
  const appsError =
    shouldCheckApplications && !appsLoading ? appsState.error : "";
  const existingFromServer =
    shouldCheckApplications && !appsLoading
      ? appsState.applications.find(
          (app) => getApplicationJobId(app.job) === jobId
        ) || null
      : null;

  const activeApplication = submittedApplication || existingFromServer;

  // Fetch job details
  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;

    api
      .get<JobResponse>(`/jobs/${jobId}`)
      .then(({ data }) => {
        if (cancelled) return;
        setJobState({
          key: jobRequestKey,
          job: data.job,
          error: "",
          notFound: false,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        const status = isAxiosError(err) ? err.response?.status : undefined;
        setJobState({
          key: jobRequestKey,
          job: null,
          error: getErrorMessage(
            err,
            "Failed to load job details. Please try again."
          ),
          notFound: status === 404,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [jobId, jobRequestKey]);

  // Check whether the logged-in seeker has already applied
  useEffect(() => {
    if (!shouldCheckApplications || !appsRequestKey) return;
    let cancelled = false;

    api
      .get<MyApplicationsResponse>("/applications/me")
      .then(({ data }) => {
        if (cancelled) return;
        setAppsState({
          key: appsRequestKey,
          applications: Array.isArray(data.applications)
            ? data.applications
            : [],
          error: "",
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setAppsState({
          key: appsRequestKey,
          applications: [],
          error: getErrorMessage(
            err,
            "Could not verify existing application status."
          ),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [shouldCheckApplications, appsRequestKey]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateResumeFile(file);
    if (validationError) {
      setFormError(validationError);
      setSelectedFile(null);
      e.target.value = "";
      return;
    }

    setFormError("");
    setSelectedFile(file);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setFormError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleApplySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!job || submitting) return;

    if (!selectedFile && !user?.resumeUrl) {
      setFormError(
        "Please upload a resume (PDF, DOC, or DOCX) or add one in your profile before applying."
      );
      return;
    }

    setFormError("");
    setSubmitting(true);

    try {
      const formData = new FormData();
      if (selectedFile) {
        formData.append("resume", selectedFile);
      }
      const trimmedNote = coverNote.trim();
      if (trimmedNote) {
        formData.append("coverNote", trimmedNote);
      }

      // Leave Content-Type unset so the browser attaches the multipart boundary.
      const { data } = await api.post<ApplyResponse>(
        `/applications/${job._id}`,
        formData
      );

      setSubmittedApplication(data.application);
      setSelectedFile(null);
      setCoverNote("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      // Sync newly auto-saved resumeUrl into Redux if the seeker had none on profile.
      if (selectedFile && !user?.resumeUrl) {
        void dispatch(fetchCurrentUser());
      }
    } catch (err) {
      setFormError(
        getErrorMessage(err, "Failed to submit application. Please try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (jobLoading) {
    return <JobDetailsSkeleton />;
  }

  if (!jobId || jobError || !job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <AlertCircle
            className={`mx-auto h-10 w-10 ${
              jobNotFound || !jobId ? "text-gray-400" : "text-red-500"
            }`}
          />
          <h1 className="mt-4 text-2xl font-bold text-gray-900">
            {jobNotFound || !jobId ? "Job not found" : "Unable to load job"}
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {jobNotFound || !jobId
              ? "This job posting may have been removed or the link is invalid."
              : jobError}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Jobs
            </Link>
            {!jobNotFound && jobId && (
              <button
                type="button"
                onClick={() => setJobReloadKey((k) => k + 1)}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Try Again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const company = getCompanyInfo(job.company);
  const websiteHref = getSafeWebsiteHref(company?.website);
  const isJobOwner =
    user?.role === "employer" && getEmployerId(job.employer) === user._id;
  const seekerSkillSet = new Set(
    isSeeker ? (user?.skills || []).map((s) => s.trim().toLowerCase()) : []
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 transition hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to all jobs
      </Link>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Main Job Details Column */}
        <div className="space-y-6 lg:col-span-2">
          {/* Header Card */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                  {company?.logoUrl && !logoError ? (
                    <img
                      src={company.logoUrl}
                      alt={company.name}
                      onError={() => setLogoError(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Building2 className="h-6 w-6 text-gray-400" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                      {job.title}
                    </h1>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                        job.status === "open"
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : "bg-red-50 text-red-700 ring-red-200"
                      }`}
                    >
                      {job.status === "open" ? "Open" : "Closed"}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-600">
                    <span className="font-medium text-gray-800">
                      {company?.name || "Company"}
                    </span>
                    {company?.industry && (
                      <>
                        <span className="text-gray-300">•</span>
                        <span>{company.industry}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Key Job Meta */}
            <div className="mt-6 grid grid-cols-1 gap-3 border-t border-gray-100 pt-5 sm:grid-cols-2">
              <div className="flex items-center gap-2.5 text-sm text-gray-700">
                <MapPin className="h-4 w-4 shrink-0 text-gray-400" />
                <span>{job.location}</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-gray-700">
                <Briefcase className="h-4 w-4 shrink-0 text-gray-400" />
                <span>{JOB_TYPE_LABELS[job.jobType] || job.jobType}</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-gray-700">
                <Layers className="h-4 w-4 shrink-0 text-gray-400" />
                <span>
                  {EXPERIENCE_LABELS[job.experienceLevel] ||
                    job.experienceLevel}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-sm font-medium text-gray-900">
                <Banknote className="h-4 w-4 shrink-0 text-indigo-500" />
                <span>{formatSalary(job.salaryMin, job.salaryMax)}</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-gray-600 sm:col-span-2">
                <Clock className="h-4 w-4 shrink-0 text-gray-400" />
                <span>Posted on {formatDate(job.createdAt)}</span>
              </div>
            </div>
          </section>

          {/* Description */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              Job Description
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700">
              {job.description}
            </p>
          </section>

          {/* Requirements */}
          {job.requirements && job.requirements.length > 0 && (
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">
                Requirements
              </h2>
              <ul className="mt-3 space-y-2.5">
                {job.requirements.map((item, idx) => (
                  <li
                    key={`${item}-${idx}`}
                    className="flex items-start gap-2.5 text-sm text-gray-700"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Skills */}
          {job.skills && job.skills.length > 0 && (
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-gray-900">
                  Required Skills
                </h2>
                {isSeeker && seekerSkillSet.size > 0 && (
                  <span className="text-xs font-medium text-indigo-700">
                    Highlighted badges match your profile
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {job.skills.map((skill, idx) => {
                  const isMatched = seekerSkillSet.has(
                    skill.trim().toLowerCase()
                  );
                  return (
                    <span
                      key={`${skill}-${idx}`}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium ${
                        isMatched
                          ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {isMatched && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {skill}
                    </span>
                  );
                })}
              </div>
            </section>
          )}

          {/* About Company */}
          {company && (
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">
                About {company.name}
              </h2>
              {company.description ? (
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700">
                  {company.description}
                </p>
              ) : (
                <p className="mt-2 text-sm text-gray-500">
                  No company overview provided yet.
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-gray-100 pt-4 text-sm text-gray-600">
                {company.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-gray-400" />
                    {company.location}
                  </span>
                )}
                {company.industry && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-4 w-4 text-gray-400" />
                    {company.industry}
                  </span>
                )}
                {websiteHref && (
                  <a
                    href={websiteHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
                  >
                    <Globe className="h-4 w-4" />
                    Visit website
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Apply Sidebar */}
        <aside className="lg:col-span-1">
          <div className="sticky top-24 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            {job.status === "closed" ? (
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <h2 className="mt-3 text-lg font-semibold text-gray-900">
                  Applications Closed
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  This role is no longer accepting new applications.
                </p>
                {activeApplication && (
                  <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-3 text-left text-xs text-gray-700">
                    <p className="font-semibold text-gray-900">
                      Your application status:{" "}
                      {STATUS_BADGE_STYLES[activeApplication.status]?.label ||
                        activeApplication.status}
                    </p>
                    <Link
                      to="/seeker/applications"
                      className="mt-2 inline-block font-semibold text-indigo-600 hover:underline"
                    >
                      View in My Applications
                    </Link>
                  </div>
                )}
              </div>
            ) : authLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-gray-500">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                Checking your account...
              </div>
            ) : !user ? (
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Interested in this role?
                </h2>
                <p className="mt-1.5 text-sm text-gray-600">
                  Sign in with a job seeker account to apply using your saved
                  resume or upload a tailored copy.
                </p>
                <div className="mt-5 space-y-2.5">
                  <Link
                    to="/login"
                    className="inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Sign In to Apply
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex w-full items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    Create Free Account
                  </Link>
                </div>
              </div>
            ) : user.role === "employer" ? (
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {isJobOwner ? "Your Job Posting" : "Employer Account"}
                </h2>
                <p className="mt-1.5 text-sm text-gray-600">
                  {isJobOwner
                    ? "You posted this position. Manage applicants or update its status from your employer dashboard."
                    : "Only job seeker accounts can submit applications to job postings."}
                </p>
                <Link
                  to="/employer/dashboard"
                  className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Go to Dashboard
                </Link>
              </div>
            ) : appsLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-gray-500">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                Checking application status...
              </div>
            ) : activeApplication ? (
              <div>
                <div className="flex items-center gap-2.5 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6 shrink-0" />
                  <h2 className="text-lg font-semibold text-gray-900">
                    Application Submitted
                  </h2>
                </div>

                <div className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-gray-600">Status</span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                        STATUS_BADGE_STYLES[activeApplication.status]
                          ?.classes || "bg-gray-100 text-gray-700 ring-gray-200"
                      }`}
                    >
                      {STATUS_BADGE_STYLES[activeApplication.status]?.label ||
                        activeApplication.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-gray-600">Applied on</span>
                    <span className="font-medium text-gray-900">
                      {formatDate(activeApplication.createdAt)}
                    </span>
                  </div>

                  {activeApplication.resumeUrl && (
                    <a
                      href={activeApplication.resumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
                    >
                      <FileText className="h-4 w-4" />
                      View submitted resume
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}

                  {activeApplication.coverNote && (
                    <div className="border-t border-emerald-200/80 pt-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Your cover note
                      </p>
                      <p className="mt-1 whitespace-pre-line text-xs text-gray-700">
                        {activeApplication.coverNote}
                      </p>
                    </div>
                  )}
                </div>

                <Link
                  to="/seeker/applications"
                  className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Track in My Applications
                </Link>
              </div>
            ) : (
              <form onSubmit={handleApplySubmit} className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">
                    Apply for this role
                  </h2>
                  <p className="mt-1 text-xs text-gray-500">
                    Submit your profile resume or attach a tailored copy.
                  </p>
                </div>

                {appsError && (
                  <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    <span>{appsError}</span>
                    <button
                      type="button"
                      onClick={() => setAppsReloadKey((k) => k + 1)}
                      className="shrink-0 font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {/* Resume section */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-800">
                    Resume
                  </label>

                  {selectedFile ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText className="h-5 w-5 shrink-0 text-indigo-600" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-indigo-950">
                            {selectedFile.name}
                          </p>
                          <p className="text-[11px] text-indigo-700">
                            {formatFileSize(selectedFile.size)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearFile}
                        aria-label="Remove selected resume"
                        className="rounded-lg p-1 text-indigo-700 hover:bg-indigo-100"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : user.resumeUrl ? (
                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-gray-800">
                        <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>Using saved profile resume</span>
                      </div>
                      <a
                        href={user.resumeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Preview saved resume
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      No resume saved on your profile yet. Upload one below or{" "}
                      <Link
                        to="/seeker/profile"
                        className="font-semibold underline"
                      >
                        add it to your profile
                      </Link>
                      .
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-indigo-400 hover:bg-indigo-50/40 hover:text-indigo-700"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {selectedFile
                      ? "Choose a different file"
                      : user.resumeUrl
                        ? "Upload a different resume (optional)"
                        : "Upload resume (PDF, DOC, DOCX)"}
                  </button>
                  <p className="text-[11px] text-gray-500">
                    PDF, DOC, or DOCX — max 5 MB.
                  </p>
                </div>

                {/* Cover Note */}
                <div>
                  <label
                    htmlFor="coverNote"
                    className="block text-sm font-medium text-gray-800"
                  >
                    Cover Note{" "}
                    <span className="font-normal text-gray-400">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    id="coverNote"
                    rows={4}
                    maxLength={1500}
                    value={coverNote}
                    onChange={(e) => setCoverNote(e.target.value)}
                    placeholder="Briefly highlight why you're a strong fit for this role..."
                    className="mt-1.5 w-full resize-none rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <p className="mt-1 text-right text-[11px] text-gray-400">
                    {coverNote.length}/1500
                  </p>
                </div>

                {formError && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Submit Application
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function JobDetailsPage() {
  const { id = "" } = useParams<{ id: string }>();
  return <JobDetailsContent key={id} jobId={id} />;
}