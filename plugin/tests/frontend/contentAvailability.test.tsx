import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getDefaults } from "../../src/config/configSchema";
import { EMPTY_RUNTIME_SCALING_UI_STATE } from "../../src/utils/runtimeScalingUtils";

const state = vi.hoisted(() => ({
  installed: true,
  updateRequired: false,
  liveLs1Fallback: false,
  ls1WithoutDll: false,
  save: vi.fn(),
  saveChanges: vi.fn(async () => undefined),
}));
function pass({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>;
}
vi.mock("@decky/ui", () => ({
  Tabs: ({
    tabs,
    activeTab,
    onShowTab,
  }: {
    tabs: { id: string; content: React.ReactNode }[];
    activeTab: string;
    onShowTab: (id: string) => void;
  }) => (
    <div data-active-tab={activeTab}>
      {tabs.map(({ id }) => (
        <button key={id} onClick={() => onShowTab(id)}>
          tab:{id}
        </button>
      ))}
      {tabs.find(({ id }) => id === activeTab)?.content}
    </div>
  ),
  Router: { MainRunningApp: undefined },
  Focusable: pass,
  PanelSection: pass,
  PanelSectionRow: pass,
  DialogButton: pass,
  ButtonItem: ({
    children,
    onClick,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
  }) => <button onClick={onClick}>{children}</button>,
  showModal: vi.fn(),
  Field: ({
    label,
    description,
    children,
  }: {
    label: React.ReactNode;
    description?: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      {label}
      {description}
      {children}
    </div>
  ),
  ToggleField: ({
    label,
    checked,
    disabled,
    onChange,
  }: {
    label: React.ReactNode;
    checked: boolean;
    disabled?: boolean;
    onChange: (value: boolean) => void;
  }) => (
    <button
      aria-pressed={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      {label}
    </button>
  ),
  Dropdown: ({
    rgOptions,
    selectedOption,
    disabled,
    onChange,
  }: {
    rgOptions: { data: string | number; label: React.ReactNode }[];
    selectedOption: string | number;
    disabled?: boolean;
    onChange: (option: {
      data: string | number;
      label: React.ReactNode;
    }) => void;
  }) => (
    <select
      value={selectedOption}
      disabled={disabled}
      onChange={(event) => {
        const option = rgOptions.find(
          (item) => String(item.data) === event.target.value,
        );
        if (option) onChange(option);
      }}
    >
      {rgOptions.map((option) => (
        <option key={option.data} value={option.data}>
          {option.label}
        </option>
      ))}
    </select>
  ),
  SliderField: ({
    label,
    value,
    disabled,
    onChange,
  }: {
    label: string;
    value: number;
    disabled?: boolean;
    onChange: (value: number) => void;
  }) => (
    <input
      type="range"
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  ),
}));
vi.mock("../../src/hooks/useMakoHooks", () => ({
  useInstallationStatus: () => ({
    isInstalled: state.installed,
    engineUpdateRequired: state.updateRequired,
    installationVerified: true,
    installationGeneration: 0,
  }),
  useDllDetection: () => ({
    dllDetected: state.liveLs1Fallback,
    dllMissing: !state.liveLs1Fallback,
  }),
  useMakoConfig: () => ({
    configProfile: "mako",
    config: {
      ...getDefaults(),
      ...(state.liveLs1Fallback || state.ls1WithoutDll
        ? { scaling_enabled: true, scaling_method: "ls1" }
        : { frame_generation_model: "lossless-scaling" }),
    },
    isConfigLoading: false,
  }),
  useRuntimeScalingStatus: () =>
    state.liveLs1Fallback
      ? {
          ...EMPTY_RUNTIME_SCALING_UI_STATE,
          scalingActive: true,
          requestedMethod: "ls1",
          activeMethod: "mako",
          fallbackReason: "ls1-runtime-unavailable",
        }
      : EMPTY_RUNTIME_SCALING_UI_STATE,
}));
vi.mock("../../src/hooks/useModelStatus", () => ({
  useModelStatus: () => ({}),
}));
vi.mock("../../src/hooks/useProfileManagement", () => ({
  useProfileManagement: () => ({}),
}));
vi.mock("../../src/hooks/useInstallationActions", () => ({
  useInstallationActions: () => ({}),
}));
vi.mock("../../src/hooks/useProfileSession", () => ({
  useProfileSession: () => ({ editingProfile: "mako" }),
}));
vi.mock("../../src/hooks/useProfileConfigWriter", () => ({
  useProfileConfigWriter: () => ({
    saveConfigField: state.save,
    saveConfigChanges: state.saveChanges,
  }),
}));
vi.mock("../../src/components/InfoVisibility", () => ({
  InfoVisibility: pass,
}));
vi.mock("../../src/components/MakoUi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/components/MakoUi")>()),
  MakoReleaseIdentity: () => null,
  MakoFocusable: ({
    children,
    onActivate: _onActivate,
    onGamepadFocus: _onGamepadFocus,
    onGamepadBlur: _onGamepadBlur,
    noFocusRing: _noFocusRing,
    "flow-children": _flowChildren,
    ...props
  }: React.HTMLAttributes<HTMLDivElement> & {
    onActivate?: () => void;
    onGamepadFocus?: () => void;
    onGamepadBlur?: () => void;
    noFocusRing?: boolean;
    "flow-children"?: string;
  }) => <div {...props}>{children}</div>,
}));
vi.mock("../../src/components/ContentNotices", () => ({
  ContentNotices: ({
    engineUpdateRequired,
  }: {
    engineUpdateRequired: boolean;
  }) =>
    engineUpdateRequired ? <div>MAKO Renderer update required</div> : null,
}));
vi.mock("../../src/components/ProfileManagement", () => ({
  ProfileManagement: () => <div>Profile editor</div>,
}));
vi.mock("../../src/components/PowerProfileControls", () => ({
  PowerProfileControls: () => null,
}));
vi.mock("../../src/components/StatusDisplay", () => ({
  StatusDisplay: () => null,
}));
vi.mock("../../src/components/InstallationButton", () => ({
  InstallationButton: () => null,
}));
vi.mock("../../src/components/RemotePlaySection", () => ({
  RemotePlaySection: () => null,
}));
vi.mock("../../src/components/ConfigurationSection", () => ({
  ConfigurationSection: ({ groups }: { groups: string[] }) => (
    <div data-testid="configuration-groups">{groups.join(",")}</div>
  ),
}));
vi.mock("../../src/components/UsageInstructions", () => ({
  UsageInstructions: () => null,
}));
vi.mock("../../src/components/FgmodClipboardButton", () => ({
  FgmodClipboardButton: () => null,
}));
vi.mock("../../src/components/RuntimeStatusCard", () => ({
  RuntimeStatusCard: () => null,
}));
vi.mock("../../src/components/AdvancedDetailsModal", () => ({
  AdvancedDetailsModal: () => null,
}));
vi.mock("../../src/components/FlatpaksModal", () => ({
  FlatpaksModal: () => null,
}));
vi.mock("../../src/api/makoApi", () => ({
  addProfileShader: vi.fn(),
  getProfiles: async () => ({ success: true, profiles: ["mako"] }),
}));
vi.mock("@decky/api", () => ({
  FileSelectionType: { FILE: 0 },
  openFilePicker: vi.fn(),
}));
vi.mock("virtual:mako-release-info", () => ({
  currentRelease: { version: "test", codename: "test" },
}));

