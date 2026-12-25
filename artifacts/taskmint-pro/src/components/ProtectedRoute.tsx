import { ReactNode } from "react";
import { Redirect, useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { AppRole, isConfiguredSuperAdmin, isStudentRole, isTeacherRole } from "@/lib/roles";

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
  requireProfile?: boolean;
  allowedRoles?: AppRole[];
  studentOnly?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false, requireProfile = true, allowedRoles, studentOnly = false }: ProtectedRouteProps) {
  const { currentUser, userProfile, loading, needsProfileSetup } = useAuth();
  const [location] = useLocation();

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <LoadingSpinner />
      </div>
    );
  }

  if (!currentUser) {
    return <Redirect to="/login" />;
  }

  if (requireProfile && needsProfileSetup && location !== "/profile/setup") {
    return <Redirect to="/profile/setup" />;
  }

  if (requireAdmin && !isConfiguredSuperAdmin(currentUser.uid)) {
    return <Redirect to="/home" />;
  }
  if (allowedRoles && (!userProfile || !allowedRoles.includes(userProfile.role))) {
    return <Redirect to={isTeacherRole(userProfile?.role) ? "/community" : "/home"} />;
  }
  if (studentOnly && !isStudentRole(userProfile?.role)) {
    return <Redirect to="/community" />;
  }

  return <>{children}</>;
}
