import AmbientBackground from "@/components/AmbientBackground";
import ButtonLink from "@/components/ButtonLink";
import FeatureCard from "@/components/FeatureCard";
import {
  ArrowRight,
  Layers,
  MessageSquare,
  Save,
  Video,
} from "lucide-react";

const features = [
  {
    icon: Layers,
    title: "Shared whiteboard",
    description:
      "Sketch diagrams, place sticky notes, add shapes and text together on a live collaborative canvas.",
  },
  {
    icon: Video,
    title: "Floating video meetings",
    description:
      "Start a call without losing your workspace. Drag, resize or minimise participant videos while you work.",
  },
  {
    icon: MessageSquare,
    title: "Team & private messaging",
    description:
      "Discuss plans in room chat or direct messages with emoji reactions and file sharing built right in.",
  },
  {
    icon: Save,
    title: "Saved workspaces",
    description:
      "Autosave, edit history and deleted-item recovery keep every brainstorm safe for your next session.",
  },
];

const steps = [
  {
    title: "Create a room",
    description:
      "Name your workspace and set a display name. Invite-only links and room access stay under your control.",
  },
  {
    title: "Invite your team",
    description:
      "Share a private invitation link with classmates or teammates and admit them when they arrive.",
  },
  {
    title: "Collaborate in real time",
    description:
      "Draw on the shared board, hop into a floating video meeting and exchange messages in one calm space.",
  },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      {/* Hero section — flowing blue-lavender silk background, zero clutter */}
      <section className="relative overflow-hidden border-b border-[#E7E9F1]/70">
        <AmbientBackground variant="hero" />

        <div className="mx-auto flex max-w-5xl flex-col items-center px-4 py-24 text-center sm:px-6 sm:py-32 lg:py-36">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#D5DDF9] bg-white/85 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#3E5DD4] shadow-[0_2px_8px_-2px_rgba(79,111,232,0.18)] backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4F6FE8]" />
            Ideas Meet Here.
          </span>

          <h1 className="mt-7 max-w-3xl text-4xl font-bold leading-[1.1] tracking-[-0.03em] text-[#171A35] sm:text-5xl lg:text-[3.5rem]">
            Plan, draw and collaborate together in real time
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-7 text-[#687086] sm:text-lg sm:leading-8">
            CoSpace brings a shared whiteboard, floating video meetings and team
            messaging into one quiet workspace built for student projects,
            brainstorms and group planning.
          </p>

          <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <ButtonLink href="/create-room" size="lg" className="w-full sm:w-auto">
              Create a Room
              <ArrowRight size={17} aria-hidden="true" />
            </ButtonLink>
            <ButtonLink
              href="/join-room"
              variant="secondary"
              size="lg"
              className="w-full sm:w-auto"
            >
              Join a Room
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Features section */}
      <section
        id="features"
        className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-24"
      >
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4F6FE8]">
            Built for teamwork
          </p>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-[#171A35]">
            Everything your team needs in one place
          </h2>
          <p className="mt-3 text-base leading-7 text-[#687086]">
            Focused tools that keep the whiteboard front and centre while your
            conversation stays close by.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <FeatureCard
              key={feature.title}
              icon={feature.icon}
              title={feature.title}
              description={feature.description}
            />
          ))}
        </div>
      </section>

      {/* How it works section */}
      <section className="border-t border-[#E7E9F1] bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4F6FE8]">
              Simple workflow
            </p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-[#171A35]">
              How CoSpace works
            </h2>
          </div>

          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="flex flex-col items-start rounded-2xl border border-[#E7E9F1] bg-[#F7F8FC]/60 p-6"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF0FF] text-sm font-bold text-[#4F6FE8]">
                  0{index + 1}
                </span>
                <h3 className="mt-5 text-[16px] font-semibold text-[#171A35]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#687086]">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Subtle closing CTA */}
      <section className="relative overflow-hidden border-t border-[#E7E9F1]">
        <AmbientBackground variant="subtle" />
        <div className="mx-auto flex max-w-4xl flex-col items-center px-4 py-20 text-center sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-[#171A35] sm:text-3xl">
            Ready to start your next discussion?
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#687086] sm:text-base">
            Open a fresh whiteboard in seconds or join an existing room using an
            invitation link.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/create-room" size="lg">
              Create a Room
            </ButtonLink>
            <ButtonLink href="/workspaces" variant="secondary" size="lg">
              Open Workspaces
            </ButtonLink>
          </div>
        </div>
      </section>
    </main>
  );
}