import { Content } from "../../src/components/Content";
function openTab(id: string) {
  fireEvent.click(screen.getByText(`tab:${id}`));
}
function openProfiles(label = "Game / Process Profiles") {
  openTab("settings");
  fireEvent.click(screen.getByText(label));
}
beforeEach(() => {
  localStorage.clear();
  window.SP_REACT = React;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  state.installed = true;
  state.updateRequired = false;
  state.liveLs1Fallback = false;
  state.ls1WithoutDll = false;
  state.save.mockClear();
  state.saveChanges.mockClear();
});

test("Turkish model warnings and choices preserve the backend profile values", () => {
  vi.stubGlobal("LocalizationManager", { m_rgLocalesToUse: ["turkish"] });
  render(<Content />);
  openProfiles("Oyun / Süreç Profilleri");
  expect(screen.getByRole("alert").textContent).toContain(
    "Lossless Scaling bulunamadığı için MAKO FG kullanılıyor.",
  );
  const performance = screen.getByRole<HTMLOptionElement>("option", {
    name: "LSFG 3.1",
  });
  expect(performance.value).toBe("lsfg-3.1");
  fireEvent.change(performance.parentElement!, {
    target: { value: performance.value },
  });
  expect(state.saveChanges).toHaveBeenCalledWith({
    frame_generation_model: "lossless-scaling",
    lsfg_model: "lsfg-3.1",
  });
  const next = screen.getByRole<HTMLOptionElement>("option", {
    name: "LSFG 4.0",
  });
  fireEvent.change(next.parentElement!, { target: { value: next.value } });
  expect(state.saveChanges).toHaveBeenLastCalledWith({
    frame_generation_model: "lossless-scaling",
    lsfg_model: "lsfg-4.0",
  });
});

