import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import api from "../api/axios";
import JobCard from "../components/JobCard";
import { useAppSelector } from "../store/hooks";
import type {
  ExperienceLevel,
  Job,
  JobType,
  JobsResponse,
  RecommendedJob,
  RecommendedJobsResponse,
} from "../types";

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

const JOBS_PER_PAGE = 9;

interface JobsFetchState {
  key: string;
  jobs: Job[];
  total: number;
  pages: number;
  error: string;
}

interface RecommendationsFetchState {
  key: string;
  jobs: RecommendedJob[];
  hasSkills: boolean;
  message: string;
  error: string;
}

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (isAxiosError<{ message?: string }>(err)) {
    return err.response?.data?.message || err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
};

const getVisiblePages = (current: number, total: number): number[] => {
  if (total <= 5) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const start = Math.max(1, Math.min(current - 2, total - 4));
  return Array.from({ length: 5 }, (_, idx) => start + idx);
};

function JobsSkeleton({ count }: { count: number }) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-gray-200 bg-white p-5"
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-gray-200" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-2/3 rounded bg-gray-200" />
              <div className="h-3 w-1/3 rounded bg-gray-100" />
            </div>
          </div>
          <div className="mt-5 h-5 w-4/5 rounded bg-gray-200" />
          <div className="mt-3 flex gap-3">
            <div className="h-3.5 w-20 rounded bg-gray-100" />
            <div className="h-3.5 w-16 rounded bg-gray-100" />
          </div>
          <div className="mt-4 h-4 w-1/2 rounded bg-gray-200" />
          <div className="mt-4 flex gap-2">
            <div className="h-5 w-14 rounded bg-gray-100" />
            <div className="h-5 w-16 rounded bg-gray-100" />
            <div className="h-5 w-12 rounded bg-gray-100" />
          </div>
          <div className="mt-6 flex justify-between border-t border-gray-100 pt-4">
            <div className="h-3.5 w-14 rounded bg-gray-100" />
            <div className="h-4 w-24 rounded bg-gray-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function JobsPage() {
  const { user } = useAppSelector((state) => state.auth);
  const [searchParams, setSearchParams] = useSearchParams();

  const searchParam = searchParams.get("search")?.trim() || "";
  const locationParam = searchParams.get("location")?.trim() || "";
  const rawJobType = searchParams.get("jobType")?.trim() || "";
  const jobTypeParam = JOB_TYPE_OPTIONS.some((o) => o.value === rawJobType)
    ? (rawJobType as JobType)
    : "";
  const rawExperience = searchParams.get("experienceLevel")?.trim() || "";
  const experienceParam = EXPERIENCE_OPTIONS.some(
    (o) => o.value === rawExperience
  )
    ? (rawExperience as ExperienceLevel)
    : "";
  const minSalaryParam = searchParams.get("minSalary")?.trim() || "";
  const pageParam = Math.max(1, Number(searchParams.get("page")) || 1);

  const [jobsReloadKey, setJobsReloadKey] = useState(0);
  const [recReloadKey, setRecReloadKey] = useState(0);

  const [jobsState, setJobsState] = useState<JobsFetchState>({
    key: "",
    jobs: [],
    total: 0,
    pages: 1,
    error: "",
  });

  const [recState, setRecState] = useState<RecommendationsFetchState>({
    key: "",
    jobs: [],
    hasSkills: true,
    message: "",
    error: "",
  });

  const isSeeker = user?.role === "seeker";
  const seekerId = isSeeker ? user?._id || "" : "";
  const seekerSkillsKey = isSeeker
    ? (user?.skills || []).join(",").toLowerCase()
    : "";
  const seekerLocationKey = isSeeker
    ? (user?.location || "").trim().toLowerCase()
    : "";

  const hasActiveFilters = Boolean(
    searchParam ||
      locationParam ||
      jobTypeParam ||
      experienceParam ||
      minSalaryParam
  );

  const jobsRequestKey = `${searchParam}|${locationParam}|${jobTypeParam}|${experienceParam}|${minSalaryParam}|${pageParam}|${jobsReloadKey}`;
  const jobsLoading = jobsState.key !== jobsRequestKey;
  const jobs = jobsLoading ? [] : jobsState.jobs;
  const totalJobs = jobsLoading ? 0 : jobsState.total;
  const totalPages = jobsLoading ? 1 : jobsState.pages;
  const jobsError = jobsLoading ? "" : jobsState.error;

  const shouldShowRecs =
    Boolean(seekerId) && !hasActiveFilters && pageParam === 1;
  const recRequestKey = seekerId
    ? `${seekerId}|${seekerSkillsKey}|${seekerLocationKey}|${recReloadKey}`
    : "";
  const recLoading = shouldShowRecs && recState.key !== recRequestKey;
  const recommendedJobs =
    shouldShowRecs && !recLoading ? recState.jobs : [];
  const recHasSkills =
    shouldShowRecs && !recLoading ? recState.hasSkills : true;
  const recMessage = shouldShowRecs && !recLoading ? recState.message : "";
  const recError = shouldShowRecs && !recLoading ? recState.error : "";

  const updateParams = (updates: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (!value || (key === "page" && value === "1")) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    });
    setSearchParams(next);
  };

  // Fetch main job board
  useEffect(() => {
    let cancelled = false;

    const params: Record<string, string | number> = {
      page: pageParam,
      limit: JOBS_PER_PAGE,
    };
    if (searchParam) params.search = searchParam;
    if (locationParam) params.location = locationParam;
    if (jobTypeParam) params.jobType = jobTypeParam;
    if (experienceParam) params.experienceLevel = experienceParam;
    if (minSalaryParam && Number(minSalaryParam) > 0) {
      params.minSalary = Number(minSalaryParam);
    }

    api
      .get<JobsResponse>("/jobs", { params })
      .then(({ data }) => {
        if (cancelled) return;
        setJobsState({
          key: jobsRequestKey,
          jobs: data.jobs,
          total: data.total,
          pages: Math.max(1, data.pages),
          error: "",
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setJobsState({
          key: jobsRequestKey,
          jobs: [],
          total: 0,
          pages: 1,
          error: getErrorMessage(err, "Failed to load jobs. Please try again."),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [
    jobsRequestKey,
    searchParam,
    locationParam,
    jobTypeParam,
    experienceParam,
    minSalaryParam,
    pageParam,
  ]);

  // Fetch personalized recommendations for logged-in seekers
  useEffect(() => {
    if (!shouldShowRecs || !recRequestKey) return;

    let cancelled = false;

    api
      .get<RecommendedJobsResponse>("/jobs/recommendations", {
        params: { limit: 6 },
      })
      .then(({ data }) => {
        if (cancelled) return;
        setRecState({
          key: recRequestKey,
          jobs: data.jobs,
          hasSkills: data.hasSkills,
          message: data.message || "",
          error: "",
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setRecState({
          key: recRequestKey,
          jobs: [],
          hasSkills: true,
          message: "",
          error: getErrorMessage(
            err,
            "Could not load job recommendations right now."
          ),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [shouldShowRecs, recRequestKey]);

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const nextSearch = String(formData.get("search") || "").trim();
    const nextLocation = String(formData.get("location") || "").trim();
    const rawSalary = String(formData.get("minSalary") || "").trim();
    const numericSalary = Number(rawSalary);
    const nextMinSalary =
      rawSalary && !Number.isNaN(numericSalary) && numericSalary > 0
        ? String(numericSalary)
        : "";

    // Normalize DOM inputs if submitted values collapse to the current URL params
    const searchEl = e.currentTarget.elements.namedItem(
      "search"
    ) as HTMLInputElement | null;
    const locationEl = e.currentTarget.elements.namedItem(
      "location"
    ) as HTMLInputElement | null;
    const salaryEl = e.currentTarget.elements.namedItem(
      "minSalary"
    ) as HTMLInputElement | null;

    if (searchEl && nextSearch === searchParam) searchEl.value = nextSearch;
    if (locationEl && nextLocation === locationParam) {
      locationEl.value = nextLocation;
    }
    if (salaryEl && nextMinSalary === minSalaryParam) {
      salaryEl.value = nextMinSalary;
    }

    updateParams({
      search: nextSearch,
      location: nextLocation,
      minSalary: nextMinSalary,
      page: "1",
    });
  };

  const handleClearFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === pageParam) return;
    updateParams({ page: String(nextPage) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const activeChips: { key: string; label: string }[] = [];
  if (searchParam) activeChips.push({ key: "search", label: `"${searchParam}"` });
  if (locationParam) {
    activeChips.push({ key: "location", label: `Location: ${locationParam}` });
  }
  if (jobTypeParam) {
    const label =
      JOB_TYPE_OPTIONS.find((o) => o.value === jobTypeParam)?.label ||
      jobTypeParam;
    activeChips.push({ key: "jobType", label });
  }
  if (experienceParam) {
    const label =
      EXPERIENCE_OPTIONS.find((o) => o.value === experienceParam)?.label ||
      experienceParam;
    activeChips.push({ key: "experienceLevel", label });
  }
  if (minSalaryParam) {
    activeChips.push({
      key: "minSalary",
      label: `Min Salary: ₹${Number(minSalaryParam).toLocaleString("en-IN")}`,
    });
  }

  const visiblePages = getVisiblePages(pageParam, totalPages);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Find your next role
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Search open positions by title, skill, location, and compensation.
          </p>
        </div>
        {!jobsLoading && !jobsError && (
          <p className="text-sm font-medium text-gray-600">
            {totalJobs} {totalJobs === 1 ? "open role" : "open roles"} found
          </p>
        )}
      </div>

      {/* Search & Filter Panel */}
      <form
        onSubmit={handleSearchSubmit}
        className="mt-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              key={searchParam}
              type="text"
              name="search"
              defaultValue={searchParam}
              placeholder="Job title, skill (e.g. React, Node.js), or keyword"
              className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="relative md:col-span-4">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              key={locationParam}
              type="text"
              name="location"
              defaultValue={locationParam}
              placeholder="City or Remote"
              className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              <Search className="h-4 w-4" />
              Search Jobs
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </span>

          <select
            aria-label="Job Type"
            value={jobTypeParam}
            onChange={(e) =>
              updateParams({ jobType: e.target.value, page: "1" })
            }
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Job Types</option>
            {JOB_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Experience Level"
            value={experienceParam}
            onChange={(e) =>
              updateParams({ experienceLevel: e.target.value, page: "1" })
            }
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Experience Levels</option>
            {EXPERIENCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <input
            key={minSalaryParam}
            type="number"
            name="minSalary"
            min={0}
            step={50000}
            defaultValue={minSalaryParam}
            placeholder="Min salary (₹)"
            className="w-40 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
            >
              <X className="h-3.5 w-3.5" />
              Clear all
            </button>
          )}
        </div>

        {/* Active filter chips */}
        {activeChips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => updateParams({ [chip.key]: "", page: "1" })}
                className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
              >
                {chip.label}
                <X className="h-3 w-3" />
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Recommended for You (Seekers on unfiltered page 1) */}
      {shouldShowRecs && (
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Recommended for You
                </h2>
                <p className="text-xs text-gray-500">
                  Matched against the skills and location on your profile
                </p>
              </div>
            </div>
            <Link
              to="/seeker/profile"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Update skills
            </Link>
          </div>

          {recLoading ? (
            <JobsSkeleton count={3} />
          ) : recError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {recError}
              </span>
              <button
                type="button"
                onClick={() => setRecReloadKey((k) => k + 1)}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : !recHasSkills ? (
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-indigo-950">
                  Unlock personalized job matches
                </p>
                <p className="mt-0.5 text-sm text-indigo-800/80">
                  {recMessage ||
                    "Add skills to your profile to see roles ranked by how well they fit."}
                </p>
              </div>
              <Link
                to="/seeker/profile"
                className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Add Skills
              </Link>
            </div>
          ) : recommendedJobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-6 text-sm text-gray-600">
              No unapplied skill matches right now. Explore all open roles below
              or add more skills in your{" "}
              <Link
                to="/seeker/profile"
                className="font-semibold text-indigo-600 hover:underline"
              >
                profile
              </Link>
              .
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {recommendedJobs.map((job) => (
                <JobCard key={job._id} job={job} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* All Jobs Section */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            {hasActiveFilters ? "Filtered Results" : "All Open Jobs"}
          </h2>
          {totalPages > 1 && !jobsLoading && !jobsError && (
            <span className="text-xs text-gray-500">
              Page {pageParam} of {totalPages}
            </span>
          )}
        </div>

        {jobsLoading ? (
          <JobsSkeleton count={6} />
        ) : jobsError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
            <p className="mt-2 text-sm font-medium text-red-800">{jobsError}</p>
            <button
              type="button"
              onClick={() => setJobsReloadKey((k) => k + 1)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 transition hover:bg-red-100"
            >
              <RefreshCw className="h-4 w-4" />
              Try Again
            </button>
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
            <Briefcase className="mx-auto h-10 w-10 text-gray-300" />
            <h3 className="mt-3 text-base font-semibold text-gray-900">
              No matching jobs found
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {hasActiveFilters
                ? "Try broadening your search terms or clearing a few filters."
                : "There are no open positions posted yet. Check back soon."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {jobs.map((job) => (
                <JobCard key={job._id} job={job} />
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="mt-8 flex items-center justify-center gap-1.5"
              >
                <button
                  type="button"
                  disabled={pageParam <= 1}
                  onClick={() => handlePageChange(pageParam - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>

                {visiblePages.map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => handlePageChange(pageNum)}
                    aria-current={pageNum === pageParam ? "page" : undefined}
                    className={`h-9 w-9 rounded-lg text-sm font-medium transition ${
                      pageNum === pageParam
                        ? "bg-indigo-600 text-white"
                        : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={pageParam >= totalPages}
                  onClick={() => handlePageChange(pageParam + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}