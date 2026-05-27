import { useEffect, useState } from "react";
import logo from "@/assets/logo.jpg";
import { cn } from "@/lib/utils";

interface LoadingScreenProps {
  isLoading: boolean;
}

const MESSAGES = [
  "Connecting to workspace...",
  "Loading attendance...",
  "Syncing live presence...",
  "Preparing dashboard...",
  "Almost ready...",
];

export default function LoadingScreen({ isLoading }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [msgIdx, setMsgIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  // Reset states when isLoading becomes true (re-trigger loading screen)
  useEffect(() => {
    if (isLoading) {
      setVisible(true);
      setExiting(false);
      setProgress(0);
    }
  }, [isLoading]);

  // Message rotation
  useEffect(() => {
    if (!visible) return;
    const interval = setInterval(() => {
      setMsgIdx((prev) => (prev + 1) % MESSAGES.length);
    }, 1500);
    return () => clearInterval(interval);
  }, [visible]);

  // Simulated progress logic
  useEffect(() => {
    if (!visible) return;

    let timer: NodeJS.Timeout;

    if (isLoading) {
      // Simulate progress to 95%
      timer = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 95) {
            clearInterval(timer);
            return 95;
          }
          const step = Math.floor(Math.random() * 8) + 4; // 4-11% steps
          return Math.min(95, prev + step);
        });
      }, 100);
    } else {
      // Transition from current progress to 100% rapidly
      timer = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) {
            clearInterval(timer);
            // Trigger exit animation
            setExiting(true);
            setTimeout(() => {
              setVisible(false);
            }, 600); // 600ms match scale-down animation
            return 100;
          }
          return prev + 10;
        });
      }, 30);
    }

    return () => clearInterval(timer);
  }, [isLoading, visible]);

  if (!visible) return null;

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  // Render 15 particles with varying delay, speed, and size
  const particles = Array.from({ length: 15 }).map((_, i) => {
    const size = Math.floor(Math.random() * 30) + 15; // 15px - 45px
    const left = Math.floor(Math.random() * 100); // 0% - 100%
    const top = Math.floor(Math.random() * 100); // 0% - 100%
    const delay = (i * 0.7).toFixed(1);
    const duration = (15 + Math.random() * 15).toFixed(1); // 15s - 30s
    const animType = (i % 3) + 1; // particle animations 1, 2, or 3

    return (
      <div
        key={i}
        className={cn(
          "absolute rounded-full bg-primary/5 dark:bg-primary/10 blur-xl pointer-events-none select-none",
          `animate-loader-particle-${animType}`
        )}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          left: `${left}%`,
          top: `${top}%`,
          animationDelay: `${delay}s`,
          animationDuration: `${duration}s`,
        }}
      />
    );
  });

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-white via-[#f6f8fc] to-[#eef2ff] dark:from-[#131317] dark:via-[#16161c] dark:to-[#1b1b22] transition-all duration-300",
        exiting && "animate-loader-scale-down"
      )}
    >
      {/* Background blur particles */}
      <div className="absolute inset-0 overflow-hidden">{particles}</div>

      {/* Main Glass Box Center Container */}
      <div className="relative z-10 flex flex-col items-center p-8 rounded-3xl bg-white/20 dark:bg-[#131317]/20 border border-white/30 dark:border-white/5 backdrop-blur-[15px] shadow-elegant max-w-sm w-full mx-4 text-center select-none scale-100 hover:scale-[1.01] transition-transform duration-300">
        
        {/* App Logo & Soft Pulse Glow */}
        <div className="relative mb-6 animate-loader-float">
          <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl animate-loader-soft-pulse" />
          <img
            src={logo}
            alt="Daily Seva Tracker logo"
            className="relative h-20 w-auto rounded-2xl object-contain shadow-md border border-white/20"
          />
        </div>

        {/* App Name & Subtitle */}
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight select-none">
          Daily Seva Tracker
        </h1>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-1.5 mb-6">
          Loading your workspace...
        </p>

        {/* SVG Circular Progress Ring */}
        <div className="relative flex items-center justify-center mb-6">
          <svg className="w-32 h-32 transform -rotate-90 animate-loader-spin-slow">
            {/* Background progress ring */}
            <circle
              cx="64"
              cy="64"
              r={radius}
              stroke="hsl(var(--muted)/0.25)"
              strokeWidth="5"
              fill="transparent"
            />
            {/* Foreground progress ring */}
            <circle
              cx="64"
              cy="64"
              r={radius}
              stroke="hsl(var(--primary))"
              strokeWidth="5"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-all duration-300 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-black text-foreground tracking-tight">
              {progress}%
            </span>
          </div>
        </div>

        {/* Dynamic Rotating Loading messages & dots */}
        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground font-semibold h-5">
          <span>{MESSAGES[msgIdx]}</span>
          {/* Animated Loading dots */}
          <span className="flex gap-0.5 items-center">
            <span className="h-1 w-1 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: "0s" }} />
            <span className="h-1 w-1 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: "0.2s" }} />
            <span className="h-1 w-1 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: "0.4s" }} />
          </span>
        </div>
      </div>
    </div>
  );
}
