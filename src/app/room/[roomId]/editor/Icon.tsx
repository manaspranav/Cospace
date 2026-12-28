// One icon set: 24px grid, one stroke weight.
const PATHS = {
  select: "M5 3l14 7-6 2-2 6z",
  hand: "M8 12V6a1.5 1.5 0 013 0v5-7a1.5 1.5 0 013 0v7-5a1.5 1.5 0 013 0v9a6 6 0 01-6 6c-3 0-4-2-7-7a1.5 1.5 0 012-1z",
  eraser: "M8 20h12M4 15l9-10 7 7-8 8H9zM9 10l7 7",
  pen: "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3",
  rect: "M4 4h7v7H4zM17 4l4 7h-8zM7.5 14a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM14 14h7v7h-7z",
  arrow: "M5 19L19 5M9 5h10v10",
  text: "M5 6V4h14v2M12 4v16M9 20h6",
  sticky: "M4 4h16v10l-6 6H4zM14 20v-6h6",
  image: "M4 5h16v14H4zM4 16l5-5 5 5 3-3 3 3M15 9h.01",
  templates: "M4 4h16v5H4zM4 13h7v7H4zM15 13h5v7h-5z",
  charts: "M4 19h16M7 16V9M12 16V5M17 16v-4",
  backgrounds: "M4 4h16v16H4zM4 14L14 4M10 20l10-10",
};

export default function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="mx-auto mb-1 h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
