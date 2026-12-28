import { useId } from "react";

type AmbientBackgroundProps = {
  variant?: "hero" | "dashboard" | "auth" | "form" | "workspace";
  className?: string;
};

// Purpose-built Lavender & Plum backgrounds tailored per page type.
// Pure SVG curves + ambient lighting — zero cartoon art, zero sticky notes, zero clutter.
export default function AmbientBackground({
  variant = "workspace",
  className = "",
}: AmbientBackgroundProps) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  if (variant === "workspace") {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#F5F0FA] ${className}`}
        style={{
          background:
            "radial-gradient(ellipse 65% 45% at 85% 0%, rgba(189,166,211,0.18) 0%, rgba(245,240,250,0) 70%), radial-gradient(ellipse 50% 40% at 10% 100%, rgba(109,75,131,0.06) 0%, rgba(245,240,250,0) 70%), #F5F0FA",
        }}
      />
    );
  }

  if (variant === "dashboard") {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#F5F0FA] ${className}`}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 75% 42% at 62% -5%, rgba(189,166,211,0.28) 0%, rgba(245,240,250,0) 68%), radial-gradient(ellipse 40% 45% at 0% 85%, rgba(109,75,131,0.08) 0%, rgba(245,240,250,0) 72%), #F5F0FA",
          }}
        />
        <svg
          viewBox="0 0 1440 700"
          fill="none"
          preserveAspectRatio="xMidYMin slice"
          className="absolute inset-x-0 top-0 h-[420px] w-full opacity-55"
        >
          <defs>
            <linearGradient id={`${id}-d1`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#BDA6D3" stopOpacity="0" />
              <stop offset="50%" stopColor="#BDA6D3" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#6D4B83" stopOpacity="0.16" />
            </linearGradient>
          </defs>
          <path
            d="M0 190 C 360 110, 740 270, 1140 140 C 1290 95, 1380 80, 1440 95"
            stroke={`url(#${id}-d1)`}
            strokeWidth="1.5"
          />
          <path
            d="M0 245 C 380 165, 760 320, 1160 190 C 1300 145, 1390 130, 1440 140"
            stroke={`url(#${id}-d1)`}
            strokeWidth="1"
            strokeOpacity="0.7"
          />
        </svg>
      </div>
    );
  }

  if (variant === "form") {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#F5F0FA] ${className}`}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 62% 52% at 50% 18%, rgba(255,255,255,0.85) 0%, rgba(238,231,246,0.5) 45%, rgba(245,240,250,0) 100%), radial-gradient(ellipse 46% 42% at 90% 80%, rgba(189,166,211,0.28) 0%, rgba(245,240,250,0) 72%), radial-gradient(ellipse 40% 36% at 8% 12%, rgba(109,75,131,0.09) 0%, rgba(245,240,250,0) 72%), #F5F0FA",
          }}
        />
        <svg
          viewBox="0 0 1200 800"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-70"
        >
          <defs>
            <linearGradient id={`${id}-f1`} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#BDA6D3" stopOpacity="0.22" />
              <stop offset="60%" stopColor="#EEE7F6" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#6D4B83" stopOpacity="0.12" />
            </linearGradient>
          </defs>
          <path
            d="M-60 660 C 240 500, 540 720, 860 540 C 1030 445, 1140 370, 1280 340 L 1280 840 L -60 840 Z"
            fill={`url(#${id}-f1)`}
          />
          <path
            d="M-60 660 C 240 500, 540 720, 860 540 C 1030 445, 1140 370, 1280 340"
            stroke="#BDA6D3"
            strokeOpacity="0.45"
            strokeWidth="1.4"
          />
        </svg>
      </div>
    );
  }

  if (variant === "auth") {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#F5F0FA] ${className}`}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 68% 55% at 22% 18%, rgba(189,166,211,0.38) 0%, rgba(245,240,250,0) 68%), radial-gradient(ellipse 58% 50% at 82% 82%, rgba(109,75,131,0.16) 0%, rgba(245,240,250,0) 68%), #FAF7FD",
          }}
        />
        <svg
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-80"
        >
          <defs>
            <linearGradient id={`${id}-a1`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#BDA6D3" stopOpacity="0.28" />
              <stop offset="55%" stopColor="#EEE7F6" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#6D4B83" stopOpacity="0.14" />
            </linearGradient>
          </defs>
          <path
            d="M-100 540 C 180 780, 520 710, 820 450 C 1070 230, 1280 210, 1540 310 L 1540 500 C 1270 390, 1080 410, 840 620 C 520 890, 160 920, -100 690 Z"
            fill={`url(#${id}-a1)`}
          />
          <path
            d="M-100 540 C 180 780, 520 710, 820 450 C 1070 230, 1280 210, 1540 310"
            stroke="#BDA6D3"
            strokeOpacity="0.55"
            strokeWidth="1.6"
          />
        </svg>
      </div>
    );
  }

  // Expressive flowing Lavender & Plum silk curves for the Landing Hero
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#FAF7FD] ${className}`}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 60% at 88% 18%, rgba(189,166,211,0.44) 0%, rgba(250,247,253,0) 70%), radial-gradient(ellipse 52% 48% at 72% 76%, rgba(109,75,131,0.18) 0%, rgba(250,247,253,0) 70%), radial-gradient(ellipse 60% 55% at 15% 15%, rgba(255,255,255,0.95) 0%, rgba(245,240,250,0) 72%), #FAF7FD",
        }}
      />

      <svg
        viewBox="0 0 1440 820"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id={`${id}-h1`} x1="20%" y1="100%" x2="95%" y2="5%">
            <stop offset="0%" stopColor="#EEE7F6" stopOpacity="0.15" />
            <stop offset="48%" stopColor="#BDA6D3" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#6D4B83" stopOpacity="0.32" />
          </linearGradient>

          <linearGradient id={`${id}-h2`} x1="15%" y1="90%" x2="100%" y2="20%">
            <stop offset="0%" stopColor="#D7C4E6" stopOpacity="0.1" />
            <stop offset="52%" stopColor="#BDA6D3" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#9472B0" stopOpacity="0.28" />
          </linearGradient>

          <linearGradient id={`${id}-hstroke`} x1="15%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#BDA6D3" stopOpacity="0.1" />
            <stop offset="45%" stopColor="#BDA6D3" stopOpacity="0.65" />
            <stop offset="85%" stopColor="#6D4B83" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#6D4B83" stopOpacity="0.18" />
          </linearGradient>

          <linearGradient id={`${id}-hsheen`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <filter id={`${id}-blur`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="20" />
          </filter>
        </defs>

        {/* Diffused deep ambient ribbon */}
        <path
          d="M280 860 C 560 560, 860 520, 1120 260 C 1270 110, 1390 40, 1520 -20 L 1520 520 C 1280 620, 1020 760, 740 880 Z"
          fill={`url(#${id}-h2)`}
          filter={`url(#${id}-blur)`}
        />

        {/* Upper flowing translucent silk wave */}
        <path
          d="M440 840 C 640 530, 880 410, 1140 160 C 1270 35, 1390 -10, 1510 -30 L 1510 190 C 1290 250, 1060 440, 850 660 C 750 765, 670 830, 610 860 Z"
          fill={`url(#${id}-h1)`}
        />
        <path
          d="M440 840 C 640 530, 880 410, 1140 160 C 1270 35, 1390 -10, 1510 -30"
          stroke={`url(#${id}-hstroke)`}
          strokeWidth="2.2"
        />
        <path
          d="M452 848 C 652 538, 892 418, 1152 168 C 1282 43, 1402 -2, 1522 -22"
          stroke={`url(#${id}-hsheen)`}
          strokeWidth="3.5"
        />

        {/* Mid silk fold */}
        <path
          d="M160 860 C 460 660, 760 600, 1060 360 C 1240 215, 1380 180, 1520 190 L 1520 390 C 1260 410, 1020 530, 740 760 C 640 840, 560 870, 500 880 Z"
          fill={`url(#${id}-h2)`}
        />
        <path
          d="M160 860 C 460 660, 760 600, 1060 360 C 1240 215, 1380 180, 1520 190"
          stroke={`url(#${id}-hstroke)`}
          strokeWidth="1.8"
        />

        {/* Lower crisp translucent edge */}
        <path
          d="M520 860 C 790 660, 1030 610, 1300 450 C 1385 400, 1455 375, 1520 365"
          stroke={`url(#${id}-hstroke)`}
          strokeWidth="1.4"
        />
      </svg>

      {/* Smooth fade into page */}
      <div
        className="absolute inset-x-0 bottom-0 h-28"
        style={{
          background:
            "linear-gradient(to bottom, rgba(245,240,250,0) 0%, rgba(245,240,250,0.92) 100%)",
        }}
      />
    </div>
  );
}
