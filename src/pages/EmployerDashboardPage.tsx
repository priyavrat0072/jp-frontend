import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Trash2,
  Users,
  X,
} from "lucide-react";
import api from "../api/axios";
import { useAppSelector } from "../store/hooks";
import type { ExperienceLevel, Job, JobStatus, JobType } from "../types";

type PopulatedCompany = Exclude<Job["company"], string>;

interface MyJobsResponse {
  success: boolean;
  count?: number;
  jobs: Job[];
}

interface JobMutationResponse {
  success: boolean;
  message?: string;
  job: Job;
}

interface JobAppsCountResponse {
  success: boolean;
  count?: number;
  applications?: unknown[];
}

interface DashboardFetchState {
  key: string;
  jobs: Job[];
  applicantCounts: Record<string, number | null>;
  error: string;
}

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

const STATUS_FILTER_OPTIONS: { value: "all" | JobStatus; label: string }[] = [
  { value: "all", label: "All Jobs" },
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
];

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

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (isAxiosError<{ message?: string }>(err)) {
    return err.response?.data?.message || err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
};

const getCompanyInfo = (
  company?: Job["company"]
): PopulatedCompany | null =>
  typeof company === "object" && company !== null ? company : null;

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-gray-200 bg-white p-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-1 items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-gray-200" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-1/2 rounded bg-gray-200" />
                <div className="h-4 w-1/3 rounded bg-gray-100" />
              </div>
            </div>
            <div className="h-6 w-16 rounded-full bg-gray-200" />
          </div>
          <div className="mt-4 flex flex-wrap gap-4">
            <div className="h-3.5 w-24 rounded bg-gray-100" />
            <div className="h-3.5 w-20 rounded bg-gray-100" />
            <div className="h-3.5 w-28 rounded bg-gray-100" />
          </div>
          <div className="mt-5 flex justify-between border-t border-gray-100 pt-4">
            <div className="h-8 w-36 rounded-lg bg-gray-200" />
            <div className="h-8 w-44 rounded-lg bg-gray-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function EmployerDashboardPage() {
  const { user } = useAppSelector((state) => state.auth);
  const employerId = user?.role === "employer" ? user._id : "";
  const hasCompany = Boolean(user?.company);

  const [reloadKey, setReloadKey] = useState(0);
  const [jobsState, setJobsState] = useState<DashboardFetchState>({
    key: "",
    jobs: [],
    applicantCounts: {},
    error: "",
  });

  const [statusFilter, setStatusFilter] = useState<"all" | JobStatus>("all");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cardError, setCardError] = useState<{
    id: string;
    message: string;
  } | null>(null);
  const [logoErrors, setLogoErrors] = useState<Record<string, boolean>>({});
  const [successMessage, setSuccessMessage] = useState("");

  const requestKey = employerId ? `${employerId}|${reloadKey}` : "";
  const loading = Boolean(requestKey) && jobsState.key !== requestKey;
  const jobs = loading ? [] : jobsState.jobs;
  const applicantCounts = loading ? {} : jobsState.applicantCounts;
  const loadError = loading ? "" : jobsState.error;

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;

    api
      .get<MyJobsResponse>("/jobs/me")
      .then(async ({ data }) => {
        if (cancelled) return;
        const loadedJobs = Array.isArray(data.jobs) ? data.jobs : [];

        const countResults = await Promise.allSettled(
          loadedJobs.map((job) =>
            api.get<JobAppsCountResponse>(`/applications/job/${job._id}`)
          )
        );
        if (cancelled) return;

        const counts: Record<string, number | null> = {};
        loadedJobs.forEach((job, idx) => {
          const result = countResults[idx];
          if (result && result.status === "fulfilled") {
            const payload = result.value.data;
            counts[job._id] =
              typeof payload.count === "number"
                ? payload.count
                : Array.isArray(payload.applications)
                  ? payload.applications.length
                  : null;
          } else {
            counts[job._id] = null;
          }
        });

        setJobsState({
          key: requestKey,
          jobs: loadedJobs,
          applicantCounts: counts,
          error: "",
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setJobsState({
          key: requestKey,
          jobs: [],
          applicantCounts: {},
          error: getErrorMessage(
            err,
            "Failed to load your job postings. Please try again."
          ),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const openCount = jobs.filter((job) => job.status === "open").length;
  const closedCount = jobs.filter((job) => job.status === "closed").length;

  let knownApplicants = 0;
  let hasAnyCount = false;
  for (const job of jobs) {
    const count = applicantCounts[job._id];
    if (typeof count === "number") {
      knownApplicants += count;
      hasAnyCount = true;
    }
  }

  const filteredJobs =
    statusFilter === "all"
      ? jobs
      : jobs.filter((job) => job.status === statusFilter);

  const handleToggleStatus = async (job: Job) => {
    if (togglingId || deletingId) return;
    const nextStatus: JobStatus = job.status === "open" ? "closed" : "open";

    setTogglingId(job._id);
    setCardError(null);
    setSuccessMessage("");

    try {
      const { data } = await api.put<JobMutationResponse>(`/jobs/${job._id}`, {
        status: nextStatus,
      });

      const updatedJob = data.job ?? { ...job, status: nextStatus };
      setJobsState((prev) => ({
        ...prev,
        jobs: prev.jobs.map((item) =>
          item._id === job._id ? updatedJob : item
        ),
      }));
      setSuccessMessage(
        `"${job.title}" is now ${updatedJob.status === "open" ? "open" : "closed"}.`
      );
    } catch (err) {
      setCardError({
        id: job._id,
        message: getErrorMessage(
          err,
          "Could not update job status. Please try again."
        ),
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteJob = async (job: Job) => {
    if (deletingId || togglingId) return;

    setDeletingId(job._id);
    setCardError(null);
    setSuccessMessage("");

    try {
      await api.delete(`/jobs/${job._id}`);
      setJobsState((prev) => {
        const nextCounts = { ...prev.applicantCounts };
        delete nextCounts[job._id];
        return {
          ...prev,
          jobs: prev.jobs.filter((item) => item._id !== job._id),
          applicantCounts: nextCounts,
        };
      });
      setConfirmDeleteId(null);
      setSuccessMessage(`"${job.title}" deleted successfully.`);
    } catch (err) {
      setCardError({
        id: job._id,
        message: getErrorMessage(
          err,
          "Could not delete this job posting. Please try again."
        ),
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Employer Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage your job postings, toggle hiring status, and review candidate
            applications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/employer/company"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            <Building2 className="h-4 w-4 text-gray-500" />
            Company Profile
          </Link>
          <Link
            to="/employer/post-job"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Post a Job
          </Link>
        </div>
      </div>

      {/* Company Setup Banner */}
      {!hasCompany && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                Complete your company profile
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Create your company profile before publishing your first job
                posting.
              </p>
            </div>
          </div>
          <Link
            to="/employer/company"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            Set Up Company
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Success Banner */}
      {successMessage && (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {successMessage}
          </span>
          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            aria-label="Dismiss message"
            className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary Stats */}
      {!loading && !loadError && jobs.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-gray-500">Total Jobs</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">
              {jobs.length}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-emerald-700">Open Roles</p>
            <p className="mt-1 text-2xl font-bold text-emerald-900">
              {openCount}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-red-700">Closed Roles</p>
            <p className="mt-1 text-2xl font-bold text-red-900">
              {closedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-indigo-700">
              Total Applicants
            </p>
            <p className="mt-1 text-2xl font-bold text-indigo-900">
              {hasAnyCount ? knownApplicants : "-"}
            </p>
          </div>
        </div>
      )}

      {/* Status Filter Pills */}
      {!loading && !loadError && jobs.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {STATUS_FILTER_OPTIONS.map((option) => {
            const count =
              option.value === "all"
                ? jobs.length
                : option.value === "open"
                  ? openCount
                  : closedCount;
            const isActive = statusFilter === option.value;

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setStatusFilter(option.value)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "border border-gray-200 bg-white text-gray-700 hover:border-indigo-200 hover:text-indigo-700"
                }`}
              >
                {option.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Job Listings */}
      <div className="mt-6">
        {loading ? (
          <DashboardSkeleton />
        ) : loadError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
            <p className="mt-2 text-sm font-medium text-red-800">{loadError}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 transition hover:bg-red-100"
            >
              <RefreshCw className="h-4 w-4" />
              Try Again
            </button>
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
            <Briefcase className="mx-auto h-10 w-10 text-gray-300" />
            <h2 className="mt-3 text-lg font-semibold text-gray-900">
              No job postings yet
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {hasCompany
                ? "Publish your first open role to start collecting candidate applications."
                : "Set up your company profile first, then post your first open role."}
            </p>
            <Link
              to={hasCompany ? "/employer/post-job" : "/employer/company"}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              {hasCompany ? (
                <>
                  <Plus className="h-4 w-4" />
                  Post Your First Job
                </>
              ) : (
                <>
                  <Building2 className="h-4 w-4" />
                  Set Up Company Profile
                </>
              )}
            </Link>
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-gray-700">
              No <span className="font-semibold text-gray-900">{statusFilter}</span>{" "}
              jobs found.
            </p>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className="mt-4 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              Show all jobs
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredJobs.map((job) => {
              const company = getCompanyInfo(job.company);
              const applicantCount = applicantCounts[job._id];
              const isOpen = job.status === "open";
              const isToggling = togglingId === job._id;
              const isConfirmingDelete = confirmDeleteId === job._id;
              const isDeleting = deletingId === job._id;
              const currentCardError =
                cardError?.id === job._id ? cardError.message : "";
              const visibleSkills = (job.skills || []).slice(0, 4);
              const extraSkills = Math.max(
                0,
                (job.skills || []).length - visibleSkills.length
              );

              return (
                <article
                  key={job._id}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-gray-300"
                >
                  {/* Top Row */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                        {company?.logoUrl && !logoErrors[job._id] ? (
                          <img
                            src={company.logoUrl}
                            alt={company.name}
                            onError={() =>
                              setLogoErrors((prev) => ({
                                ...prev,
                                [job._id]: true,
                              }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Building2 className="h-5 w-5 text-gray-400" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/jobs/${job._id}`}
                            className="truncate text-lg font-semibold text-gray-900 hover:text-indigo-600"
                          >
                            {job.title}
                          </Link>
                          <Link
                            to={`/jobs/${job._id}`}
                            aria-label={`View public page for ${job.title}`}
                            className="text-gray-400 hover:text-indigo-600"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                        <p className="mt-0.5 truncate text-sm text-gray-600">
                          {company?.name || "Your Company"}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center self-start rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                        isOpen
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : "bg-red-50 text-red-700 ring-red-200"
                      }`}
                    >
                      {isOpen ? "Open" : "Closed"}
                    </span>
                  </div>

                  {/* Metadata */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-gray-600">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-gray-400" />
                      {job.location}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5 text-gray-400" />
                      {JOB_TYPE_LABELS[job.jobType] || job.jobType}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-gray-400" />
                      {EXPERIENCE_LABELS[job.experienceLevel] ||
                        job.experienceLevel}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-gray-800">
                      <Banknote className="h-3.5 w-3.5 text-indigo-500" />
                      {formatSalary(job.salaryMin, job.salaryMax)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-gray-400" />
                      Posted {formatDate(job.createdAt)}
                    </span>
                  </div>

                  {/* Skills Preview */}
                  {visibleSkills.length > 0 && (
                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                      {visibleSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-700"
                        >
                          {skill}
                        </span>
                      ))}
                      {extraSkills > 0 && (
                        <span className="rounded-md bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-500">
                          +{extraSkills} more
                        </span>
                      )}
                    </div>
                  )}

                  {/* Per-card Error */}
                  {currentCardError && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{currentCardError}</span>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
                    <Link
                      to={`/employer/jobs/${job._id}/applicants`}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 transition hover:bg-indigo-100"
                    >
                      <Users className="h-4 w-4" />
                      View Applicants
                      {typeof applicantCount === "number" && (
                        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] leading-none text-white">
                          {applicantCount}
                        </span>
                      )}
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/employer/jobs/${job._id}/edit`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Link>

                      <button
                        type="button"
                        disabled={isToggling || isDeleting}
                        onClick={() => void handleToggleStatus(job)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          isOpen
                            ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        }`}
                      >
                        {isToggling ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Power className="h-3.5 w-3.5" />
                        )}
                        {isOpen ? "Close" : "Reopen"}
                      </button>

                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              if (cardError?.id === job._id) {
                                setCardError(null);
                              }
                            }}
                            className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDeleteJob(job)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                          >
                            {isDeleting ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Deleting...
                              </>
                            ) : (
                              "Confirm Delete"
                            )}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isToggling || isDeleting}
                          onClick={() => {
                            setConfirmDeleteId(job._id);
                            setSuccessMessage("");
                            if (cardError?.id === job._id) {
                              setCardError(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}