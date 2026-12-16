export type UserRole = "seeker" | "employer";

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  headline?: string;
  location?: string;
  skills?: string[];
  experience?: string;
  education?: string;
  resumeUrl?: string;
  company?: string;
}

export interface Company {
  _id: string;
  owner: string | Pick<User, "_id" | "name" | "email" | "avatarUrl">;
  name: string;
  description?: string;
  website?: string;
  location?: string;
  industry?: string;
  logoUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type JobType =
  | "full-time"
  | "part-time"
  | "contract"
  | "internship"
  | "remote";

export type ExperienceLevel = "entry" | "mid" | "senior" | "lead";
export type JobStatus = "open" | "closed";

export interface Job {
  _id: string;
  company: string | Pick<Company, "_id" | "name" | "logoUrl" | "location" | "industry" | "description" | "website">;
  employer: string | Pick<User, "_id" | "name" | "email" | "avatarUrl">;
  title: string;
  description: string;
  requirements: string[];
  skills: string[];
  salaryMin?: number;
  salaryMax?: number;
  location: string;
  jobType: JobType;
  experienceLevel: ExperienceLevel;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus =
  | "applied"
  | "shortlisted"
  | "interview"
  | "rejected"
  | "hired";

export interface Application {
  _id: string;
  job: string | Job;
  applicant: string | User;
  resumeUrl: string;
  coverNote?: string;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
}