import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  RefreshCw,
  Save,
  Upload,
  X,
} from "lucide-react";
import api from "../api/axios";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { fetchCurrentUser } from "../store/slices/authSlice";
import type { Company } from "../types";

const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

interface CompanyResponse {
  success: boolean;
  message?: string;
  company: Company;
}

interface LogoUploadResponse {
  success: boolean;
  message?: string;
  logoUrl: string;
}

interface CompanyFetchState {
  key: string;
  company: Company | null;
  error: string;
  notFound: boolean;
}

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (isAxiosError<{ message?: string }>(err)) {
    return err.response?.data?.message || err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
};

const getSafeWebsiteHref = (url?: string): string | null => {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z\d+\-.]*:/i.test(trimmed)) return null;
  return `https://${trimmed}`;
};

const validateLogoFile = (file: File): string => {
  if (!ALLOWED_LOGO_TYPES.has(file.type)) {
    return "Only JPG, PNG, and WebP images are allowed.";
  }
  if (file.size > MAX_LOGO_BYTES) {
    return "Logo image must be 5 MB or less.";
  }
  return "";
};

function CompanyProfileSkeleton() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-8 w-56 animate-pulse rounded bg-gray-200" />
      <div className="mt-2 h-4 w-80 animate-pulse rounded bg-gray-100" />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="h-64 animate-pulse rounded-2xl border border-gray-200 bg-white p-6" />
        <div className="h-96 animate-pulse rounded-2xl border border-gray-200 bg-white p-6 lg:col-span-2" />
      </div>
    </div>
  );
}

interface CompanyProfileFormProps {
  initialCompany: Company | null;
  onCompanySaved: (company: Company, isNew: boolean, message: string) => void;
  onLogoUploaded: (logoUrl: string, message: string) => void;
  onClearSuccess: () => void;
}

