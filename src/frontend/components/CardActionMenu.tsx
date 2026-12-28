"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { MoreVertical } from "lucide-react";

const MENU_EVENT = "cs:card-menu-open";
const VIEWPORT_PAD = 8;
const MENU_GAP = 8;

type MenuPos = {
  top: number;
  left: number;
  maxHeight: number;
};

function computeMenuPos(
  rect: DOMRect,
  menuWidth: number,
  menuHeight: number
): MenuPos {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const spaceBelow = vh - rect.bottom - MENU_GAP - VIEWPORT_PAD;
  const spaceAbove = rect.top - MENU_GAP - VIEWPORT_PAD;
  const openAbove = spaceBelow < menuHeight && spaceAbove > spaceBelow;

  const rawTop = openAbove
    ? rect.top - MENU_GAP - menuHeight
    : rect.bottom + MENU_GAP;
  const top = Math.max(
    VIEWPORT_PAD,
    Math.min(rawTop, Math.max(VIEWPORT_PAD, vh - menuHeight - VIEWPORT_PAD))
  );

  const rawLeft = rect.right - menuWidth;
  const left = Math.max(
    VIEWPORT_PAD,
    Math.min(rawLeft, Math.max(VIEWPORT_PAD, vw - menuWidth - VIEWPORT_PAD))
  );

  const maxHeight = Math.max(120, openAbove ? spaceAbove : spaceBelow);
  return { top, left, maxHeight };
}

export default function CardActionMenu({
  label,
  widthClass = "w-52",
  buttonClassName,
  disabled,
  children,
}: {
  label: string;
  widthClass?: string;
  buttonClassName: string;
  disabled?: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const id = useId();
  const pathname = usePathname();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<MenuPos>({ top: 0, left: 0, maxHeight: 320 });
  const prevPathnameRef = useRef(pathname);

  const close = useCallback(() => setOpen(false), []);

  const reposition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const measuredW = menuRef.current?.offsetWidth ?? 216;
    const measuredH = menuRef.current?.scrollHeight ?? 148;
    setPos(computeMenuPos(rect, measuredW, measuredH));
  }, []);

  // Close when route changes.
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      const timer = window.setTimeout(() => setOpen(false), 0);
      return () => window.clearTimeout(timer);
    }
  }, [pathname]);

  // Ensure only one card action menu is open at a time.
  useEffect(() => {
    const onOtherOpen = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail !== id) setOpen(false);
    };
    window.addEventListener(MENU_EVENT, onOtherOpen);
    return () => window.removeEventListener(MENU_EVENT, onOtherOpen);
  }, [id]);

  // Reposition after opening (once actual menu dimensions are mounted) & listen for outside click/Escape/scroll/resize.
  useEffect(() => {
    if (!open) return;

    const raf = window.requestAnimationFrame(reposition);

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const onScrollOrResize = () => reposition();

    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, reposition]);

  function handleToggle(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setPos(computeMenuPos(rect, 216, 148));
    window.dispatchEvent(new CustomEvent(MENU_EVENT, { detail: id }));
    setOpen(true);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={disabled}
        onClick={handleToggle}
        className={buttonClassName}
      >
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              maxHeight: pos.maxHeight,
            }}
            onClick={(e) => e.stopPropagation()}
            className={`z-[100] ${widthClass} overflow-y-auto rounded-xl border border-[#E8E0EF] bg-white p-1.5 text-[#292333] shadow-[0_18px_44px_-12px_rgba(41,35,51,0.28)]`}
          >
            {children(close)}
          </div>,
          document.body
        )}
    </>
  );
}
