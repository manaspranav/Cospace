import AmbientBackground from "@/frontend/components/AmbientBackground";
import ButtonLink from "@/frontend/components/ButtonLink";
import {
  ArrowRight,
  Layers,
  Lock,
  MessageSquare,
  Save,
  Users,
  Video,
} from "lucide-react";

const coreFeatures = [
  {
    icon: Layers,
    title: "Live whiteboard",
    description:
      "Draw freehand, place shapes, arrange sticky notes and write together on one distraction-free shared canvas.",
  },
  {
    icon: Video,
    title: "Floating video meetings",
    description:
      "Jump into LiveKit audio and video calls without leaving the board. Drag, resize or minimise participant tiles anytime.",
  },
  {
    icon: MessageSquare,
    title: "Team & private chat",
    description:
      "Stay aligned with room-wide messages and one-to-one direct chats, complete with emoji reactions and file sharing.",
  },
  {
    icon: Save,
    title: "Saved workspaces",
    description:
      "Autosave, manual checkpoints, edit history and deleted-item recovery keep every idea ready for next time.",
  },
];

const steps = [
  {
    number: "01",
    title: "Create a workspace",
    description:
      "Pick a room name and choose private or public visibility. Your board is ready in seconds.",
  },
  {
    number: "02",
    title: "Invite your group",
    description:
      "Share a secure invitation link with classmates or teammates and approve requests as they arrive.",
  },
  {
    number: "03",
    title: "Think, talk and save",
    description:
      "Sketch visually, meet face to face, message privately and return to saved work whenever you need.",
  },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      {/* Expressive hero section */}
      <section className="relative overflow-hidden border-b border-[#E8E0EF]">
        <AmbientBackground variant="hero" />

        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-12 lg:py-32">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#D7C9E4] bg-white/90 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#6D4B83] shadow-[0_2px_10px_-3px_rgba(109,75,131,0.2)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6D4B83]" />
              Collaborative Workspace
            </span>

            <h1 className="mt-6 text-5xl font-bold leading-[1.06] tracking-[-0.035em] text-[#292333] sm:text-6xl">
              Ideas Meet{" "}
              <span className="text-[#6D4B83]">Here.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-7 text-[#756B80] sm:text-lg sm:leading-8">
              CoSpace gives students, project teams and groups one calm home to
              brainstorm on a shared whiteboard, talk in floating video meetings
              and keep conversations and files organised together.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <ButtonLink href="/create-room" size="lg">
                Create Room
                <ArrowRight size={17} aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/join-room" variant="secondary" size="lg">
                Join Room
              </ButtonLink>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-[#756B80]">
              <span className="inline-flex items-center gap-2">
                <Users size={16} className="text-[#6D4B83]" aria-hidden="true" />
                Real-time collaboration
              </span>
              <span className="inline-flex items-center gap-2">
                <Video size={16} className="text-[#6D4B83]" aria-hidden="true" />
                Floating video calls
              </span>
              <span className="inline-flex items-center gap-2">
                <Lock size={16} className="text-[#6D4B83]" aria-hidden="true" />
                Controlled access
              </span>
            </div>
          </div>

          {/* Minimal typographic highlights strip — no cartoon art or fake UI */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {coreFeatures.slice(0, 3).map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-4 rounded-2xl border border-[#E8E0EF] bg-white/90 p-5 shadow-[0_6px_22px_-10px_rgba(68,44,86,0.14)] backdrop-blur-sm"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-[#292333]">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-[#756B80]">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Feature showcase band */}
      <section
        id="features"
        className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-24"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
              Everything in one workspace
            </p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-[#292333] sm:text-4xl">
              Designed to keep the focus on your ideas
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-[#756B80]">
            No crowded dashboards or distracting pop-ups — just the whiteboard,
            your team and clear tools right where you need them.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {coreFeatures.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="flex flex-col rounded-2xl border border-[#E8E0EF] bg-white p-6 shadow-[0_2px_10px_-3px_rgba(41,35,51,0.06)] transition-all hover:border-[#BDA6D3] hover:shadow-[0_12px_28px_-10px_rgba(68,44,86,0.14)]"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-[16px] font-semibold text-[#292333]">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#756B80]">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Split editorial showcase */}
      <section className="border-y border-[#E8E0EF] bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-24">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
              Built for real sessions
            </p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-[#292333]">
              Whiteboard first. Meetings &amp; chat beside it.
            </h2>
            <p className="mt-4 text-sm leading-7 text-[#756B80] sm:text-base">
              Keep participant video windows floating neatly while you sketch
              architecture diagrams, plan group assignments or review notes. Switch
              between team chat and private direct messages without losing your place.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-6">
              <p className="text-sm font-semibold text-[#292333]">
                Granular permissions
              </p>
              <p className="mt-2 text-sm leading-6 text-[#756B80]">
                Owners control who can edit the board, who can view only, who can
                start meetings and who joins each room.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-6">
              <p className="text-sm font-semibold text-[#292333]">
                Private &amp; team messaging
              </p>
              <p className="mt-2 text-sm leading-6 text-[#756B80]">
                Organise group conversations alongside one-to-one messages, emojis
                and shared attachments inside every room.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-6">
              <p className="text-sm font-semibold text-[#292333]">
                History &amp; recovery
              </p>
              <p className="mt-2 text-sm leading-6 text-[#756B80]">
                See who last edited each element and restore accidentally deleted
                items directly from your workspace.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-6">
              <p className="text-sm font-semibold text-[#292333]">
                Archive &amp; reopen
              </p>
              <p className="mt-2 text-sm leading-6 text-[#756B80]">
                Archive finished project rooms to keep your dashboard calm, and
                restore them anytime with members intact.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-24"
      >
        <div className="mx-auto max-w-xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
            Simple workflow
          </p>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-[#292333]">
            Start collaborating in three steps
          </h2>
        </div>

        <ol className="mt-12 grid gap-8 md:grid-cols-3">
          {steps.map((step) => (
            <li
              key={step.number}
              className="border-t-2 border-[#BDA6D3] pt-6"
            >
              <span className="text-sm font-bold tracking-wide text-[#6D4B83]">
                {step.number}
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[#292333]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#756B80]">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Closing plum-accent CTA band */}
      <section className="px-4 pb-20 sm:px-6">
        <div
          className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-3xl px-8 py-12 text-white shadow-[0_20px_50px_-20px_rgba(73,47,91,0.45)] sm:px-12 md:flex-row md:items-center"
          style={{
            background: "linear-gradient(125deg, #492F5B 0%, #6D4B83 60%, #9878B4 100%)",
          }}
        >
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Bring your team together on CoSpace.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/80">
              Create your account to launch a workspace, invite collaborators and
              save every brainstorm for future discussions.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink
              href="/sign-up"
              variant="secondary"
              size="lg"
              className="border-white/20 bg-white text-[#492F5B] hover:bg-[#FAF7FD]"
            >
              Get Started
              <ArrowRight size={17} aria-hidden="true" />
            </ButtonLink>
          </div>
        </div>
      </section>
    </main>
  );
}
