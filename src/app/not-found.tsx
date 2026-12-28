import AmbientBackground from "@/components/AmbientBackground";
import ButtonLink from "@/components/ButtonLink";

// Shown for any missing page, including rooms that are archived or not yours.
export default function NotFound() {
  return (
    <main className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#F7F8FC] p-6 text-center text-[#171A35]">
      <AmbientBackground variant="hero" />

      <div className="cs-card w-full max-w-md px-8 py-10">
        <span className="inline-flex items-center rounded-full bg-[#EAF0FF] px-3 py-1 text-xs font-semibold text-[#3E5DD4]">
          404 · Page not found
        </span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#171A35]">
          This page doesn’t exist
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#687086]">
          The room may have been archived, the link may be wrong, or you may no longer have access.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/workspaces">Back to my workspaces</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Go to home page
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
