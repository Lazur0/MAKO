import React from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const steam = vi.hoisted(() => ({
  menusShown: 0,
  menuOptions: [] as unknown[],
  takeFocus: vi.fn(() => true),
  focusWithin: false,
  control: null as any,
}));

// Follows Steam's own Dropdown: a change of value or options while the menu is
// open hides it and builds it again.
vi.mock("@decky/ui", async () => {
  const React = await import("react");
  const same = (a: any[], b: any[]) =>
    a.length === b.length &&
    a.every(
      (option, i) => option.data === b[i].data && option.label === b[i].label,
    );
  class Dropdown extends React.Component<any, any> {
    button = React.createRef<HTMLButtonElement>();
    state = { value: this.props.selectedOption, bOpened: false };
    componentDidMount() {
      steam.control = this;
    }
    componentDidUpdate(before: any, state: any) {
      if (before.selectedOption !== this.props.selectedOption)
        this.setState({ value: this.props.selectedOption });
      const changed =
        !same(before.rgOptions, this.props.rgOptions) ||
        state.value !== this.state.value;
      if (changed && this.state.bOpened) this.build();
    }
    build() {
      steam.menusShown += 1;
      steam.menuOptions = this.props.rgOptions;
    }
    toggle = () => {
      if (this.state.bOpened) return this.HideMenu();
      if (this.props.onMenuWillOpen?.(() => {}) == 0) return;
      this.build();
      this.props.onMenuOpened?.();
      this.setState({ bOpened: true });
    };
    HideMenu = () =>
      this.setState({ bOpened: false }, () => this.button.current?.focus());
    choose = (option: any) => {
      this.HideMenu();
      this.setState({ value: option.data });
      this.props.onChange?.(option);
    };
    cancel = () => {
      this.props.contextMenuPositionOptions?.onCancel?.();
      this.HideMenu();
    };
    render() {
      return (
        <button ref={this.button} onClick={this.toggle}>
          {String(this.state.value)}
        </button>
      );
    }
  }
  return {
    Dropdown,
    DropdownItem: ({ dropDownControlRef, ...props }: any) => (
      <Dropdown {...props} ref={dropDownControlRef} />
    ),
    Focusable: ({ navRef, children }: any) => {
      if (navRef)
        navRef.current = {
          TakeFocus: steam.takeFocus,
          BFocusWithin: () => steam.focusWithin,
        };
      return <div>{children}</div>;
    },
  };
});

import { Dropdown } from "@decky/ui";
import {
  MakoDropdown,
  MakoDropdownItem,
} from "../../src/components/MakoDropdown";

const optionsAt = (fps: number) => [
  { data: "a", label: `A ${fps}` },
  { data: "b", label: `B ${fps}` },
];
const open = () => act(() => steam.control.toggle());
const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  window.SP_REACT = React;
  steam.menusShown = 0;
  steam.focusWithin = false;
  steam.takeFocus.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("Steam's own control shows an open menu again when live values change", () => {
  const view = render(
    <Dropdown rgOptions={optionsAt(60)} selectedOption="a" />,
  );
  open();
  view.rerender(<Dropdown rgOptions={optionsAt(61)} selectedOption="a" />);
  expect(steam.menusShown).toBe(2);
});

test.each([
  ["Dropdown", MakoDropdown],
  ["DropdownItem", MakoDropdownItem],
])(
  "%s keeps its open menu and catches up after it closes",
  async (_name, Control: any) => {
    const view = render(
      <Control rgOptions={optionsAt(60)} selectedOption="a" />,
    );
    open();
    for (const fps of [61, 62, 63])
      view.rerender(<Control rgOptions={optionsAt(fps)} selectedOption="b" />);
    await wait(3000);
    expect(steam.menusShown).toBe(1);
    expect(steam.control.state.bOpened).toBe(true);

    act(() => steam.control.cancel());
    await wait(1000);
    expect(steam.menusShown).toBe(1);
    expect(steam.control.props.rgOptions[0].label).toBe("A 63");
    expect(screen.getByRole("button").textContent).toBe("b");
  },
);

test("a choice closes the menu once and saves with the newest handler", async () => {
  const stale = vi.fn();
  const save = vi.fn();
  const view = render(
    <MakoDropdown
      rgOptions={optionsAt(60)}
      selectedOption="a"
      onChange={stale}
    />,
  );
  open();
  view.rerender(
    <MakoDropdown
      rgOptions={optionsAt(60)}
      selectedOption="a"
      onChange={save}
    />,
  );
  act(() => steam.control.choose(optionsAt(60)[1]));
  // The same press can reach the button again as the menu closes.
  open();
  view.rerender(
    <MakoDropdown
      rgOptions={optionsAt(60)}
      selectedOption="b"
      onChange={save}
    />,
  );
  await wait(3000);
  expect(stale).not.toHaveBeenCalled();
  expect(save).toHaveBeenCalledOnce();
  expect(steam.menusShown).toBe(1);
  expect(steam.control.state.bOpened).toBe(false);
  open();
  expect(steam.menusShown).toBe(2);
});

test("the highlight returns only when nothing else has it", async () => {
  render(
    <>
      <MakoDropdown rgOptions={optionsAt(60)} selectedOption="a" />
      <span data-testid="other" />
    </>,
  );
  const choose = () => act(() => steam.control.choose(optionsAt(60)[1]));
  open();
  choose();
  await wait(60);
  expect(steam.takeFocus).toHaveBeenCalledOnce();
  steam.focusWithin = true;
  await wait(3000);
  expect(steam.takeFocus).toHaveBeenCalledOnce();

  // The player moved to another control before the check.
  steam.focusWithin = false;
  steam.takeFocus.mockClear();
  open();
  choose();
  screen.getByTestId("other").className = "gpfocus";
  await wait(3000);
  expect(steam.takeFocus).not.toHaveBeenCalled();

  // The player scrolled away: taking focus would pull the page back.
  screen.getByTestId("other").className = "";
  open();
  choose();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    top: -300,
  } as DOMRect);
  await wait(3000);
  expect(steam.takeFocus).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});
