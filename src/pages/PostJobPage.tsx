import { useEffect, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import api from "../api/axios";
import { useAppSelector } from "../store/hooks";
import type { ExperienceLevel, Job, JobStatus, JobType } from "../types";

const JOB_TYPE_OPTIONS: { value: JobType; label: string }[] = [
  { value: "full-time", label: "Full-time" },
  { value: "part-time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
  { value: "remote", label: "Remote" },
];

const EXPERIENCE_OPTIONS: { value: ExperienceLevel; label: string }[] = [
  { value: "entry", label: "Entry Level" },
  { value: "mid", label: "Mid Level" },
  { value: "senior", label: "Senior" },
  { value: "lead", label: "Lead" },
];

interface JobMutationResponse {
  success: boolean;
  message?: string;
  job: Job;
}

interface JobFetchState {
  key: string;
  job: Job | null;
  error: string;
  notFound: boolean;
}

interface JobPayload {
  title: string;
  location: string;
  description: string;
  jobType: JobType;
  experienceLevel: ExperienceLevel;
  requirements: string[];
  skills: string[];
  salaryMin?: number;
  salaryMax?: number;
  status?: JobStatus;
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (isAxiosError<{ message?: string }>(err)) {
    return err.response?.data?.message || err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
};

const getEmployerId = (employer: Job["employer"]): string =>
  typeof employer === "string" ? employer : employer?._id || "";

const parseSkillTokens = (raw: string, existing: string[]): string[] => {
  const seen = new Set(existing.map((s) => s.trim().toLowerCase()));
  const added: string[] = [];

  for (const part of raw.split(",")) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    added.push(cleaned);
  }

  return added;
};

const parseOptionalSalary = (
  raw: string
): { value: number | undefined; error: string } => {
  const trimmed = raw.trim();
  if (!trimmed) return { value: undefined, error: "" };

  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) {
    return { value: undefined, error: "Salary must be a non-negative number." };
  }
  return { value: num, error: "" };
};

const formatSalaryPreview = (minRaw: string, maxRaw: string): string => {
  const min = parseOptionalSalary(minRaw);
  const max = parseOptionalSalary(maxRaw);

  if (min.error || max.error) return "";
  if (min.value !== undefined && max.value !== undefined) {
    if (min.value > max.value) return "";
    return `${currencyFormatter.format(min.value)} - ${currencyFormatter.format(max.value)} / year`;
  }
  if (min.value !== undefined) {
    return `From ${currencyFormatter.format(min.value)} / year`;
  }
  if (max.value !== undefined) {
    return `Up to ${currencyFormatter.format(max.value)} / year`;
  }
  return "";
};

function PostJobSkeleton() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-4 w-32 animate-pulse rounded bg-gray-200" />
      <div className="mt-4 h-8 w-56 animate-pulse rounded bg-gray-200" />
      <div className="mt-2 h-4 w-80 animate-pulse rounded bg-gray-100" />
      <div className="mt-6 space-y-5 rounded-2xl border border-gray-200 bg-white p-6">
        <div className="h-10 w-full animate-pulse rounded-xl bg-gray-100" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="h-10 animate-pulse rounded-xl bg-gray-100" />
          <div className="h-10 animate-pulse rounded-xl bg-gray-100" />
        </div>
        <div className="h-32 w-full animate-pulse rounded-xl bg-gray-100" />
      </div>
    </div>
  );
}

interface JobFormProps {
  initialJob: Job | null;
  hasCompany: boolean;
  onJobUpdated: (job: Job) => void;
}

