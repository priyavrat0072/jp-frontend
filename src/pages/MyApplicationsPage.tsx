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
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import api from "../api/axios";
import { useAppSelector } from "../store/hooks";
import type {
  Application,
  ApplicationStatus,
  ExperienceLevel,
  Job,
  JobType,
} from "../types";

type PopulatedJob = Exclude<Application["job"], string>;
type PopulatedCompany = Exclude<Job["company"], string>;

interface MyApplicationsResponse {
  success: boolean;
  count?: number;
  applications: Application[];
}

interface AppsFetchState {
  key: string;
  applications: Application[];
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
  hired: {
    label: "Hired",
    classes: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  rejected: {
    label: "Rejected",
    classes: "bg-red-50 text-red-700 ring-red-200",
  },
};

const FILTER_OPTIONS: { value: "all" | ApplicationStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "applied", label: "Applied" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "interview", label: "Interview" },
  { value: "hired", label: "Hired" },
  { value: "rejected", label: "Rejected" },
];

const CAN_WITHDRAW_STATUSES = new Set<ApplicationStatus>([
  "applied",
  "shortlisted",
  "interview",
]);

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

const getJobInfo = (job: Application["job"]): PopulatedJob | null =>
  typeof job === "object" && job !== null ? job : null;

const getCompanyInfo = (
  company?: PopulatedJob["company"]
): PopulatedCompany | null =>
  typeof company === "object" && company !== null ? company : null;

