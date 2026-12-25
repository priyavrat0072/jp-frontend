import { useEffect } from "react";
import { Navigate ,Route , Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import Register from "./pages/RegisterPage";
import { useAppDispatch } from "./store/hooks";
import { fetchCurrentUser } from "./store/slices/authSlice";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import SeekerProfilePage from "./pages/SeekerProfilePage";
import JobsPage from "./pages/JobsPage";
import JobDetailsPage from "./pages/JobDetailsPage";
import MyApplicationsPage from "./pages/MyApplicationsPage";
import CompanyProfilePage from "./pages/CompanyProfilePage";
import PostJobPage from "./pages/PostJobPage";
import EmployerDashboardPage from "./pages/EmployerDashboardPage";
import JobApplicantsPage from "./pages/JobApplicantsPage";

// function RoutePlaceholder({title}:{title:string}){
//   return (
//     <div className="mx-auto max-w-4xl px-4 py-16 text-center">
//       <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
//       <p className="mt-2 text-sm text-gray-500">
//         Scheduled for the next build block.
//       </p>
//     </div>
//   );
// }

export default function App(){

  const dispatch = useAppDispatch();
  useEffect(()=>{
    if(localStorage.getItem("token")){
      dispatch(fetchCurrentUser())
    }
  },[dispatch])
  return(
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Navbar/>
      <main>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element = {<HomePage/>}/>
          <Route path="/login" element = {<LoginPage/>}/>
          <Route path="/register" element = {<Register/>}/>

          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:id" element={<JobDetailsPage />} />

          {/* Seeker Protected Route */}
          <Route element={<ProtectedRoute allowedRoles={["seeker"]}/> }>
          <Route 
            path="/seeker/applications"
            element={<MyApplicationsPage/>}
          />
          <Route
            path="/seeker/profile"
            element={<SeekerProfilePage/>}
          />
          </Route>

    {/* Employer Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={["employer"]} />}>
            <Route
              path="/employer/dashboard"
              element={<EmployerDashboardPage/>}
            />
            <Route
              path="/employer/post-job"
              element={<PostJobPage />}
            />
            <Route
              path="/employer/jobs/:id/edit"
              element={<PostJobPage />}
            />
            <Route
              path="/employer/jobs/:jobId/applicants"
              element={<JobApplicantsPage />}
            />
            <Route
              path="/employer/company"
              element={<CompanyProfilePage />}
            />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    
    </div>
  )
}