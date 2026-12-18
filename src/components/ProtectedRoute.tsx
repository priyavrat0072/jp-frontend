import { Navigate , Outlet } from "react-router-dom";
import { useAppSelector } from "../store/hooks";
import type { UserRole } from "../types";

interface ProtectedRouteProps{
    allowedRoles ?: UserRole[];
}

export default function ProtectedRoute({allowedRoles} : ProtectedRouteProps){
    const {user , loading} = useAppSelector((state)=>state.auth);

    if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Loading...
      </div>
    );
  }
  if(!user){
    return <Navigate to="/login" replace />;
  }
  if(allowedRoles && !allowedRoles.includes(user.role)){
    return(
        <Navigate 
            to={user.role === "employer" ? "/employer/dashboard" : "/jobs"}
            replace
        />
    )
  }
  return <Outlet />
}