function ApplicationsSkeleton() {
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
                <div className="h-4 w-1/4 rounded bg-gray-100" />
              </div>
            </div>
            <div className="h-6 w-20 rounded-full bg-gray-200" />
          </div>
          <div className="mt-4 flex flex-wrap gap-4">
            <div className="h-3.5 w-24 rounded bg-gray-100" />
            <div className="h-3.5 w-20 rounded bg-gray-100" />
            <div className="h-3.5 w-28 rounded bg-gray-100" />
          </div>
          <div className="mt-5 flex justify-between border-t border-gray-100 pt-4">
            <div className="h-4 w-32 rounded bg-gray-100" />
            <div className="h-4 w-24 rounded bg-gray-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function MyApplicationsPage() {
  const { user } = useAppSelector((state) => state.auth);
  const seekerId = user?.role === "seeker" ? user._id : "";

  const [reloadKey, setReloadKey] = useState(0);
  const [appsState, setAppsState] = useState<AppsFetchState>({
    key: "",
    applications: [],
    error: "",
  });

  const [statusFilter, setStatusFilter] = useState<"all" | ApplicationStatus>(
    "all"
  );
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(
    null
  );
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState<{
    id: string;
    message: string;
  } | null>(null);
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>(
    {}
  );
  const [logoErrors, setLogoErrors] = useState<Record<string, boolean>>({});
  const [successMessage, setSuccessMessage] = useState("");

  const requestKey = seekerId ? `${seekerId}|${reloadKey}` : "";
  const loading = Boolean(requestKey) && appsState.key !== requestKey;
  const applications = loading ? [] : appsState.applications;
  const loadError = loading ? "" : appsState.error;

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;

    api
      .get<MyApplicationsResponse>("/applications/me")
      .then(({ data }) => {
        if (cancelled) return;
        setAppsState({
          key: requestKey,
          applications: Array.isArray(data.applications)
            ? data.applications
            : [],
          error: "",
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setAppsState({
          key: requestKey,
          applications: [],
          error: getErrorMessage(
            err,
            "Failed to load your applications. Please try again."
          ),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const statusCounts: Record<ApplicationStatus, number> = {
    applied: 0,
    shortlisted: 0,
    interview: 0,
    hired: 0,
    rejected: 0,
  };

  for (const app of applications) {
    if (app.status in statusCounts) {
      statusCounts[app.status] += 1;
    }
  }

  const filteredApplications =
    statusFilter === "all"
      ? applications
      : applications.filter((app) => app.status === statusFilter);

  const handleWithdraw = async (applicationId: string) => {
    if (withdrawingId) return;

    setWithdrawingId(applicationId);
    setWithdrawError(null);
    setSuccessMessage("");

    try {
      await api.delete(`/applications/${applicationId}`);
      setAppsState((prev) => ({
        ...prev,
        applications: prev.applications.filter(
          (app) => app._id !== applicationId
        ),
      }));
      setConfirmWithdrawId(null);
      setSuccessMessage("Application withdrawn successfully.");
    } catch (err) {
      setWithdrawError({
        id: applicationId,
        message: getErrorMessage(
          err,
          "Could not withdraw this application. Please try again."
        ),
      });
    } finally {
      setWithdrawingId(null);
    }
  };

  const toggleNote = (id: string) => {
    setExpandedNotes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            My Applications
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Track the status of every role you have applied to and manage active
            submissions.
          </p>
        </div>
        <Link
          to="/jobs"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Browse Jobs
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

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

      {/* Pipeline Summary Stats */}
      {!loading && !loadError && applications.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-gray-500">Total Applied</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">
              {applications.length}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-sky-700">Shortlisted</p>
            <p className="mt-1 text-2xl font-bold text-sky-900">
              {statusCounts.shortlisted}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-amber-700">Interviews</p>
            <p className="mt-1 text-2xl font-bold text-amber-900">
              {statusCounts.interview}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-emerald-700">Hired</p>
            <p className="mt-1 text-2xl font-bold text-emerald-900">
              {statusCounts.hired}
            </p>
          </div>
        </div>
      )}

      {/* Status Filter Pills */}
      {!loading && !loadError && applications.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((option) => {
            const count =
              option.value === "all"
                ? applications.length
                : statusCounts[option.value];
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

      {/* Main Content */}
      <div className="mt-6">
        {loading ? (
          <ApplicationsSkeleton />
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
        ) : applications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
            <Briefcase className="mx-auto h-10 w-10 text-gray-300" />
            <h2 className="mt-3 text-lg font-semibold text-gray-900">
              No applications yet
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Explore open roles and submit your first application to start
              tracking it here.
            </p>
            <Link
              to="/jobs"
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Explore Open Jobs
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-gray-700">
              No applications with status{" "}
              <span className="font-semibold text-gray-900">
                {STATUS_BADGE_STYLES[statusFilter as ApplicationStatus]
                  ?.label || statusFilter}
              </span>
              .
            </p>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className="mt-4 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              Show all applications
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredApplications.map((app) => {
              const job = getJobInfo(app.job);
              const company = getCompanyInfo(job?.company);
              const logoKey = company?._id || app._id;
              const statusStyle = STATUS_BADGE_STYLES[app.status] || {
                label: app.status,
                classes: "bg-gray-100 text-gray-700 ring-gray-200",
              };
              const canWithdraw = CAN_WITHDRAW_STATUSES.has(app.status);
              const isConfirming = confirmWithdrawId === app._id;
              const isWithdrawing = withdrawingId === app._id;
              const cardError =
                withdrawError?.id === app._id ? withdrawError.message : "";
              const noteText = app.coverNote?.trim() || "";
              const isLongNote = noteText.length > 160;
              const isNoteExpanded = Boolean(expandedNotes[app._id]);

              return (
                <article
                  key={app._id}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-gray-300"
                >
                  {/* Top row: Company, Title, Status */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                        {company?.logoUrl && !logoErrors[logoKey] ? (
                          <img
                            src={company.logoUrl}
                            alt={company.name}
                            onError={() =>
                              setLogoErrors((prev) => ({
                                ...prev,
                                [logoKey]: true,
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
                          {job ? (
                            <Link
                              to={`/jobs/${job._id}`}
                              className="truncate text-lg font-semibold text-gray-900 hover:text-indigo-600"
                            >
                              {job.title}
                            </Link>
                          ) : (
                            <span className="text-lg font-semibold text-gray-500">
                              Job no longer available
                            </span>
                          )}
                          {job?.status === "closed" && (
                            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 ring-1 ring-inset ring-red-200">
                              Closed
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-sm text-gray-600">
                          {company?.name || "Company unavailable"}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyle.classes}`}
                      >
                        {statusStyle.label}
                      </span>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-gray-600">
                    {job && (
                      <>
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
                      </>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-gray-400" />
                      Applied {formatDate(app.createdAt)}
                    </span>
                  </div>

                  {/* Cover Note */}
                  {noteText && (
                    <div className="mt-4 rounded-xl bg-gray-50 px-3.5 py-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                        Cover Note
                      </p>
                      <p
                        className={`mt-1 whitespace-pre-line text-xs leading-relaxed text-gray-700 ${
                          isLongNote && !isNoteExpanded ? "line-clamp-2" : ""
                        }`}
                      >
                        {noteText}
                      </p>
                      {isLongNote && (
                        <button
                          type="button"
                          onClick={() => toggleNote(app._id)}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                        >
                          {isNoteExpanded ? (
                            <>
                              Show less
                              <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              Show more
                              <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Per-card withdraw error */}
                  {cardError && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{cardError}</span>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                      {app.resumeUrl && (
                        <a
                          href={app.resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-700 hover:underline"
                        >
                          <FileText className="h-4 w-4" />
                          View Resume
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {job && (
                        <Link
                          to={`/jobs/${job._id}`}
                          className="inline-flex items-center gap-1 text-gray-700 hover:text-indigo-600"
                        >
                          View Job
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>

                    {canWithdraw && (
                      <div>
                        {isConfirming ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-gray-600">
                              Withdraw application?
                            </span>
                            <button
                              type="button"
                              disabled={isWithdrawing}
                              onClick={() => {
                                setConfirmWithdrawId(null);
                                if (withdrawError?.id === app._id) {
                                  setWithdrawError(null);
                                }
                              }}
                              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isWithdrawing}
                              onClick={() => void handleWithdraw(app._id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                            >
                              {isWithdrawing ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  Withdrawing...
                                </>
                              ) : (
                                "Confirm Withdraw"
                              )}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmWithdrawId(app._id);
                              setSuccessMessage("");
                              if (withdrawError?.id === app._id) {
                                setWithdrawError(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Withdraw
                          </button>
                        )}
                      </div>
                    )}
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