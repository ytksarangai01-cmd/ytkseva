import { useState } from "react";
import { apiGet, dbSelect, getAuthToken } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CheckCircle2, XCircle, Loader2, Copy, RefreshCw, Activity, Wifi } from "lucide-react";
import { toast } from "sonner";

interface TestStep {
  name: string;
  status: "pending" | "running" | "success" | "failed";
  details: string;
}

export const Diagnostics = () => {
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<TestStep[]>([
    { name: "API base URL", status: "pending", details: "Waiting..." },
    { name: "Network / health.php", status: "pending", details: "Waiting..." },
    { name: "Database (profiles query)", status: "pending", details: "Waiting..." },
    { name: "Auth session", status: "pending", details: "Waiting..." },
  ]);
  const [diagnosticLog, setDiagnosticLog] = useState("");

  const runTests = async () => {
    setRunning(true);
    let log = `--- YTK Daily Seva Diagnostics Log ---\n`;
    log += `Time: ${new Date().toISOString()}\n`;
    log += `Origin: ${window.location.origin}\n`;
    log += `Href: ${window.location.href}\n\n`;

    const updatedSteps = [...steps].map((s) => ({ ...s, status: "pending" as const, details: "" }));
    setSteps(updatedSteps);

    const updateStep = (index: number, status: "success" | "failed" | "running", details: string) => {
      updatedSteps[index] = { ...updatedSteps[index], status, details };
      setSteps([...updatedSteps]);
    };

    updateStep(0, "running", "Checking API configuration...");
    const apiBase = import.meta.env.VITE_API_BASE ?? "(auto-detect from URL)";
    log += `[API Base]\nVITE_API_BASE: ${apiBase}\n`;
    updateStep(0, "success", `API base: ${apiBase}`);
    log += `Result: OK\n\n`;

    updateStep(1, "running", "Calling health.php...");
    log += `[Health Check]\n`;
    try {
      const health = await apiGet<{ ok: boolean; database?: string; error?: string }>("health.php");
      if (health.ok) {
        updateStep(1, "success", `health.php OK. Database: ${health.database ?? "unknown"}`);
        log += `Result: SUCCESS - ${JSON.stringify(health)}\n\n`;
      } else {
        updateStep(1, "failed", health.error ?? "Health check failed");
        log += `Result: FAILED\n\n`;
        setDiagnosticLog(log);
        setRunning(false);
        return;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      updateStep(1, "failed", msg);
      log += `Result: FAILED - ${msg}\n\n`;
      setDiagnosticLog(log);
      setRunning(false);
      return;
    }

    updateStep(2, "running", "Querying profiles...");
    log += `[Profiles Query]\n`;
    try {
      const token = getAuthToken();
      if (!token) {
        updateStep(2, "success", "Skipped (not logged in). Log in first for DB test.");
        log += `Result: SKIPPED - no auth token\n\n`;
      } else {
        const rows = await dbSelect<{ id: string }>("profiles");
        updateStep(2, "success", `Read ${rows.length} profile(s).`);
        log += `Result: SUCCESS - count ${rows.length}\n\n`;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      updateStep(2, "failed", msg);
      log += `Result: FAILED - ${msg}\n\n`;
    }

    updateStep(3, "running", "Checking session...");
    log += `[Auth Session]\n`;
    try {
      const token = getAuthToken();
      if (!token) {
        updateStep(3, "success", "No session (guest / before login).");
        log += `Result: OK - no token\n\n`;
      } else {
        const me = await apiGet<{
          ok: boolean;
          user: { id: string; email: string };
          roles: string[];
        }>("auth/me.php");
        updateStep(3, "success", `Logged in: ${me.user.email}, roles: ${me.roles.join(", ")}`);
        log += `Result: SUCCESS - ${JSON.stringify(me)}\n\n`;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      updateStep(3, "failed", msg);
      log += `Result: FAILED - ${msg}\n\n`;
    }

    setDiagnosticLog(log);
    setRunning(false);
  };

  const copyLog = () => {
    navigator.clipboard.writeText(diagnosticLog);
    toast.success("Diagnostics log copied to clipboard!");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        setOpen(val);
        if (val) setTimeout(runTests, 100);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 rounded-full border border-border/80 bg-gradient-to-r from-gray-50 to-gray-100 hover:from-gray-100 hover:to-gray-200 dark:from-muted/40 dark:to-muted/60 text-muted-foreground hover:text-foreground hover:translate-y-[-2px] active:translate-y-0 transition-all duration-300 font-semibold h-9 px-4 shadow-sm flex items-center justify-center text-xs"
        >
          <Wifi className="h-4 w-4 text-primary" />
          <span>Connection Diagnostics</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl bg-card border border-border/80 shadow-2xl rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            LAN API Diagnostics
          </DialogTitle>
          <DialogDescription>
            Tests connection to your local XAMPP PHP API and MariaDB (offline LAN).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 my-2">
          <div className="space-y-3 rounded-lg border border-border/40 p-4 bg-muted/40">
            {steps.map((step, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3 text-sm">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground flex items-center gap-1.5">
                    {step.status === "running" && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                    {step.status === "success" && <CheckCircle2 className="h-4 w-4 text-success" />}
                    {step.status === "failed" && <XCircle className="h-4 w-4 text-destructive" />}
                    {step.status === "pending" && (
                      <span className="inline-block w-4 h-4 rounded-full border-2 border-dashed border-muted-foreground/40" />
                    )}
                    {step.name}
                  </p>
                  <p className="text-xs text-muted-foreground pl-5.5 mt-0.5 whitespace-pre-wrap break-all">
                    {step.details}
                  </p>
                </div>
                <Badge
                  variant={
                    step.status === "success" ? "secondary" : step.status === "failed" ? "destructive" : "outline"
                  }
                  className="capitalize"
                >
                  {step.status}
                </Badge>
              </div>
            ))}
          </div>

          {diagnosticLog && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Detailed Diagnostic Log:</span>
                <Button variant="ghost" size="sm" onClick={copyLog} className="gap-1 h-7 text-xs px-2">
                  <Copy className="h-3.5 w-3.5" />
                  Copy Log
                </Button>
              </div>
              <ScrollArea className="h-48 w-full rounded border bg-black/90 p-3 font-mono text-xs text-green-400">
                <pre className="whitespace-pre-wrap">{diagnosticLog}</pre>
              </ScrollArea>
            </div>
          )}
        </div>

        <div className="flex justify-between items-center mt-2">
          <Button variant="outline" size="sm" onClick={runTests} disabled={running} className="gap-1.5">
            <RefreshCw className={`h-4 w-4 ${running ? "animate-spin" : ""}`} />
            Run Diagnostics Again
          </Button>
          <DialogTrigger asChild>
            <Button size="sm">Close</Button>
          </DialogTrigger>
        </div>
      </DialogContent>
    </Dialog>
  );
};
