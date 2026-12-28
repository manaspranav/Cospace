import type { LucideIcon } from "lucide-react";

type FeatureCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
};

export default function FeatureCard({
  icon: Icon,
  title,
  description,
}: FeatureCardProps) {
  return (
    <div className="cs-card-interactive flex flex-col p-6">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
        <Icon size={20} strokeWidth={2} aria-hidden="true" />
      </div>
      <h3 className="mt-5 text-[16px] font-semibold text-[#292333]">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-[#756B80]">{description}</p>
    </div>
  );
}
