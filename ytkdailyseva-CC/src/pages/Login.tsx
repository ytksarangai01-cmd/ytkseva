import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { apiPost } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { toast } from "sonner";
import logo from "@/assets/logo.jpg";
import { Diagnostics } from "@/components/Diagnostics";

const LoginPage = () => {
  const { signIn, user } = useAuth();
  const nav = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("ytk_seed_done")) return;
    apiPost("seed-admin.php")
      .then(() => localStorage.setItem("ytk_seed_done", "1"))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) nav("/", { replace: true });
  }, [user, nav]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await signIn(username.trim(), password);
    setBusy(false);
    if (error) toast.error(error);
    else toast.success("Welcome");
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-4 overflow-hidden">
      {busy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-sm">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Signing in" />
        </div>
      )}
      {/* Animated gradient background */}
      <div className="absolute inset-0 -z-10 bg-gradient-saffron animate-gradient opacity-30" />
      <div className="absolute -top-32 -left-32 w-[28rem] h-[28rem] rounded-full bg-primary/30 blur-3xl animate-blob -z-10" />
      <div className="absolute -bottom-32 -right-32 w-[28rem] h-[28rem] rounded-full bg-primary-glow/40 blur-3xl animate-blob -z-10" style={{ animationDelay: "4s" }} />
      <div className="absolute top-1/3 right-1/4 w-72 h-72 rounded-full bg-accent/40 blur-3xl animate-blob -z-10" style={{ animationDelay: "8s" }} />

      <Card className="glass-card w-full max-w-sm animate-slide-up border-0 my-auto">
        <CardHeader className="text-center space-y-3 pb-2">
          <img
            src={logo}
            alt="Daily Seva Tracker logo"
            className="mx-auto h-36 sm:h-40 w-auto object-contain animate-fade-in drop-shadow-md"
          />
          <CardDescription>Sign in with your username to continue</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="u">Username</Label>
              <Input id="u" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p">Password</Label>
              <Input id="p" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <Button type="submit" className="w-full bg-gradient-saffron text-primary-foreground btn-glow border-0" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="mt-8 mb-4 animate-fade-in z-20">
        <Diagnostics />
      </div>
    </div>
  );
};

export default LoginPage;