test("missing Lossless Scaling warns at the model picker and keeps LSFG selectable", () => {
  render(<Content />);
  openProfiles();
  const warning = screen.getByRole("alert");
  const tabs = screen.getByRole("tablist", { name: "Image Processing" });
  const picker = screen.getByRole<HTMLOptionElement>("option", {
    name: "LSFG 3.1",
  }).parentElement as HTMLSelectElement;
  expect(warning.getAttribute("data-mako-model-warning")).toBe(
    "frame-generation",
  );
  expect(warning.textContent).toContain("so MAKO FG runs instead");
  // The warning sits inside the Frame-gen panel, directly above the picker.
  expect(
    tabs.compareDocumentPosition(warning) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    warning.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(picker.value).toBe("lsfg-3.1");
  expect(picker.disabled).toBe(false);
  fireEvent.change(picker, { target: { value: "lsfg-4.0" } });
  expect(state.saveChanges).toHaveBeenCalledWith({
    frame_generation_model: "lossless-scaling",
    lsfg_model: "lsfg-4.0",
  });
  // LS1 is not selected, so the Scaling panel has nothing to explain.
  fireEvent.click(screen.getByRole("tab", { name: "Scaling" }));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("button", { name: "Use MAKO FG" })).toBeNull();
});

test("missing Lossless Scaling warns at the Scaling Method picker and keeps LS1 selectable", () => {
  state.ls1WithoutDll = true;
  render(<Content />);
  openProfiles();
  // MAKO FG is selected, so the Frame-gen panel has nothing to explain.
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(screen.getByRole("tab", { name: "Scaling" }));
  const warning = screen.getByRole("alert");
  const picker = screen.getByRole<HTMLOptionElement>("option", {
    name: "LS1",
  }).parentElement as HTMLSelectElement;
  expect(warning.getAttribute("data-mako-model-warning")).toBe("scaling");
  expect(warning.textContent).toContain("so MAKO Scaler runs instead");
  expect(
    warning.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(picker.value).toBe("ls1");
  expect(picker.disabled).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Performance Mode" }));
  expect(state.save).toHaveBeenCalledWith("scaling_method", "ls1-performance");
});

test("a runtime-only scaling fallback leaves the saved LS1 selection available", () => {
  state.liveLs1Fallback = true;
  render(<Content />);
  openProfiles();
  fireEvent.click(screen.getByRole("tab", { name: "Scaling" }));
  expect(
    screen.getByRole<HTMLOptionElement>("option", { name: "LS1" })
      .selected,
  ).toBe(true);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(state.saveChanges).not.toHaveBeenCalled();
});

test.each([false, true])(
  "installed Renderer keeps all feature edits accessible with update required=%s and missing Lossless Scaling",
  (updateRequired) => {
    state.updateRequired = updateRequired;
    render(<Content />);
    // A pending Renderer update opens first, without locking the other tabs.
    expect(Boolean(screen.queryByText("MAKO Renderer update required"))).toBe(
      updateRequired,
    );
    openProfiles();
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Profile editor")).toBeTruthy();
    expect(
      screen
        .getByRole("tab", { name: "Frame-gen" })
        .getAttribute("aria-selected"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Frame-gen" }));
    const frameGeneration = screen.getByRole("button", {
      name: "Enable Frame-gen",
    });
    expect((frameGeneration as HTMLButtonElement).disabled).toBe(false);
    expect(frameGeneration.getAttribute("aria-pressed")).toBe("true");
    expect(state.save).not.toHaveBeenCalled();
    fireEvent.click(frameGeneration);
    expect(state.save).toHaveBeenCalledWith(
      "frame_generation_provisioned",
      false,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Scaling" }));
    const scaling = screen.getByRole("button", {
      name: "Enable Scaling Experimental",
    });
    expect((scaling as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(scaling);
    expect(state.save).toHaveBeenCalledWith("scaling_enabled", true);

    fireEvent.click(screen.getByRole("tab", { name: "Shaders" }));
    const shaders = screen.getByRole("button", {
      name: "Enable shaders (Restart)",
    });
    expect((shaders as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(shaders);
    expect(state.save).toHaveBeenCalledWith(
      "external_vulkan_layer",
      "vkbasalt",
    );
    expect(screen.queryByTestId("configuration-groups")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Tweaks" }));
    expect(
      screen
        .getAllByTestId("configuration-groups")
        .map((groups) => groups.textContent),
    ).toEqual(["compatibility", "external-tools,manual-overrides"]);
  },
);

test("the profile gate still requires MAKO Renderer itself", () => {
  state.installed = false;
  render(<Content />);
  expect(screen.queryByText("Profile editor")).toBeNull();
  expect(
    screen.queryByRole("tablist", { name: "Image Processing" }),
  ).toBeNull();
  expect(state.save).not.toHaveBeenCalled();
});

test("first installation immediately unlocks the editor without Lossless Scaling", () => {
  state.installed = false;
  const { rerender } = render(<Content />);
  expect(screen.queryByText("Profile editor")).toBeNull();
  state.installed = true;
  rerender(<Content />);
  openProfiles();
  expect(screen.getByText("Profile editor")).toBeTruthy();
  expect(
    screen.getByRole("tablist", { name: "Image Processing" }),
  ).toBeTruthy();
  expect(state.save).not.toHaveBeenCalled();
});
