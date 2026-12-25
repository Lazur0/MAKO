import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ProfileDetails } from "../../src/api/makoApi";

const mocks = vi.hoisted(() => ({
  options: {} as Record<number, string>,
  watchers: {} as Record<number, (details: unknown) => void>,
  write: vi.fn(),
  confirm: null as null | (() => void),
}));
vi.mock("@decky/ui", () => {
  const pass = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  const button = ({
    children,
    onClick,
    disabled,
    "aria-label": label,
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick} disabled={disabled} aria-label={label}>
      {children}
    </button>
  );
  return {
    PanelSection: ({ children }: { children?: React.ReactNode }) => (
      <section>{children}</section>
    ),
    PanelSectionRow: pass,
    ButtonItem: button,
    DialogButton: button,
    ConfirmModal: () => null,
    Field: ({
      label,
      onActivate,
    }: {
      label: React.ReactNode;
      onActivate?: () => void;
    }) => <button onClick={onActivate}>{label}</button>,
    ToggleField: ({
      label,
      checked,
      disabled,
      onChange,
    }: {
      label: string;
      checked: boolean;
      disabled?: boolean;
      onChange: (value: boolean) => void;
    }) => (
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    ),
    showModal: (modal: { props: { onOK: () => void } }) => {
      mocks.confirm = modal.props.onOK;
    },
  };
});
vi.mock("../../src/components/MakoUi", () => ({
  MakoFocusable: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  MakoInlineTip: ({ children }: { children: React.ReactNode }) => (
    <div role="note">{children}</div>
  ),
  MakoPageHeader: ({
    title,
    onBack,
  }: {
    title: string;
    onBack: () => void;
  }) => (
    <div>
      <button aria-label="Back" onClick={onBack} />
      {title}
    </div>
  ),
}));
vi.mock("../../src/components/LaunchOptionGamesModal", () => ({
  setupHint: () => null,
  manualEditText: () => "Edit by hand",
}));
vi.mock("../../src/api/makoApi", () => ({
  DEFAULT_STEAM_LAUNCH_OPTION: "~/mako-run %command%",
  getLaunchOption: async () => ({ launch_option: "~/mako-run %command%" }),
}));
vi.mock("../../src/api/steamLaunchOptions", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../src/api/steamLaunchOptions")
  >()),
  getInstalledGames: () => [
    { appId: 10, name: "Steam Game", isShortcut: false },
    { appId: 20, name: "Other Steam Game", isShortcut: false },
    { appId: 3000000000, name: "Shortcut Game", isShortcut: true },
  ],
  isSteamLaunchOptionApiAvailable: () => true,
  watchGameLaunchDetails: (
    game: { appId: number },
    onDetails: (details: unknown) => void,
  ) => {
    mocks.watchers[game.appId] = onDetails;
    onDetails({ launchOptions: mocks.options[game.appId] ?? "" });
    return () => delete mocks.watchers[game.appId];
  },
  writeGameLaunchOptions: (game: { appId: number }, options: string) => {
    mocks.write(game.appId, options);
    mocks.options[game.appId] = options;
    queueMicrotask(() =>
      mocks.watchers[game.appId]?.({ launchOptions: options }),
    );
  },
}));
vi.mock("../../src/utils/toastUtils", () => ({ showErrorToast: vi.fn() }));
vi.mock("../../src/i18n/i18n", () => ({
  default: (_key: string, fallback: string, values?: Record<string, string>) =>
    fallback.replace(/\{(\w+)\}/g, (_match, name) => values?.[name] ?? ""),
}));

import { GamesTab, type GamesTabProps } from "../../src/components/GamesTab";
import { NowPlayingTab } from "../../src/components/NowPlayingTab";
import { showErrorToast } from "../../src/utils/toastUtils";

const profile = (appId: string, name: string): ProfileDetails => ({
  profile_name: `game-${appId}`,
  display_name: name,
  kind: "game",
  steam_app_id: appId,
  processes: [],
});
function props(overrides: Partial<GamesTabProps> = {}): GamesTabProps {
  return {
    shortcuts: false,
    profiles: [profile("10", "Steam Game")],
    runningAppId: null,
    locked: false,
    editingProfile: "game-10",
    editor: <div>Editor</div>,
    onSelectProfile: vi.fn(async () => undefined),
    onEnable: vi.fn(async () => undefined),
    onRemove: vi.fn(async () => undefined),
    onShowRunningGame: vi.fn(),
    ...overrides,
  };
}
const click = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

