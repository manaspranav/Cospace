import { useId } from "react";

type AmbientBackgroundProps = {
  variant?: "hero" | "subtle" | "auth";
  className?: string;
};

// Flowing, translucent blue-and-lavender silk ribbons inspired by CoSpace's
// calm visual identity. Pure SVG + ambient lighting with zero illustrations.
export default function AmbientBackground({
  variant = "subtle",
  className = "",
}: AmbientBackgroundProps) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const opacityScale =
    variant === "hero" ? 1 : variant === "auth" ? 0.85 : 0.58;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#F7F8FC] ${className}`}
    >
      {/* Subtle ambient light washes */}
      <div
        className="absolute inset-0"
        style={{
          background:
            variant === "hero"
              ? "radial-gradient(ellipse 75% 58% at 50% 6%, rgba(255,255,255,0.96) 0%, rgba(234,240,255,0.48) 52%, rgba(247,248,252,0) 100%), radial-gradient(ellipse 55% 45% at 14% 78%, rgba(166,154,239,0.16) 0%, rgba(247,248,252,0) 72%), radial-gradient(ellipse 55% 45% at 88% 24%, rgba(79,111,232,0.13) 0%, rgba(247,248,252,0) 72%)"
              : "radial-gradient(ellipse 70% 50% at 50% 0%, rgba(255,255,255,0.92) 0%, rgba(234,240,255,0.34) 55%, rgba(247,248,252,0) 100%), radial-gradient(ellipse 48% 44% at 88% 18%, rgba(79,111,232,0.09) 0%, rgba(247,248,252,0) 70%), radial-gradient(ellipse 48% 42% at 10% 82%, rgba(166,154,239,0.11) 0%, rgba(247,248,252,0) 72%)",
        }}
      />

      {/* Smooth layered abstract silk ribbon curves */}
      <svg
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        style={{ opacity: opacityScale }}
      >
        <defs>
          <linearGradient id={`${id}-r1-fill`} x1="0%" y1="30%" x2="100%" y2="10%">
            <stop offset="0%" stopColor="#B8C8FA" stopOpacity="0.26" />
            <stop offset="40%" stopColor="#9EC3FA" stopOpacity="0.34" />
            <stop offset="72%" stopColor="#C1B5F7" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#EAF0FF" stopOpacity="0.06" />
          </linearGradient>

          <linearGradient id={`${id}-r1-stroke`} x1="0%" y1="40%" x2="100%" y2="10%">
            <stop offset="0%" stopColor="#A69AEF" stopOpacity="0.45" />
            <stop offset="48%" stopColor="#6C9CF2" stopOpacity="0.62" />
            <stop offset="82%" stopColor="#86B2F7" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#A69AEF" stopOpacity="0.2" />
          </linearGradient>

          <linearGradient id={`${id}-r2-fill`} x1="0%" y1="60%" x2="100%" y2="45%">
            <stop offset="0%" stopColor="#C8B6FA" stopOpacity="0.3" />
            <stop offset="35%" stopColor="#A8B8FA" stopOpacity="0.26" />
            <stop offset="68%" stopColor="#A69AEF" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#CBBDFC" stopOpacity="0.16" />
          </linearGradient>

          <linearGradient id={`${id}-r2-stroke`} x1="0%" y1="50%" x2="100%" y2="55%">
            <stop offset="0%" stopColor="#968CEB" stopOpacity="0.4" />
            <stop offset="42%" stopColor="#7EA9F4" stopOpacity="0.55" />
            <stop offset="74%" stopColor="#A69AEF" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#C3B2F8" stopOpacity="0.32" />
          </linearGradient>

          <linearGradient id={`${id}-r3-fill`} x1="0%" y1="15%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="#D7CAFD" stopOpacity="0.2" />
            <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#B8CBF9" stopOpacity="0.2" />
          </linearGradient>

          <linearGradient id={`${id}-highlight`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <filter id={`${id}-soft`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
        </defs>

        {/* Soft diffused back shadow ribbon for atmospheric depth */}
        <path
          d="M-80 340 C 120 680, 390 790, 660 540 C 900 320, 1180 180, 1520 350 L 1520 610 C 1180 420, 910 530, 660 720 C 370 930, 80 830, -80 540 Z"
          fill={`url(#${id}-r3-fill)`}
          filter={`url(#${id}-soft)`}
        />

        {/* Back upper sweeping translucent blue ribbon */}
        <path
          d="M-60 400 C 140 720, 390 790, 680 490 C 940 220, 1190 40, 1510 170 L 1510 340 C 1190 220, 950 380, 700 610 C 390 890, 110 820, -60 545 Z"
          fill={`url(#${id}-r1-fill)`}
        />
        <path
          d="M-60 400 C 140 720, 390 790, 680 490 C 940 220, 1190 40, 1510 170"
          stroke={`url(#${id}-r1-stroke)`}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M-60 412 C 140 732, 390 802, 680 502 C 940 232, 1190 52, 1510 182"
          stroke={`url(#${id}-highlight)`}
          strokeWidth="3.5"
        />

        {/* Primary lavender-blue silk ribbon flowing across */}
        <path
          d="M-90 120 C 70 430, 290 610, 580 470 C 830 350, 1080 180, 1520 430 L 1520 675 C 1110 430, 860 560, 560 720 C 260 880, 60 780, -90 490 Z"
          fill={`url(#${id}-r2-fill)`}
        />
        <path
          d="M-90 490 C 60 780, 260 880, 560 720 C 860 560, 1110 430, 1520 675"
          stroke={`url(#${id}-r2-stroke)`}
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Front crisp overlapping crest ribbon */}
        <path
          d="M-70 570 C 170 860, 440 810, 740 530 C 990 300, 1210 215, 1510 405 L 1510 515 C 1220 330, 1005 405, 760 620 C 455 885, 175 930, -70 675 Z"
          fill={`url(#${id}-r1-fill)`}
        />
        <path
          d="M-70 570 C 170 860, 440 810, 740 530 C 990 300, 1210 215, 1510 405"
          stroke={`url(#${id}-r2-stroke)`}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M-70 582 C 170 872, 440 822, 740 542 C 990 312, 1210 227, 1510 417"
          stroke={`url(#${id}-highlight)`}
          strokeWidth="4"
        />

        {/* Subtle fine secondary sheen contour */}
        <path
          d="M-40 735 C 210 925, 535 765, 815 555 C 1070 365, 1275 340, 1520 515"
          stroke={`url(#${id}-r1-stroke)`}
          strokeWidth="1.25"
          strokeOpacity="0.6"
          strokeLinecap="round"
        />
      </svg>

      {/* Gentle bottom fade into main page background */}
      <div
        className="absolute inset-x-0 bottom-0 h-32"
        style={{
          background:
            "linear-gradient(to bottom, rgba(247,248,252,0) 0%, rgba(247,248,252,0.88) 100%)",
        }}
      />
    </div>
  );
}
