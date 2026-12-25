import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { AxiosError } from "axios";
import api from "../api/axios";
import ChangePasswordForm from "../components/ChangePasswordForm";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { updateUserFields } from "../store/slices/authSlice";
import type { User } from "../types";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_RESUME_EXTENSIONS = [".pdf", ".doc", ".docx"];
const ALLOWED_RESUME_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

interface FeedbackBanner {
  type: "success" | "error";
  text: string;
}

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof AxiosError) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
};

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getFileExtension = (fileName: string): string => {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : "";
};

const getResumeDisplayName = (url: string): string => {
  const rawName = url.split("/").pop()?.split("?")[0] || "Resume";
  try {
    return decodeURIComponent(rawName);
  } catch {
    return rawName;
  }
};

const getResumeTypeLabel = (url: string): string => {
  const ext = getFileExtension(getResumeDisplayName(url));
  if (ext === ".pdf") return "PDF";
  if (ext === ".docx") return "DOCX";
  if (ext === ".doc") return "DOC";
  return "FILE";
};

const mergeSkills = (existing: string[], raw: string): string[] => {
  const incoming = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set(existing.map((s) => s.toLowerCase()));
  const merged = [...existing];

  for (const item of incoming) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
};

const calculateCompleteness = (user: User): number => {
  const checks = [
    Boolean(user.avatarUrl),
    Boolean(user.phone?.trim()),
    Boolean(user.headline?.trim()),
    Boolean(user.location?.trim()),
    Boolean(user.bio?.trim()),
    Boolean(user.skills && user.skills.length > 0),
    Boolean(user.experience?.trim()),
    Boolean(user.education?.trim()),
    Boolean(user.resumeUrl),
  ];
  const filled = checks.filter(Boolean).length;
  return Math.round((filled / checks.length) * 100);
};

function StatusAlert({ feedback }: { feedback: FeedbackBanner | null }) {
  if (!feedback) return null;
  const styles =
    feedback.type === "success"
      ? "border-green-200 bg-green-50 text-green-800"
      : "border-red-200 bg-red-50 text-red-700";

  return (
    <div
      role="status"
      className={`rounded-lg border px-3.5 py-2.5 text-sm ${styles}`}
    >
      {feedback.text}
    </div>
  );
}

