import { useAuth } from "@/context/AuthContext";
import { Navigate, useLocation } from "react-router-dom";
export const RequireAuth = ({ children }: { children: JSX.Element }) => {
  const { user, loading, profile } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Loading" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (profile && profile.login_enabled === false) {
    return (
      <div className="p-8 text-center text-destructive">
        Your login has been disabled. Contact your administrator.
      </div>
    );
  }
  return children;
};
