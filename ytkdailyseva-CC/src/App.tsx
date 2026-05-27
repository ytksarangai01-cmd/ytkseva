import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/AuthContext";
import { RequireAuth } from "@/components/RequireAuth";
import { ConfirmProvider } from "@/components/ConfirmDialog";
import { SyncProvider } from "@/context/SyncContext";
import AppLayout from "@/components/AppLayout";
import LoginPage from "@/pages/Login";
import NotFound from "./pages/NotFound.tsx";

const Dashboard = lazy(() => import("@/pages/Dashboard"));
const EntriesPage = lazy(() => import("@/pages/Entries"));
const AttendancePage = lazy(() => import("@/pages/Attendance"));
const ProjectsPage = lazy(() => import("@/pages/Projects"));
const SevakSevaPage = lazy(() => import("@/pages/SevakSeva"));
const SevaTypesPage = lazy(() => import("@/pages/SevaTypes"));
const UsersPage = lazy(() => import("@/pages/Users"));

const PageLoader = () => (
  <div className="flex min-h-[40vh] items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
  </div>
);

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <HashRouter>
        <AuthProvider>
          <ConfirmProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireAuth><SyncProvider><AppLayout /></SyncProvider></RequireAuth>}>
              <Route path="/" element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
              <Route path="/entries" element={<Suspense fallback={<PageLoader />}><EntriesPage /></Suspense>} />
              <Route path="/attendance" element={<Suspense fallback={<PageLoader />}><AttendancePage /></Suspense>} />
              <Route path="/projects" element={<Suspense fallback={<PageLoader />}><ProjectsPage /></Suspense>} />
              <Route path="/sevak-seva" element={<Suspense fallback={<PageLoader />}><SevakSevaPage /></Suspense>} />
              <Route path="/seva-types" element={<Suspense fallback={<PageLoader />}><SevaTypesPage /></Suspense>} />
              <Route path="/users" element={<Suspense fallback={<PageLoader />}><UsersPage /></Suspense>} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
          </ConfirmProvider>
        </AuthProvider>
      </HashRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
