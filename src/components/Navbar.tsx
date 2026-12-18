import { Link, useNavigate } from "react-router-dom";
import {
  Briefcase,
  Building2,
  FileText,
  LogOut,
  PlusCircle,
  User as UserIcon,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { logout } from "../store/slices/authSlice";

export default function Navbar() {
  const { user } = useAppSelector((state) => state.auth);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const handleLogout = () => {
    dispatch(logout());
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-bold text-indigo-600"
        >
          <Briefcase className="h-6 w-6" />
          <span>HireFlow</span>
        </Link>

        <nav className="flex items-center gap-5 text-sm font-medium text-gray-700">
          {(!user || user.role === "seeker") && (
            <Link to="/jobs" className="hover:text-indigo-600">
              Browse Jobs
            </Link>
          )}

          {user?.role === "seeker" && (
            <>
              <Link
                to="/seeker/applications"
                className="flex items-center gap-1 hover:text-indigo-600"
              >
                <FileText className="h-4 w-4" />
                <span>My Applications</span>
              </Link>
              <Link
                to="/seeker/profile"
                className="flex items-center gap-1 hover:text-indigo-600"
              >
                <UserIcon className="h-4 w-4" />
                <span>Profile</span>
              </Link>
            </>
          )}

          {user?.role === "employer" && (
            <>
              <Link
                to="/employer/dashboard"
                className="hover:text-indigo-600"
              >
                Dashboard
              </Link>
              <Link
                to="/employer/post-job"
                className="flex items-center gap-1 hover:text-indigo-600"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Post Job</span>
              </Link>
              <Link
                to="/employer/company"
                className="flex items-center gap-1 hover:text-indigo-600"
              >
                <Building2 className="h-4 w-4" />
                <span>Company</span>
              </Link>
            </>
          )}

          {user ? (
            <div className="flex items-center gap-3 border-l border-gray-200 pl-4">
              <span className="hidden text-xs text-gray-500 sm:inline">
                {user.name}
              </span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-gray-700 hover:bg-gray-100"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-white hover:bg-indigo-700"
              >
                Sign up
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}