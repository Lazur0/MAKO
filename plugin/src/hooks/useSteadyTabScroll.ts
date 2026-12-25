import { useEffect, useRef, type RefObject } from "react";

/**
 * Keep Steam's tab page where the player scrolled it.
 *
 * Steam keeps a tab's scroll position in the page history of the main window.
 * When anything there drops that entry, such as a page opening behind the
 * Quick Access Menu, the saved position reads as 0 and Steam moves the open
 * tab back to it. Steam announces only these moves with a scroll event of its
 * own making, so they are recognized by it and undone before they are drawn.
 * A page that just opened has no position yet and may still be restored.
 */
export function useSteadyTabScroll(panel: RefObject<HTMLElement>) {
  const shown = useRef<{ page: HTMLElement; top: number } | null>(null);
  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const onScroll = (event: Event) => {
      const page = event.target as HTMLElement | null;
      if (
        page?.nodeType !== 1 ||
        page.getAttribute("role") !== "tabpanel" ||
        page.hasAttribute("data-mako-modality-panel")
      )
        return;
      if (
        !event.isTrusted &&
        shown.current?.page === page &&
        page.scrollTop !== shown.current.top
      )
        page.scrollTop = shown.current.top;
      shown.current = { page, top: page.scrollTop };
    };
    // Scroll events do not bubble; Steam's own handler reads the result after.
    element.addEventListener("scroll", onScroll, true);
    return () => element.removeEventListener("scroll", onScroll, true);
  }, [panel]);
}