export default function SeekerProfilePage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);

  const syncedUserIdRef = useRef<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [headline, setHeadline] = useState("");
  const [location, setLocation] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [experience, setExperience] = useState("");
  const [education, setEducation] = useState("");

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<FeedbackBanner | null>(
    null
  );

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarFeedback, setAvatarFeedback] = useState<FeedbackBanner | null>(
    null
  );

  const [uploadingResume, setUploadingResume] = useState(false);
  const [deletingResume, setDeletingResume] = useState(false);
  const [confirmDeleteResume, setConfirmDeleteResume] = useState(false);
  const [resumeFeedback, setResumeFeedback] = useState<FeedbackBanner | null>(
    null
  );

  useEffect(() => {
    if (!user || syncedUserIdRef.current === user._id) return;
    syncedUserIdRef.current = user._id;

    setName(user.name || "");
    setPhone(user.phone || "");
    setHeadline(user.headline || "");
    setLocation(user.location || "");
    setBio(user.bio || "");
    setSkills(user.skills || []);
    setExperience(user.experience || "");
    setEducation(user.education || "");
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-gray-500">
        Loading profile...
      </div>
    );
  }

  const completeness = calculateCompleteness(user);

  const handleAddSkills = () => {
    if (!skillInput.trim()) return;
    setSkills((prev) => mergeSkills(prev, skillInput));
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

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setAvatarFeedback(null);

    if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      setAvatarFeedback({
        type: "error",
        text: "Only JPEG, PNG, and WebP images are allowed.",
      });
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setAvatarFeedback({
        type: "error",
        text: "Image must be 5 MB or smaller.",
      });
      return;
    }

    const formData = new FormData();
    formData.append("avatar", file);

    setUploadingAvatar(true);
    try {
      const { data } = await api.put<{
        success: boolean;
        message: string;
        avatarUrl: string;
      }>("/users/avatar", formData);

      dispatch(updateUserFields({ avatarUrl: data.avatarUrl }));
      setAvatarFeedback({
        type: "success",
        text: data.message || "Avatar uploaded successfully.",
      });
    } catch (err) {
      setAvatarFeedback({
        type: "error",
        text: getErrorMessage(err, "Failed to upload avatar."),
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleResumeChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setResumeFeedback(null);
    setConfirmDeleteResume(false);

    const ext = getFileExtension(file.name);
    const mime = file.type.toLowerCase();
    const isValidExt = ALLOWED_RESUME_EXTENSIONS.includes(ext);
    const isValidMime =
      !mime ||
      ALLOWED_RESUME_MIME_TYPES.includes(mime) ||
      mime === "application/octet-stream";

    if (!isValidExt || !isValidMime) {
      setResumeFeedback({
        type: "error",
        text: "Only PDF, DOC, and DOCX files are allowed.",
      });
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setResumeFeedback({
        type: "error",
        text: "Resume must be 5 MB or smaller.",
      });
      return;
    }

    const formData = new FormData();
    formData.append("resume", file);

    setUploadingResume(true);
    try {
      const { data } = await api.put<{
        success: boolean;
        message: string;
        resumeUrl: string;
      }>("/users/resume", formData);

      dispatch(updateUserFields({ resumeUrl: data.resumeUrl }));
      setResumeFeedback({
        type: "success",
        text: data.message || "Resume uploaded successfully.",
      });
    } catch (err) {
      setResumeFeedback({
        type: "error",
        text: getErrorMessage(err, "Failed to upload resume."),
      });
    } finally {
      setUploadingResume(false);
    }
  };

  const handleDeleteResume = async () => {
    setResumeFeedback(null);
    setDeletingResume(true);
    try {
      const { data } = await api.delete<{
        success: boolean;
        message: string;
        resumeUrl: null;
      }>("/users/resume");

      dispatch(updateUserFields({ resumeUrl: undefined }));
      setConfirmDeleteResume(false);
      setResumeFeedback({
        type: "success",
        text: data.message || "Resume deleted successfully.",
      });
    } catch (err) {
      setResumeFeedback({
        type: "error",
        text: getErrorMessage(err, "Failed to delete resume."),
      });
    } finally {
      setDeletingResume(false);
    }
  };

  const handleProfileSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileFeedback(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setProfileFeedback({
        type: "error",
        text: "Name cannot be empty.",
      });
      return;
    }

    const finalSkills = skillInput.trim()
      ? mergeSkills(skills, skillInput)
      : skills;

    if (skillInput.trim()) {
      setSkills(finalSkills);
      setSkillInput("");
    }

    setSavingProfile(true);
    try {
      const { data } = await api.put<{
        success: boolean;
        message: string;
        user: User;
      }>("/users/profile", {
        name: trimmedName,
        phone: phone.trim(),
        headline: headline.trim(),
        location: location.trim(),
        bio: bio.trim(),
        skills: finalSkills,
        experience: experience.trim(),
        education: education.trim(),
      });

      const updated = data.user;
      dispatch(
        updateUserFields({
          name: updated.name,
          phone: updated.phone,
          headline: updated.headline,
          location: updated.location,
          bio: updated.bio,
          skills: updated.skills,
          experience: updated.experience,
          education: updated.education,
        })
      );

      setName(updated.name || "");
      setPhone(updated.phone || "");
      setHeadline(updated.headline || "");
      setLocation(updated.location || "");
      setBio(updated.bio || "");
      setSkills(updated.skills || []);
      setExperience(updated.experience || "");
      setEducation(updated.education || "");

      setProfileFeedback({
        type: "success",
        text: data.message || "Profile updated successfully.",
      });
    } catch (err) {
      setProfileFeedback({
        type: "error",
        text: getErrorMessage(err, "Failed to update profile."),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header & Completeness */}
      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-20 w-20 rounded-full object-cover ring-2 ring-gray-100"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-50 text-xl font-bold text-indigo-600 ring-2 ring-indigo-50">
                {getInitials(user.name)}
              </div>
            )}

            <div>
              <h1 className="text-2xl font-bold text-gray-900">{user.name}</h1>
              <p className="text-sm text-gray-600">
                {user.headline || "Add a headline to stand out to recruiters"}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <span>{user.email}</span>
                {user.location && (
                  <>
                    <span aria-hidden="true">•</span>
                    <span>{user.location}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadingAvatar}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {uploadingAvatar
                ? "Uploading..."
                : user.avatarUrl
                  ? "Change Photo"
                  : "Upload Photo"}
            </button>
            <p className="text-xs text-gray-400">JPEG, PNG, or WebP • Max 5 MB</p>
          </div>
        </div>

        {avatarFeedback && (
          <div className="mt-4">
            <StatusAlert feedback={avatarFeedback} />
          </div>
        )}

        <div className="mt-6 border-t border-gray-100 pt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-gray-600">
            <span>Profile completeness</span>
            <span>{completeness}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${completeness}%` }}
            />
          </div>
        </div>
      </section>

      {/* Resume Management */}
      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Resume</h2>
            <p className="mt-0.5 text-sm text-gray-500">
              Upload your latest resume (PDF, DOC, or DOCX • Max 5 MB) for quick
              applications.
            </p>
          </div>

          <input
            ref={resumeInputRef}
            type="file"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleResumeChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => resumeInputRef.current?.click()}
            disabled={uploadingResume || deletingResume}
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {uploadingResume
              ? "Uploading..."
              : user.resumeUrl
                ? "Replace Resume"
                : "Upload Resume"}
          </button>
        </div>

        {resumeFeedback && (
          <div className="mt-4">
            <StatusAlert feedback={resumeFeedback} />
          </div>
        )}

        <div className="mt-4">
          {user.resumeUrl ? (
            <div className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600">
                  {getResumeTypeLabel(user.resumeUrl)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900">
                    {getResumeDisplayName(user.resumeUrl)}
                  </p>
                  <p className="text-xs text-gray-500">
                    Saved to your seeker profile
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <a
                  href={user.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
                >
                  View / Download
                </a>

                {confirmDeleteResume ? (
                  <>
                    <button
                      type="button"
                      onClick={handleDeleteResume}
                      disabled={deletingResume}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-60"
                    >
                      {deletingResume ? "Deleting..." : "Confirm Delete"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteResume(false)}
                      disabled={deletingResume}
                      className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteResume(true)}
                    disabled={uploadingResume || deletingResume}
                    className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center">
              <svg
                className="mx-auto h-8 w-8 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m6.75 12-3-3m0 0-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
                />
              </svg>
              <p className="mt-2 text-sm font-medium text-gray-700">
                No resume uploaded yet
              </p>
              <p className="mt-0.5 text-xs text-gray-500">
                Attach a PDF, DOC, or DOCX so employers can review your profile.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Profile Details Form */}
      <form
        onSubmit={handleProfileSubmit}
        className="space-y-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
      >
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Profile Details
          </h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Keep your contact information, skills, and background up to date.
          </p>
        </div>

        <StatusAlert feedback={profileFeedback} />

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="name"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Email Address
            </label>
            <input
              id="email"
              type="email"
              value={user.email}
              disabled
              className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-100 px-3.5 py-2 text-sm text-gray-500"
            />
          </div>

          <div>
            <label
              htmlFor="phone"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Phone Number
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="location"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Location
            </label>
            <input
              id="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, State"
              className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="headline"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Professional Headline
          </label>
          <input
            id="headline"
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Full Stack MERN Developer | React & TypeScript"
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="bio"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Bio / Summary
          </label>
          <textarea
            id="bio"
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share a short overview of your experience, strengths, and the roles you are targeting."
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="skill-input"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Skills
          </label>
          <div className="flex gap-2">
            <input
              id="skill-input"
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={handleSkillKeyDown}
              placeholder="Type a skill (or comma-separated list) and press Enter"
              className="flex-1 rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddSkills}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Add
            </button>
          </div>

          {skills.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(skill)}
                    aria-label={`Remove ${skill}`}
                    className="rounded-full text-indigo-500 transition hover:text-indigo-800"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="experience"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Experience
          </label>
          <textarea
            id="experience"
            rows={4}
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            placeholder="List relevant work experience, internships, or key projects."
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="education"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Education
          </label>
          <textarea
            id="education"
            rows={3}
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            placeholder="Degree, college/university, and graduation year."
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end border-t border-gray-100 pt-4">
          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {savingProfile ? "Saving..." : "Save Profile"}
          </button>
        </div>
      </form>

      {/* Change Password Card */}
      <ChangePasswordForm />
    </div>
  );
}