function CompanyProfileForm({
  initialCompany,
  onCompanySaved,
  onLogoUploaded,
  onClearSuccess,
}: CompanyProfileFormProps) {
  const isEditing = Boolean(initialCompany);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(initialCompany?.name || "");
  const [industry, setIndustry] = useState(initialCompany?.industry || "");
  const [location, setLocation] = useState(initialCompany?.location || "");
  const [website, setWebsite] = useState(initialCompany?.website || "");
  const [description, setDescription] = useState(
    initialCompany?.description || ""
  );

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [failedLogoUrl, setFailedLogoUrl] = useState("");

  const logoUrl = initialCompany?.logoUrl || "";
  const showLogoImage = Boolean(logoUrl) && failedLogoUrl !== logoUrl;
  const previewWebsiteHref = getSafeWebsiteHref(website);

  const handleLogoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !initialCompany || uploadingLogo) return;

    const validationError = validateLogoFile(file);
    if (validationError) {
      setLogoError(validationError);
      return;
    }

    setLogoError("");
    onClearSuccess();
    setUploadingLogo(true);

    try {
      const formData = new FormData();
      formData.append("logo", file);

      // Leave Content-Type unset so the browser attaches the multipart boundary.
      const { data } = await api.put<LogoUploadResponse>(
        "/companies/logo",
        formData
      );

      setFailedLogoUrl("");
      onLogoUploaded(
        data.logoUrl,
        data.message || "Company logo uploaded successfully."
      );
    } catch (err) {
      setLogoError(
        getErrorMessage(err, "Failed to upload company logo. Please try again.")
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;

    const trimmedName = name.trim();
    const trimmedIndustry = industry.trim();
    const trimmedLocation = location.trim();
    const trimmedWebsite = website.trim();
    const trimmedDescription = description.trim();

    if (!trimmedName) {
      setFormError("Company name is required.");
      return;
    }

    if (trimmedWebsite && !getSafeWebsiteHref(trimmedWebsite)) {
      setFormError("Please enter a valid http:// or https:// website URL.");
      return;
    }

    setFormError("");
    onClearSuccess();
    setSaving(true);

    try {
      if (isEditing) {
        const { data } = await api.put<CompanyResponse>("/companies/me", {
          name: trimmedName,
          industry: trimmedIndustry,
          location: trimmedLocation,
          website: trimmedWebsite,
          description: trimmedDescription,
        });

        setName(data.company.name || "");
        setIndustry(data.company.industry || "");
        setLocation(data.company.location || "");
        setWebsite(data.company.website || "");
        setDescription(data.company.description || "");

        onCompanySaved(
          data.company,
          false,
          data.message || "Company profile updated successfully."
        );
      } else {
        const payload: Record<string, string> = { name: trimmedName };
        if (trimmedIndustry) payload.industry = trimmedIndustry;
        if (trimmedLocation) payload.location = trimmedLocation;
        if (trimmedWebsite) payload.website = trimmedWebsite;
        if (trimmedDescription) payload.description = trimmedDescription;

        const { data } = await api.post<CompanyResponse>("/companies", payload);
        onCompanySaved(
          data.company,
          true,
          data.message || "Company profile created successfully."
        );
      }
    } catch (err) {
      setFormError(
        getErrorMessage(
          err,
          isEditing
            ? "Failed to update company profile. Please try again."
            : "Failed to create company profile. Please try again."
        )
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Logo & Preview Card */}
      <aside className="lg:col-span-1">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900">
            Company Logo
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Shown on job cards and detail pages across the portal.
          </p>

          <div className="mt-5 flex flex-col items-center">
            <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
              {showLogoImage ? (
                <img
                  src={logoUrl}
                  alt={name.trim() || "Company logo"}
                  onError={() => setFailedLogoUrl(logoUrl)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 className="h-10 w-10 text-gray-400" />
              )}

              {uploadingLogo && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/80">
                  <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleLogoChange(e)}
              className="hidden"
            />

            {isEditing ? (
              <>
                <button
                  type="button"
                  disabled={uploadingLogo}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {uploadingLogo ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      {logoUrl ? "Replace Logo" : "Upload Logo"}
                    </>
                  )}
                </button>
                <p className="mt-2 text-center text-[11px] text-gray-500">
                  JPG, PNG, or WebP — max 5 MB.
                </p>
              </>
            ) : (
              <div className="mt-4 w-full rounded-xl border border-dashed border-gray-300 bg-gray-50 p-3 text-center text-xs text-gray-600">
                Save your company details first to unlock logo upload.
              </div>
            )}

            {logoError && (
              <div className="mt-3 flex w-full items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{logoError}</span>
              </div>
            )}
          </div>

          {/* Live Summary Preview */}
          <div className="mt-6 border-t border-gray-100 pt-5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
              Card Preview
            </p>
            <p className="mt-2 truncate text-sm font-semibold text-gray-900">
              {name.trim() || "Your Company Name"}
            </p>
            {industry.trim() && (
              <p className="truncate text-xs text-gray-500">
                {industry.trim()}
              </p>
            )}
            <div className="mt-2.5 space-y-1.5 text-xs text-gray-600">
              {location.trim() && (
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span className="truncate">{location.trim()}</span>
                </p>
              )}
              {previewWebsiteHref && (
                <a
                  href={previewWebsiteHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  <Globe className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Visit website</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Company Details Form */}
      <section className="lg:col-span-2">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                {isEditing ? "Company Details" : "Create Your Company Profile"}
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                {isEditing
                  ? "Updates appear automatically on your job postings."
                  : "One company profile per employer account — required before posting jobs."}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                isEditing
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-amber-50 text-amber-700 ring-amber-200"
              }`}
            >
              {isEditing ? "Active" : "Setup"}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="companyName"
                className="block text-sm font-medium text-gray-800"
              >
                Company Name <span className="text-red-500">*</span>
              </label>
              <input
                id="companyName"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Acme Technologies"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="companyIndustry"
                className="block text-sm font-medium text-gray-800"
              >
                Industry
              </label>
              <input
                id="companyIndustry"
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g. Software, FinTech, EdTech"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="companyLocation"
                className="block text-sm font-medium text-gray-800"
              >
                Headquarters / Location
              </label>
              <input
                id="companyLocation"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Indore, India or Remote"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="companyWebsite"
                className="block text-sm font-medium text-gray-800"
              >
                Website
              </label>
              <input
                id="companyWebsite"
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="companyDescription"
                className="block text-sm font-medium text-gray-800"
              >
                About the Company
              </label>
              <textarea
                id="companyDescription"
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share what your company builds, team culture, and mission..."
                className="mt-1.5 w-full resize-y rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {formError && (
            <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-5">
            {isEditing ? (
              <Link
                to="/employer/post-job"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Post a Job
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <span className="text-xs text-gray-500">
                Required fields marked with <span className="text-red-500">*</span>
              </span>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isEditing ? "Saving..." : "Creating..."}
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {isEditing ? "Save Changes" : "Create Company Profile"}
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function CompanyProfilePage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const employerId = user?.role === "employer" ? user._id : "";

  const [reloadKey, setReloadKey] = useState(0);
  const [fetchState, setFetchState] = useState<CompanyFetchState>({
    key: "",
    company: null,
    error: "",
    notFound: false,
  });
  const [successMessage, setSuccessMessage] = useState("");

  const requestKey = employerId ? `${employerId}|${reloadKey}` : "";
  const loading = Boolean(requestKey) && fetchState.key !== requestKey;
  const company = loading ? null : fetchState.company;
  const loadError = loading ? "" : fetchState.error;

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;

    api
      .get<CompanyResponse>("/companies/me")
      .then(({ data }) => {
        if (cancelled) return;
        setFetchState({
          key: requestKey,
          company: data.company,
          error: "",
          notFound: false,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        const status = isAxiosError(err) ? err.response?.status : undefined;
        if (status === 404) {
          setFetchState({
            key: requestKey,
            company: null,
            error: "",
            notFound: true,
          });
          return;
        }
        setFetchState({
          key: requestKey,
          company: null,
          error: getErrorMessage(
            err,
            "Failed to load your company profile. Please try again."
          ),
          notFound: false,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const handleCompanySaved = (
    savedCompany: Company,
    isNew: boolean,
    message: string
  ) => {
    setFetchState({
      key: requestKey,
      company: savedCompany,
      error: "",
      notFound: false,
    });
    setSuccessMessage(message);
    if (isNew) {
      void dispatch(fetchCurrentUser());
    }
  };

  const handleLogoUploaded = (logoUrl: string, message: string) => {
    setFetchState((prev) => ({
      ...prev,
      company: prev.company ? { ...prev.company, logoUrl } : prev.company,
    }));
    setSuccessMessage(message);
  };

  if (loading) {
    return <CompanyProfileSkeleton />;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Company Profile
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage your organization details and logo displayed to candidates.
          </p>
        </div>

        <Link
          to="/employer/dashboard"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
        >
          Dashboard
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

      {/* Content */}
      {loadError ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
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
      ) : (
        <CompanyProfileForm
          key={company?._id || "new"}
          initialCompany={company}
          onCompanySaved={handleCompanySaved}
          onLogoUploaded={handleLogoUploaded}
          onClearSuccess={() => setSuccessMessage("")}
        />
      )}
    </div>
  );
}