beforeEach(() => {
  window.SP_REACT = React;
  localStorage.clear();
  mocks.options = {};
  mocks.watchers = {};
  mocks.confirm = null;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test("each tab lists its own kind of game, configured games first", async () => {
  const { unmount } = render(<GamesTab {...props()} />);
  expect(screen.getByText("Configured (1)")).toBeTruthy();
  expect(screen.getByText("Steam Game")).toBeTruthy();
  expect(screen.queryByText("Other Steam Game")).toBeNull();
  await click("Available (1)");
  expect(screen.getByText("Other Steam Game")).toBeTruthy();
  expect(screen.queryByText("Shortcut Game")).toBeNull();
  unmount();

  render(<GamesTab {...props({ shortcuts: true })} />);
  await click("Available (1)");
  expect(screen.getByText("Shortcut Game")).toBeTruthy();
  expect(screen.queryByText("Steam Game")).toBeNull();
});

test("a configured game opens its own settings and returns to the list", async () => {
  const given = props();
  render(<GamesTab {...given} />);
  await click("Steam Game");
  expect(given.onSelectProfile).toHaveBeenCalledWith("game-10");
  expect(screen.getByText("Editor")).toBeTruthy();
  await click("Back");
  expect(screen.getByText("Configured (1)")).toBeTruthy();
});

test("focus moves to the opened page and back to the same game", async () => {
  const frame = () =>
    act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
  render(<GamesTab {...props()} />);
  await click("Steam Game");
  await frame();
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Back");
  await click("Back");
  await frame();
  expect(document.activeElement?.textContent).toBe("Steam Game");
});

test("a game's settings use the whole panel width, outside Steam's padded section", async () => {
  render(<GamesTab {...props()} />);
  await click("Steam Game");
  expect(
    screen.getByRole("button", { name: "Back" }).closest("section"),
  ).toBeTruthy();
  expect(screen.getByText("Editor").closest("section")).toBeNull();
});

test("another profile's settings never appear under a game's name", async () => {
  render(<GamesTab {...props({ editingProfile: "mako" })} />);
  await click("Steam Game");
  expect(screen.queryByText("Editor")).toBeNull();
});

test("enabling a shortcut creates its profile and keeps its launch options", async () => {
  mocks.options[3000000000] = "FOO=1 %command% --windowed";
  const given = props({ shortcuts: true, profiles: [] });
  render(<GamesTab {...given} />);
  await click("Available (1)");
  await click("Shortcut Game");
  await click("Enable MAKO for this game");
  expect(given.onEnable).toHaveBeenCalledWith(
    expect.objectContaining({ appId: 3000000000, isShortcut: true }),
  );
  expect(mocks.write).toHaveBeenCalledExactlyOnceWith(
    3000000000,
    expect.stringMatching(/FOO=1.*mako-run %command% --windowed/),
  );
  expect(showErrorToast).not.toHaveBeenCalled();
});

test("a profile that cannot be created leaves the launch options alone", async () => {
  const given = props({
    profiles: [],
    onEnable: vi.fn(async () => Promise.reject(new Error("disk full"))),
  });
  render(<GamesTab {...given} />);
  await click("Available (2)");
  await click("Steam Game");
  await click("Enable MAKO for this game");
  expect(showErrorToast).toHaveBeenCalledOnce();
  expect(mocks.write).not.toHaveBeenCalled();
});

test("removing a profile asks first, then removes MAKO's launch option", async () => {
  mocks.options[10] = "~/mako-run %command%";
  const given = props();
  render(<GamesTab {...given} />);
  await click("Steam Game");
  await click("Remove profile");
  expect(given.onRemove).not.toHaveBeenCalled();
  await act(async () => mocks.confirm?.());
  expect(mocks.write).toHaveBeenCalledOnce();
  expect(mocks.options[10]).not.toContain("mako-run");
  expect(given.onRemove).toHaveBeenCalledWith(given.profiles?.[0]);
  expect(screen.getByText(/^Configured/)).toBeTruthy();
});

test("a running game locks the others and opens its own page", async () => {
  const given = props({
    locked: true,
    runningAppId: "20",
    profiles: [profile("10", "Steam Game"), profile("20", "Other Steam Game")],
  });
  render(<GamesTab {...given} />);
  await click("Other Steam Game");
  expect(given.onShowRunningGame).toHaveBeenCalledOnce();
  await click("Steam Game");
  expect(given.onSelectProfile).not.toHaveBeenCalled();
  expect(screen.queryByText("Editor")).toBeNull();
  expect(screen.getByText(/Close the running game/)).toBeTruthy();
});

test("Now Playing explains automatic saving and offers MAKO's launch option only when missing", async () => {
  const app = { appid: "10", display_name: "Steam Game" } as never;
  const view = (saved: boolean) => (
    <NowPlayingTab
      app={app}
      profile={saved ? profile("10", "Steam Game") : undefined}
      profilesKnown
      editingLabel="Default"
      editor={<div>Editor</div>}
      status={<div>Status</div>}
    />
  );
  const { rerender, unmount } = render(view(false));
  await act(async () => {});
  expect(screen.getByLabelText("Start with MAKO")).toBeTruthy();
  expect(screen.getByText(/Changes save automatically/)).toBeTruthy();
  expect(screen.queryByText(/Save profile for/)).toBeNull();
  rerender(view(true));
  expect(screen.queryByText(/Changes save automatically/)).toBeNull();
  expect(screen.getByText("Editor")).toBeTruthy();
  unmount();

  mocks.options[10] = "~/mako-run %command%";
  render(view(true));
  await act(async () => {});
  expect(screen.queryByLabelText("Start with MAKO")).toBeNull();
});
