import { Card, CardContent, CardHeader } from "@/components/ui/card";

// Shared shimmering div component
function Shimmer({ className }: { className?: string }) {
  return (
    <div className={`skeleton-shimmer rounded bg-muted ${className}`} />
  );
}

// 1. Dashboard Skeleton Placeholder
export function DashboardSkeleton() {
  return (
    <div className="space-y-8 text-left animate-fade-in">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b">
        <div className="space-y-2">
          <Shimmer className="h-8 w-64" />
          <Shimmer className="h-4 w-40" />
        </div>
        <Shimmer className="h-12 w-80 rounded-2xl" />
      </div>

      {/* Filter Center */}
      <Card className="border border-border/60 shadow-sm bg-card overflow-hidden">
        <CardHeader className="pb-3 pt-4 px-5 border-b flex flex-row items-center gap-2">
          <Shimmer className="h-4.5 w-4.5" />
          <Shimmer className="h-4 w-36" />
        </CardHeader>
        <CardContent className="p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Shimmer className="h-3 w-12" />
                <Shimmer className="h-10 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="border border-border/60 shadow-sm bg-card p-5 space-y-4">
            <div className="flex justify-between items-start">
              <div className="space-y-2">
                <Shimmer className="h-3.5 w-16" />
                <Shimmer className="h-8 w-20" />
              </div>
              <Shimmer className="h-9 w-9 rounded-xl" />
            </div>
            <div className="pt-2 border-t flex gap-2">
              <Shimmer className="h-3 w-8" />
              <Shimmer className="h-3 w-16" />
            </div>
          </Card>
        ))}
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly Hours Bar Chart */}
        <Card className="lg:col-span-2 border border-border/60 shadow-sm bg-card">
          <CardHeader className="pb-3 pt-5 px-6 border-b flex justify-between items-center flex-row">
            <div className="space-y-2">
              <Shimmer className="h-5 w-40" />
              <Shimmer className="h-3 w-64" />
            </div>
            <Shimmer className="h-6 w-16 rounded-md" />
          </CardHeader>
          <CardContent className="p-6 flex flex-col justify-end h-64">
            <div className="flex items-end justify-between h-48 px-4 border-b pb-2">
              <Shimmer className="h-12 w-6" />
              <Shimmer className="h-28 w-6" />
              <Shimmer className="h-36 w-6" />
              <Shimmer className="h-20 w-6" />
              <Shimmer className="h-44 w-6" />
              <Shimmer className="h-32 w-6" />
              <Shimmer className="h-40 w-6" />
            </div>
            <div className="flex justify-between px-2 pt-2">
              <Shimmer className="h-3 w-8" />
              <Shimmer className="h-3 w-8" />
              <Shimmer className="h-3 w-8" />
              <Shimmer className="h-3 w-8" />
              <Shimmer className="h-3 w-8" />
              <Shimmer className="h-3 w-8" />
              <Shimmer className="h-3 w-8" />
            </div>
          </CardContent>
        </Card>

        {/* Productivity Pie Chart */}
        <Card className="border border-border/60 shadow-sm bg-card flex flex-col justify-between">
          <CardHeader className="pb-3 pt-5 px-6 border-b">
            <Shimmer className="h-5 w-44" />
            <Shimmer className="h-3 w-56" />
          </CardHeader>
          <CardContent className="p-6 flex flex-col items-center justify-center flex-1 gap-4">
            <Shimmer className="h-40 w-40 rounded-full" />
            <div className="flex gap-4 pt-2">
              <Shimmer className="h-4 w-16" />
              <Shimmer className="h-4 w-16" />
              <Shimmer className="h-4 w-16" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// 2. Attendance Card Skeleton Placeholder
export function AttendanceCardSkeleton() {
  return (
    <Card className="border border-border/60 shadow-sm bg-card p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
      <div className="space-y-4 w-full md:w-auto">
        <div className="space-y-2">
          <Shimmer className="h-3 w-28" />
          <Shimmer className="h-7 w-64" />
        </div>
        <Shimmer className="h-4 w-36" />
        <div className="flex gap-4 pt-2">
          <Shimmer className="h-12 w-28 rounded-lg" />
          <Shimmer className="h-12 w-28 rounded-lg" />
        </div>
      </div>
      <div className="flex flex-col gap-3 w-full md:w-56 shrink-0">
        <Shimmer className="h-11 w-full rounded-xl" />
        <Shimmer className="h-11 w-full rounded-xl" />
        <Shimmer className="h-11 w-full rounded-xl" />
      </div>
    </Card>
  );
}

// 3. Presence Card Skeleton Placeholder
export function PresenceCardSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <Card key={i} className="border border-border/50 bg-card p-4 space-y-4">
          <div className="flex items-center gap-3">
            <Shimmer className="h-10 w-10 rounded-full shrink-0" />
            <div className="space-y-1.5 flex-1">
              <Shimmer className="h-4 w-24" />
              <Shimmer className="h-3 w-16" />
            </div>
          </div>
          <div className="space-y-2 border-t pt-3">
            <div className="flex justify-between"><Shimmer className="h-3.5 w-12" /><Shimmer className="h-3.5 w-16" /></div>
            <div className="flex justify-between"><Shimmer className="h-3.5 w-14" /><Shimmer className="h-3.5 w-10" /></div>
            <div className="flex justify-between"><Shimmer className="h-3.5 w-16" /><Shimmer className="h-3.5 w-12" /></div>
          </div>
          <div className="border-t pt-3 space-y-2">
            <Shimmer className="h-5 w-20 rounded-full" />
            <div className="space-y-1">
              <Shimmer className="h-3 w-14" />
              <Shimmer className="h-3.5 w-full" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

// 4. History Table Skeleton Placeholder
export function TableSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <Shimmer className="h-9 w-48 rounded-lg" />
        <Shimmer className="h-9 w-full rounded-lg" />
        <Shimmer className="h-9 w-64 rounded-lg" />
      </div>
      <div className="border rounded-xl overflow-hidden bg-card">
        <div className="border-b bg-muted/40 p-4 flex justify-between">
          <Shimmer className="h-4 w-24" />
          <Shimmer className="h-4 w-16" />
          <Shimmer className="h-4 w-20" />
          <Shimmer className="h-4 w-16" />
        </div>
        <div className="p-4 space-y-4 divide-y">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex justify-between pt-4 first:pt-0">
              <Shimmer className="h-4.5 w-28" />
              <Shimmer className="h-4.5 w-16" />
              <Shimmer className="h-4.5 w-20" />
              <Shimmer className="h-4.5 w-14" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
