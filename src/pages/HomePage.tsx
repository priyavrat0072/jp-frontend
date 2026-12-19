import { Link } from "react-router-dom";
import { ArrowRight, Building2, FileCheck2, Search } from "lucide-react";
import { useAppSelector } from "../store/hooks";

export default function HomePage() {
  const { user } = useAppSelector((state) => state.auth);

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
          HireFlow Job Portal &amp; ATS
        </span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
          Connect top talent with growing teams.
        </h1>
        <p className="mt-4 text-lg text-gray-600">
          Search open roles, track every application stage, and manage hiring
          pipelines with automated status updates in one workspace.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          {!user && (
            <>
              <Link
                to="/jobs"
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <span>Browse Jobs</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="rounded-lg border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Create Free Account
              </Link>
            </>
          )}

          {user?.role === "seeker" && (
            <>
              <Link
                to="/jobs"
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <span>Browse Jobs</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/seeker/applications"
                className="rounded-lg border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                View My Applications
              </Link>
            </>
          )}

          {user?.role === "employer" && (
            <>
              <Link
                to="/employer/dashboard"
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/employer/post-job"
                className="rounded-lg border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Post a Job
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="mt-16 grid gap-6 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Search className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-gray-900">
            Focused Job Discovery
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Filter listings by role type, experience level, location, and
            required skills.
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-gray-900">
            Live Status Tracking
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Follow applications from applied through shortlisted, interview, and
            hired with email alerts.
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Building2 className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-gray-900">
            Built-In Employer ATS
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Manage company profiles, publish roles, review resumes, and move
            candidates across stages.
          </p>
        </div>
      </div>
    </div>
  );
}