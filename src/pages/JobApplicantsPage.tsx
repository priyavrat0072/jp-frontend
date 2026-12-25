import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import api from "../api/axios";
import { useAppSelector } from "../store/hooks";
import type { Application, ApplicationStatus, Job, JobType } from "../types";

type PopulatedApplicant = Exclude<Application["applicant"], string>;

interface SingleJobResponse {
  success: boolean;
  job: Job;
}

interface JobApplicationsResponse {
  success: boolean;
  count?: number;
  applications: Application[];
}

interface UpdateStatusResponse {
  success: boolean;
  message?: string;
  application?: Application;
}

interface ApplicantsFetchState {
  key: string;
  job: Job | null;
  applications: Application[];
  error: string;
  notFound: boolean;
  unauthorized: boolean;
}

const JOB_TYPE_LABELS: Record<JobType, string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  contract: "Contract",
  internship: "Internship",
  remote: "Remote",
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

const STATUS_OPTIONS: { value: ApplicationStatus; label: string }[] = [
  { value: "applied", label: "Applied" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "interview", label: "Interview" },
  { value: "hired", label: "Hired" },
  { value: "rejected", label: "Rejected" },
];

const FILTER_OPTIONS: { value: "all" | ApplicationStatus; label: string }[] = [
  { value: "all", label: "All" },
  ...STATUS_OPTIONS,
];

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

const getEmployerId = (employer: Job["employer"]): string =>
  typeof employer === "string" ? employer : employer?._id || "";

const getApplicantInfo = (
  applicant: Application["applicant"]
): PopulatedApplicant | null =>
  typeof applicant === "object" && applicant !== null ? applicant : null;

function ApplicantsSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-4 w-36 animate-pulse rounded bg-gray-200" />
      <div className="mt-4 h-8 w-72 animate-pulse rounded bg-gray-200" />
      <div className="mt-2 h-4 w-56 animate-pulse rounded bg-gray-100" />
      <div className="mt-6 space-y-4">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="animate-pulse rounded-2xl border border-gray-200 bg-white p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-gray-200" />
                <div className="space-y-2">
                  <div className="h-5 w-40 rounded bg-gray-200" />
                  <div className="h-3.5 w-56 rounded bg-gray-100" />
                </div>
              </div>
              <div className="h-9 w-36 rounded-xl bg-gray-200" />
            </div>
            <div className="mt-4 h-16 rounded-xl bg-gray-50" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function JobApplicantsPage() {
  const { jobId = "" } = useParams<{ jobId: string }>();
  const { user, loading: authLoading } = useAppSelector((state) => state.auth);
  const employerId = user?.role === "employer" ? user._id : "";

  const [reloadKey, setReloadKey] = useState(0);
  const [fetchState, setFetchState] = useState<ApplicantsFetchState>({
    key: "",
    job: null,
    applications: [],
    error: "",
    notFound: false,
    unauthorized: false,
  });

  const [statusFilter, setStatusFilter] = useState<"all" | ApplicationStatus>(
    "all"
  );
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [cardError, setCardError] = useState<{
    id: string;
    message: string;
  } | null>(null);
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>(
    {}
  );
  const [avatarErrors, setAvatarErrors] = useState<Record<string, boolean>>({});
  const [successMessage, setSuccessMessage] = useState("");

  const requestKey = jobId && employerId ? `${jobId}|${employerId}|${reloadKey}` : "";
  const loading =
    authLoading || (Boolean(requestKey) && fetchState.key !== requestKey);
  const job = loading ? null : fetchState.job;
  const applications = loading ? [] : fetchState.applications;
  const loadError = loading ? "" : fetchState.error;
  const notFound = !loading && fetchState.notFound;
  const unauthorized = !loading && fetchState.unauthorized;

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;

    api
      .get<SingleJobResponse>(`/jobs/${jobId}`)
      .then(async ({ data }) => {
        if (cancelled) return;
        const loadedJob = data.job;

        if (getEmployerId(loadedJob.employer) !== employerId) {
          setFetchState({
            key: requestKey,
            job: loadedJob,
            applications: [],
            error: "",
            notFound: false,
            unauthorized: true,
          });
          return;
        }

        const appsRes = await api.get<JobApplicationsResponse>(
          `/applications/job/${jobId}`
        );
        if (cancelled) return;

        setFetchState({
          key: requestKey,
          job: loadedJob,
          applications: Array.isArray(appsRes.data.applications)
            ? appsRes.data.applications
            : [],
          error: "",
          notFound: false,
          unauthorized: false,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        const status = isAxiosError(err) ? err.response?.status : undefined;
        setFetchState({
          key: requestKey,
          job: null,
          applications: [],
          error: getErrorMessage(
            err,
            "Failed to load applicants for this job. Please try again."
          ),
          notFound: status === 404,
          unauthorized: status === 403,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [employerId, jobId, requestKey]);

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

  const jobSkillSet = new Set(
    (job?.skills || []).map((skill) => skill.trim().toLowerCase())
  );

  const handleStatusChange = async (
    application: Application,
    nextStatus: ApplicationStatus
  ) => {
    if (application.status === nextStatus || updatingId) return;

    setUpdatingId(application._id);
    setCardError(null);
    setSuccessMessage("");

    try {
      const { data } = await api.put<UpdateStatusResponse>(
        `/applications/${application._id}/status`,
        { status: nextStatus }
      );
      const updatedStatus = data.application?.status || nextStatus;

      setFetchState((prev) => ({
        ...prev,
        applications: prev.applications.map((item) =>
          item._id === application._id
            ? { ...item, status: updatedStatus }
            : item
        ),
      }));

      const applicantName =
        getApplicantInfo(application.applicant)?.name || "Candidate";
      const label = STATUS_BADGE_STYLES[updatedStatus]?.label || updatedStatus;
      setSuccessMessage(
        data.message || `${applicantName} moved to ${label}.`
      );
    } catch (err) {
      setCardError({
        id: application._id,
        message: getErrorMessage(
          err,
          "Could not update application status. Please try again."
        ),
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleNote = (id: string) => {
    setExpandedNotes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading) {
    return <ApplicantsSkeleton />;
  }

  if (unauthorized) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-4 text-2xl font-bold text-gray-900">
            Not authorized
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            You can only view applicants for job postings created by your
            account.
          </p>
          <Link
            to="/employer/dashboard"
            className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (notFound || loadError || !job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <AlertCircle
            className={`mx-auto h-10 w-10 ${
              notFound ? "text-gray-400" : "text-red-500"
            }`}
          />
          <h1 className="mt-4 text-2xl font-bold text-gray-900">
            {notFound ? "Job not found" : "Unable to load applicants"}
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {notFound
              ? "This job posting may have been deleted or the URL is invalid."
              : loadError}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/employer/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
            {!notFound && (
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                <RefreshCw className="h-4 w-4" />
                Try Again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/employer/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 transition hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      {/* Job Header */}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
              {job.title}
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                job.status === "open"
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-red-50 text-red-700 ring-red-200"
              }`}
            >
              {job.status === "open" ? "Open" : "Closed"}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-gray-400" />
              {job.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5 text-gray-400" />
              {JOB_TYPE_LABELS[job.jobType] || job.jobType}
            </span>
            <span className="text-xs text-gray-500">
              Status changes typically send email updates to candidates.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/jobs/${job._id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            View Job
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <Link
            to={`/employer/jobs/${job._id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Job
          </Link>
        </div>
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
      {applications.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-gray-500">
              Total Applicants
            </p>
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

      {/* Filter Pills */}
      {applications.length > 0 && (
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

      {/* Applicant Cards */}
      <div className="mt-6">
        {applications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
            <Users className="mx-auto h-10 w-10 text-gray-300" />
            <h2 className="mt-3 text-lg font-semibold text-gray-900">
              No applicants yet
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Applications submitted for this role will appear here for review.
            </p>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-gray-700">
              No candidates with status{" "}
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
              Show all applicants
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredApplications.map((app) => {
              const applicant = getApplicantInfo(app.applicant);
              const statusStyle = STATUS_BADGE_STYLES[app.status] || {
                label: app.status,
                classes: "bg-gray-100 text-gray-700 ring-gray-200",
              };
              const isUpdating = updatingId === app._id;
              const currentCardError =
                cardError?.id === app._id ? cardError.message : "";
              const resumeHref = app.resumeUrl || applicant?.resumeUrl || "";
              const skills = Array.isArray(applicant?.skills)
                ? applicant.skills
                : [];
              const sortedSkills = [...skills].sort((a, b) => {
                const aMatch = jobSkillSet.has(a.trim().toLowerCase()) ? 0 : 1;
                const bMatch = jobSkillSet.has(b.trim().toLowerCase()) ? 0 : 1;
                return aMatch - bMatch;
              });
              const experienceText =
                typeof applicant?.experience === "string"
                  ? applicant.experience.trim()
                  : "";
              const educationText =
                typeof applicant?.education === "string"
                  ? applicant.education.trim()
                  : "";
              const noteText = app.coverNote?.trim() || "";
              const isLongNote = noteText.length > 160;
              const isNoteExpanded = Boolean(expandedNotes[app._id]);

              return (
                <article
                  key={app._id}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-gray-300"
                >
                  {/* Header: Candidate + Status Control */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-gray-100">
                        {applicant?.avatarUrl && !avatarErrors[app._id] ? (
                          <img
                            src={applicant.avatarUrl}
                            alt={applicant.name || "Applicant"}
                            onError={() =>
                              setAvatarErrors((prev) => ({
                                ...prev,
                                [app._id]: true,
                              }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <UserIcon className="h-5 w-5 text-gray-400" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-lg font-semibold text-gray-900">
                            {applicant?.name || "Candidate"}
                          </h2>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusStyle.classes}`}
                          >
                            {statusStyle.label}
                          </span>
                        </div>
                        {applicant?.headline && (
                          <p className="mt-0.5 text-sm text-gray-600">
                            {applicant.headline}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                          {applicant?.email && (
                            <a
                              href={`mailto:${applicant.email}`}
                              className="inline-flex items-center gap-1 hover:text-indigo-600 hover:underline"
                            >
                              <Mail className="h-3.5 w-3.5 text-gray-400" />
                              {applicant.email}
                            </a>
                          )}
                          {applicant?.phone && (
                            <a
                              href={`tel:${applicant.phone}`}
                              className="inline-flex items-center gap-1 hover:text-indigo-600 hover:underline"
                            >
                              <Phone className="h-3.5 w-3.5 text-gray-400" />
                              {applicant.phone}
                            </a>
                          )}
                          {applicant?.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-gray-400" />
                              {applicant.location}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-gray-400" />
                            Applied {formatDate(app.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* ATS Stage Selector */}
                    <div className="flex shrink-0 items-center gap-2">
                      <label
                        htmlFor={`status-${app._id}`}
                        className="sr-only"
                      >
                        Application status for {applicant?.name || "candidate"}
                      </label>
                      {isUpdating && (
                        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                      )}
                      <select
                        id={`status-${app._id}`}
                        value={app.status}
                        disabled={isUpdating}
                        onChange={(e) =>
                          void handleStatusChange(
                            app,
                            e.target.value as ApplicationStatus
                          )
                        }
                        className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Skills */}
                  {sortedSkills.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {sortedSkills.map((skill) => {
                        const isMatch = jobSkillSet.has(
                          skill.trim().toLowerCase()
                        );
                        return (
                          <span
                            key={skill}
                            className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium ${
                              isMatch
                                ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                                : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {skill}
                          </span>
                        );
                      })}
                    </div>
                  )}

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

                  {/* Experience & Education */}
                  {(experienceText || educationText) && (
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {experienceText && (
                        <div className="rounded-xl border border-gray-100 bg-gray-50/70 px-3.5 py-2.5">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                            <Briefcase className="h-3.5 w-3.5" />
                            Experience
                          </p>
                          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-gray-700">
                            {experienceText}
                          </p>
                        </div>
                      )}
                      {educationText && (
                        <div className="rounded-xl border border-gray-100 bg-gray-50/70 px-3.5 py-2.5">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                            <GraduationCap className="h-3.5 w-3.5" />
                            Education
                          </p>
                          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-gray-700">
                            {educationText}
                          </p>
                        </div>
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

                  {/* Footer: Resume Link */}
                  {resumeHref && (
                    <div className="mt-4 border-t border-gray-100 pt-3.5">
                      <a
                        href={resumeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
                      >
                        <FileText className="h-4 w-4" />
                        View Resume
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}