function JobForm({ initialJob, hasCompany, onJobUpdated }: JobFormProps) {
  const isEditing = Boolean(initialJob);

  const [title, setTitle] = useState(initialJob?.title || "");
  const [location, setLocation] = useState(initialJob?.location || "");
  const [jobType, setJobType] = useState<JobType>(
    initialJob?.jobType || "full-time"
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    initialJob?.experienceLevel || "entry"
  );
  const [status, setStatus] = useState<JobStatus>(initialJob?.status || "open");
  const [salaryMin, setSalaryMin] = useState(
    initialJob?.salaryMin !== undefined ? String(initialJob.salaryMin) : ""
  );
  const [salaryMax, setSalaryMax] = useState(
    initialJob?.salaryMax !== undefined ? String(initialJob.salaryMax) : ""
  );
  const [description, setDescription] = useState(
    initialJob?.description || ""
  );

  const [requirements, setRequirements] = useState<string[]>(
    initialJob?.requirements || []
  );
  const [requirementInput, setRequirementInput] = useState("");

  const [skills, setSkills] = useState<string[]>(initialJob?.skills || []);
  const [skillInput, setSkillInput] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [needsCompanyLink, setNeedsCompanyLink] = useState(false);
  const [savedJob, setSavedJob] = useState<Job | null>(null);
  const [successMessage, setSuccessMessage] = useState("");

  const salaryPreview = formatSalaryPreview(salaryMin, salaryMax);

  const handleAddRequirement = () => {
    const cleaned = requirementInput.trim();
    if (!cleaned) return;
    setRequirements((prev) => [...prev, cleaned]);
    setRequirementInput("");
  };

  const handleRequirementKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddRequirement();
    }
  };

  const handleRemoveRequirement = (index: number) => {
    setRequirements((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddSkills = () => {
    const additions = parseSkillTokens(skillInput, skills);
    if (additions.length === 0) {
      setSkillInput("");
      return;
    }
    setSkills((prev) => [...prev, ...additions]);
    setSkillInput("");
  };

  const handleSkillKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      handleAddSkills();
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const resetFormForNewPost = () => {
    setTitle("");
    setLocation("");
    setJobType("full-time");
    setExperienceLevel("entry");
    setStatus("open");
    setSalaryMin("");
    setSalaryMax("");
    setDescription("");
    setRequirements([]);
    setRequirementInput("");
    setSkills([]);
    setSkillInput("");
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedTitle = title.trim();
    const trimmedLocation = location.trim();
    const trimmedDescription = description.trim();

    if (!trimmedTitle) {
      setFormError("Job title is required.");
      return;
    }
    if (!trimmedLocation) {
      setFormError("Job location is required.");
      return;
    }
    if (!trimmedDescription) {
      setFormError("Job description is required.");
      return;
    }

    const parsedMin = parseOptionalSalary(salaryMin);
    if (parsedMin.error) {
      setFormError(`Minimum salary: ${parsedMin.error}`);
      return;
    }

    const parsedMax = parseOptionalSalary(salaryMax);
    if (parsedMax.error) {
      setFormError(`Maximum salary: ${parsedMax.error}`);
      return;
    }

    if (
      parsedMin.value !== undefined &&
      parsedMax.value !== undefined &&
      parsedMin.value > parsedMax.value
    ) {
      setFormError("Minimum salary cannot be greater than maximum salary.");
      return;
    }

    const draftRequirement = requirementInput.trim();
    const finalRequirements = draftRequirement
      ? [...requirements, draftRequirement]
      : requirements;

    const draftSkills = parseSkillTokens(skillInput, skills);
    const finalSkills =
      draftSkills.length > 0 ? [...skills, ...draftSkills] : skills;

    const payload: JobPayload = {
      title: trimmedTitle,
      location: trimmedLocation,
      description: trimmedDescription,
      jobType,
      experienceLevel,
      requirements: finalRequirements,
      skills: finalSkills,
    };

    if (parsedMin.value !== undefined) payload.salaryMin = parsedMin.value;
    if (parsedMax.value !== undefined) payload.salaryMax = parsedMax.value;
    if (isEditing) payload.status = status;

    setFormError("");
    setNeedsCompanyLink(false);
    setSuccessMessage("");
    setSubmitting(true);

    try {
      if (isEditing && initialJob) {
        const { data } = await api.put<JobMutationResponse>(
          `/jobs/${initialJob._id}`,
          payload
        );

        setRequirements(finalRequirements);
        setRequirementInput("");
        setSkills(finalSkills);
        setSkillInput("");
        setSavedJob(data.job);
        setSuccessMessage(data.message || "Job posting updated successfully.");
        onJobUpdated(data.job);
      } else {
        const { data } = await api.post<JobMutationResponse>("/jobs", payload);

        setSavedJob(data.job);
        setSuccessMessage(data.message || "Job posted successfully.");
        resetFormForNewPost();
      }
    } catch (err) {
      const msg = getErrorMessage(
        err,
        isEditing
          ? "Failed to update job posting. Please try again."
          : "Failed to post job. Please try again."
      );
      setFormError(msg);
      if (/company profile/i.test(msg)) {
        setNeedsCompanyLink(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Missing Company Notice (create mode) */}
      {!isEditing && !hasCompany && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                Create your company profile first
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                A company profile is required before posting a job listing.
              </p>
            </div>
          </div>
          <Link
            to="/employer/company"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            Go to Company Profile
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Success Banner */}
      {successMessage && savedJob && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-semibold text-emerald-900">
                  {successMessage}
                </p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  <span className="font-medium">{savedJob.title}</span> is saved
                  and marked as{" "}
                  <span className="font-semibold capitalize">
                    {savedJob.status}
                  </span>
                  .
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <Link
                    to={`/jobs/${savedJob._id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                  >
                    View Live Job
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  {!isEditing && (
                    <Link
                      to={`/employer/jobs/${savedJob._id}/edit`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      Edit This Job
                    </Link>
                  )}
                  <Link
                    to="/employer/dashboard"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                  >
                    Employer Dashboard
                  </Link>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMessage("")}
              aria-label="Dismiss message"
              className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
      >
        {/* Role Basics */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <Briefcase className="h-4 w-4 text-indigo-600" />
              Role Details
            </h2>
            {isEditing && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                  status === "open"
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    : "bg-red-50 text-red-700 ring-red-200"
                }`}
              >
                {status === "open" ? "Open" : "Closed"}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="jobTitle"
                className="block text-sm font-medium text-gray-800"
              >
                Job Title <span className="text-red-500">*</span>
              </label>
              <input
                id="jobTitle"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. React & Node.js Developer"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="jobLocation"
                className="block text-sm font-medium text-gray-800"
              >
                Location <span className="text-red-500">*</span>
              </label>
              <div className="relative mt-1.5">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="jobLocation"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Indore, Bengaluru, or Remote"
                  className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="jobType"
                className="block text-sm font-medium text-gray-800"
              >
                Job Type
              </label>
              <select
                id="jobType"
                value={jobType}
                onChange={(e) => setJobType(e.target.value as JobType)}
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {JOB_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="experienceLevel"
                className="flex items-center gap-1.5 text-sm font-medium text-gray-800"
              >
                <Layers className="h-3.5 w-3.5 text-gray-400" />
                Experience Level
              </label>
              <select
                id="experienceLevel"
                value={experienceLevel}
                onChange={(e) =>
                  setExperienceLevel(e.target.value as ExperienceLevel)
                }
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {EXPERIENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {isEditing && (
              <div className="sm:col-span-2">
                <label
                  htmlFor="jobStatus"
                  className="block text-sm font-medium text-gray-800"
                >
                  Listing Status
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setStatus("open")}
                    className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                      status === "open"
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    Open — Accepting Applications
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus("closed")}
                    className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                      status === "closed"
                        ? "bg-red-600 text-white shadow-sm"
                        : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    Closed — Stop Applications
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Compensation */}
        <section className="space-y-4 border-t border-gray-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <Banknote className="h-4 w-4 text-indigo-600" />
              Annual Compensation (INR){" "}
              <span className="text-xs font-normal text-gray-400">
                (optional)
              </span>
            </h2>
            {salaryPreview && (
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                {salaryPreview}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="salaryMin"
                className="block text-sm font-medium text-gray-800"
              >
                Minimum Salary (₹)
              </label>
              <input
                id="salaryMin"
                type="number"
                min={0}
                step="any"
                value={salaryMin}
                onChange={(e) => setSalaryMin(e.target.value)}
                placeholder="e.g. 600000"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="salaryMax"
                className="block text-sm font-medium text-gray-800"
              >
                Maximum Salary (₹)
              </label>
              <input
                id="salaryMax"
                type="number"
                min={0}
                step="any"
                value={salaryMax}
                onChange={(e) => setSalaryMax(e.target.value)}
                placeholder="e.g. 1200000"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        </section>

        {/* Description */}
        <section className="space-y-3 border-t border-gray-100 pt-5">
          <label
            htmlFor="jobDescription"
            className="block text-base font-semibold text-gray-900"
          >
            Job Description <span className="text-red-500">*</span>
          </label>
          <textarea
            id="jobDescription"
            rows={6}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Outline day-to-day responsibilities, team setup, tech stack, and what success looks like in this role..."
            className="w-full resize-y rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm leading-relaxed text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </section>

        {/* Requirements */}
        <section className="space-y-3 border-t border-gray-100 pt-5">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Requirements
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Add bullet-point qualifications shown on the job details page.
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={requirementInput}
              onChange={(e) => setRequirementInput(e.target.value)}
              onKeyDown={handleRequirementKeyDown}
              placeholder="e.g. 1+ year experience with React and TypeScript"
              className="flex-1 rounded-xl border border-gray-300 px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="button"
              onClick={handleAddRequirement}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>

          {requirements.length > 0 && (
            <ul className="space-y-2">
              {requirements.map((item, idx) => (
                <li
                  key={`${item}-${idx}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm text-gray-800"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveRequirement(idx)}
                    aria-label="Remove requirement"
                    className="shrink-0 rounded-lg p-1 text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Required Skills */}
        <section className="space-y-3 border-t border-gray-100 pt-5">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Required Skills
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Used for seeker job recommendations. Separate multiple skills with
              commas or press Enter.
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={handleSkillKeyDown}
              placeholder="e.g. React, TypeScript, Node.js, MongoDB"
              className="flex-1 rounded-xl border border-gray-300 px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="button"
              onClick={handleAddSkills}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>

          {skills.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(skill)}
                    aria-label={`Remove ${skill}`}
                    className="rounded-full p-0.5 text-indigo-500 hover:bg-indigo-100 hover:text-indigo-800"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Form Error */}
        {formError && (
          <div className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </span>
            {needsCompanyLink && (
              <Link
                to="/employer/company"
                className="shrink-0 font-semibold text-red-800 underline hover:text-red-900"
              >
                Create Company Profile
              </Link>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-5">
          <Link
            to="/employer/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isEditing ? "Saving Changes..." : "Posting Job..."}
              </>
            ) : isEditing ? (
              <>
                <Save className="h-4 w-4" />
                Save Changes
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Post Job
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function PostJobPage() {
  const { id = "" } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const { user, loading: authLoading } = useAppSelector((state) => state.auth);

  const [reloadKey, setReloadKey] = useState(0);
  const [fetchState, setFetchState] = useState<JobFetchState>({
    key: "",
    job: null,
    error: "",
    notFound: false,
  });

  const requestKey = isEditMode ? `${id}|${reloadKey}` : "";
  const loading = authLoading || (isEditMode && fetchState.key !== requestKey);
  const loadedJob = isEditMode && !loading ? fetchState.job : null;
  const loadError = isEditMode && !loading ? fetchState.error : "";
  const notFound = isEditMode && !loading && fetchState.notFound;

  useEffect(() => {
    if (!isEditMode || !requestKey) return;
    let cancelled = false;

    api
      .get<JobMutationResponse>(`/jobs/${id}`)
      .then(({ data }) => {
        if (cancelled) return;
        setFetchState({
          key: requestKey,
          job: data.job,
          error: "",
          notFound: false,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        const status = isAxiosError(err) ? err.response?.status : undefined;
        setFetchState({
          key: requestKey,
          job: null,
          error: getErrorMessage(
            err,
            "Failed to load job details for editing. Please try again."
          ),
          notFound: status === 404,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [id, isEditMode, requestKey]);

  if (loading) {
    return <PostJobSkeleton />;
  }

  if (isEditMode && (loadError || !loadedJob)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <AlertCircle
            className={`mx-auto h-10 w-10 ${
              notFound ? "text-gray-400" : "text-red-500"
            }`}
          />
          <h1 className="mt-4 text-2xl font-bold text-gray-900">
            {notFound ? "Job not found" : "Unable to load job"}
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

  if (
    isEditMode &&
    loadedJob &&
    getEmployerId(loadedJob.employer) !== user?._id
  ) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-4 text-2xl font-bold text-gray-900">
            Not authorized
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            You can only edit job postings created by your employer account.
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

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/employer/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 transition hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      <div className="mt-4">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          {isEditMode ? "Edit Job Posting" : "Post a New Job"}
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          {isEditMode
            ? "Update role details, skills, compensation, or open/closed status."
            : "Publish a role to reach candidates and enable skill-based matching."}
        </p>
      </div>

      <JobForm
        key={isEditMode && loadedJob ? loadedJob._id : "create"}
        initialJob={loadedJob}
        hasCompany={Boolean(user?.company)}
        onJobUpdated={(updatedJob) => {
          setFetchState({
            key: requestKey,
            job: updatedJob,
            error: "",
            notFound: false,
          });
        }}
      />
    </div>
  );
}