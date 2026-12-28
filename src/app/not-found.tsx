import AmbientBackground from "@/frontend/components/AmbientBackground";
import ButtonLink from "@/frontend/components/ButtonLink";

// Shown for any missing page, including rooms that are deleted, archived or not yours.
export default function NotFound() {
  return (
    <main className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#F5F0FA] p-6 text-center text-[#292333]">
      <AmbientBackground variant="hero" />

      <div className="cs-card w-full max-w-md px-8 py-10">
        <span className="inline-flex items-center rounded-full bg-[#EEE7F6] px-3 py-1 text-xs font-semibold text-[#6D4B83]">
          Room not found
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#292333] sm:text-3xl">
          Room not found
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#756B80]">
          Room not found. This workspace may have been deleted or the invitation
          is no longer valid.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/workspaces">Back to Dashboard</ButtonLink>
          <ButtonLink href="/workspaces/archives" variant="secondary">
            Check Archives
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
