import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Banknote,
  Briefcase,
  Building2,
  Clock,
  Layers,
  MapPin,
  Sparkles,
} from "lucide-react";
import type { ExperienceLevel, Job, JobType, RecommendedJob } from "../types";

interface JobCardProps {
  job: Job | RecommendedJob;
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

const formatPostedDate = (dateString?: string): string => {
  if (!dateString) return "Recently";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Recently";

  const diffMs = Math.max(0, Date.now() - date.getTime());
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "1d ago";
  if (diffDays < 30) return `${diffDays}d ago`;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};

const isRecommendedJob = (job: Job | RecommendedJob): job is RecommendedJob =>
  "matchScore" in job && typeof job.matchScore === "number";

const getCompanyInfo = (company: Job["company"]) =>
  typeof company === "object" && company !== null ? company : null;

const getMatchBadgeClasses = (score: number): string => {
  if (score >= 75) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  if (score >= 50) {
    return "bg-indigo-50 text-indigo-700 ring-indigo-200";
  }
  return "bg-amber-50 text-amber-700 ring-amber-200";
};

export default function JobCard({ job }: JobCardProps) {
  const [logoError, setLogoError] = useState(false);

  const company = getCompanyInfo(job.company);
  const recommended = isRecommendedJob(job);
  const matchedSkillSet = new Set(
    recommended ? job.matchedSkills.map((s) => s.toLowerCase()) : []
  );

  const sortedSkills = recommended
    ? [
        ...job.skills.filter((s) => matchedSkillSet.has(s.toLowerCase())),
        ...job.skills.filter((s) => !matchedSkillSet.has(s.toLowerCase())),
      ]
    : job.skills;

  const visibleSkills = sortedSkills.slice(0, 4);
  const remainingSkillsCount = Math.max(
    0,
    sortedSkills.length - visibleSkills.length
  );

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md">
      <div className="flex flex-1 flex-col pb-5">
        {/* Header: company + match/status badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
              {company?.logoUrl && !logoError ? (
                <img
                  src={company.logoUrl}
                  alt={company.name}
                  onError={() => setLogoError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 className="h-5 w-5 text-gray-400" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-gray-700">
                {company?.name || "Company"}
              </p>
              {company?.industry && (
                <p className="truncate text-xs text-gray-500">
                  {company.industry}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {recommended && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${getMatchBadgeClasses(job.matchScore)}`}
              >
                <Sparkles className="h-3 w-3" />
                {job.matchScore}% Match
              </span>
            )}
            {job.status === "closed" && (
              <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200">
                Closed
              </span>
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="mt-4 text-lg font-semibold leading-snug text-gray-900 group-hover:text-indigo-600">
          <Link to={`/jobs/${job._id}`} className="line-clamp-1">
            {job.title}
          </Link>
        </h3>

        {/* Metadata */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-600">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-gray-400" />
            <span className="max-w-40 truncate">{job.location}</span>
            {recommended && job.locationMatch && (
              <span className="ml-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                Near you
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-1">
            <Briefcase className="h-3.5 w-3.5 text-gray-400" />
            {JOB_TYPE_LABELS[job.jobType] || job.jobType}
          </span>
          <span className="inline-flex items-center gap-1">
            <Layers className="h-3.5 w-3.5 text-gray-400" />
            {EXPERIENCE_LABELS[job.experienceLevel] || job.experienceLevel}
          </span>
        </div>

        {/* Salary */}
        <div className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-gray-800">
          <Banknote className="h-4 w-4 shrink-0 text-indigo-500" />
          <span>{formatSalary(job.salaryMin, job.salaryMax)}</span>
        </div>

        {/* Skills */}
        {visibleSkills.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {visibleSkills.map((skill, index) => {
              const isMatched = matchedSkillSet.has(skill.toLowerCase());
              return (
                <span
                  key={`${skill}-${index}`}
                  className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                    isMatched
                      ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {skill}
                </span>
              );
            })}
            {remainingSkillsCount > 0 && (
              <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                +{remainingSkillsCount} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-auto flex items-center justify-between border-t border-gray-100 pt-4">
        <span className="inline-flex items-center gap-1 text-xs text-gray-500">
          <Clock className="h-3.5 w-3.5" />
          {formatPostedDate(job.createdAt)}
        </span>
        <Link
          to={`/jobs/${job._id}`}
          className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition hover:text-indigo-700"
        >
          View Details
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}