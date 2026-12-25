import React, { useRef } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useSteadyTabScroll } from "../../src/hooks/useSteadyTabScroll";

function Panel({ tab }: { tab: string }) {
  const panel = useRef<HTMLDivElement>(null);
  useSteadyTabScroll(panel);
  return (
    <div ref={panel} data-testid="panel">
      <div role="tabpanel" key={tab} data-testid="page">
        <div role="tabpanel" data-mako-modality-panel="x" data-testid="group" />
      </div>
    </div>
  );
}

let onScroll: (event: unknown) => void;
beforeEach(() => {
  window.SP_REACT = React;
  const add = HTMLElement.prototype.addEventListener;
  vi.spyOn(HTMLElement.prototype, "addEventListener").mockImplementation(
    function (this: HTMLElement, type: string, listener: any, options: any) {
      if (type === "scroll" && this.dataset.testid === "panel")
        onScroll = listener;
      return add.call(this, type, listener, options);
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const move = (id: string, top: number, isTrusted: boolean) => {
  const target = screen.getByTestId(id);
  target.scrollTop = top;
  onScroll({ target, isTrusted });
  return target.scrollTop;
};

test("Steam's saved position cannot move a tab the player scrolled", () => {
  render(<Panel tab="now-playing" />);
  expect(move("page", 400, true)).toBe(400);
  expect(move("page", 0, false)).toBe(400);
  expect(move("page", 0, false)).toBe(400);
  // The player, and focus moves, still scroll freely.
  expect(move("page", 0, true)).toBe(0);
  expect(move("page", 250, true)).toBe(250);
});

test("a tab that just opened may be restored, and inner groups are ignored", () => {
  const view = render(<Panel tab="now-playing" />);
  move("page", 400, true);
  view.rerender(<Panel tab="settings" />);
  expect(move("page", 120, false)).toBe(120);
  expect(move("group", 30, false)).toBe(30);
  expect(move("page", 0, false)).toBe(120);
});
