import { GamepadButton, PanelSectionRow } from "@decky/ui";
import {
  createRef,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import t from "../i18n/i18n";
import { MakoFocusable, type MakoNavigationHandle } from "./MakoUi";

export type ModalityId =
  | "frame-generation"
  | "spatial"
  | "shaders"
  | "performance"
  | "advanced"
  | "compatibility";

interface ModalityTabsProps {
  activeModality: ModalityId;
  onModalityChange: (modality: ModalityId) => void;
}

interface ModalityOption {
  id: ModalityId;
  label: string;
  /** A shorter name, where the full one does not fit. */
  shortLabel: string;
}

function modalityButtonStyle(active: boolean, focused: boolean): CSSProperties {
  return {
    boxSizing: "border-box",
    minWidth: 0,
    width: "100%",
    height: "32px",
    padding: "0 4px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "2px",
    borderBottom: `2px solid ${active ? "#1a9fff" : "transparent"}`,
    // Steam's own buttons turn white under focus.
    color: focused ? "#0e141b" : active ? "#ffffff" : "#b8bcbf",
    background: focused
      ? "#ffffff"
      : active
        ? "rgba(255, 255, 255, 0.15)"
        : "rgba(255, 255, 255, 0.06)",
    fontSize: "12px",
  };
}

export function ModalityTabs({
  activeModality,
  onModalityChange,
}: ModalityTabsProps) {
  const selector = useRef<HTMLDivElement>(null);
  const navigation = useRef<RefObject<MakoNavigationHandle>[]>([]);
  const [focusedModality, setFocusedModality] = useState<ModalityId | null>(
    null,
  );
  const options: ModalityOption[] = [
    {
      id: "frame-generation",
      label: t("CONTENT_TAB_FRAME_GENERATION", "Frame-gen"),
      shortLabel: t("CONTENT_TAB_FRAME_GENERATION", "Frame-gen"),
    },
    {
      id: "spatial",
      label: t("CONTENT_TAB_SCALING", "Scaling"),
      shortLabel: t("CONTENT_TAB_SCALING", "Scaling"),
    },
    {
      id: "shaders",
      label: t("CONTENT_TAB_SHADERS", "Shaders"),
      shortLabel: t("CONTENT_TAB_SHADERS", "Shaders"),
    },
    {
      id: "performance",
      label: t("CONTENT_TAB_PERFORMANCE", "Performance"),
      shortLabel: t("CONTENT_TAB_PERFORMANCE_SHORT", "Perf"),
    },
    {
      id: "advanced",
      label: t("CONTENT_TAB_ADVANCED", "Advanced"),
      shortLabel: t("CONTENT_TAB_ADVANCED", "Advanced"),
    },
    {
      id: "compatibility",
      label: t("CONTENT_TAB_COMPATIBILITY", "Tweaks"),
      shortLabel: t("CONTENT_TAB_COMPATIBILITY", "Tweaks"),
    },
  ];

  const blur = (modality: ModalityId) => {
    setFocusedModality((current) => (current === modality ? null : current));
  };

  const navigate = (
    index: number,
    key: string | undefined,
    event: Pick<Event, "preventDefault" | "stopPropagation">,
    button?: GamepadButton,
  ) => {
    const columns = 3;
    let next = index;
    if (key === "ArrowLeft" && index % columns > 0) next--;
    if (key === "ArrowRight" && index % columns < columns - 1) next++;
    if (key === "ArrowUp") next -= columns;
    if (key === "ArrowDown") next += columns;
    // Leave outer edges to Steam so focus can leave the settings grid.
    if (next === index || next < 0 || next >= options.length) return;
    const handle = navigation.current[next]?.current;
    let moved = false;
    if (handle) {
      // In-game Steam trees use virtual focus; DOM focus alone cannot move it.
      moved = handle.TakeFocus(button);
    } else if (button === undefined) {
      // Keep keyboard navigation working in a browser without a Steam tree.
      const target = selector.current?.querySelector<HTMLElement>(
        `[data-modality="${options[next].id}"]`,
      );
      target?.focus({ preventScroll: true });
      moved = !!target && target.ownerDocument.activeElement === target;
    }
    // Let Steam handle the input if its navigation node cannot take focus.
    if (!moved) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <PanelSectionRow>
      <div
        ref={selector}
        data-mako-modality-selector="true"
        style={{
          width: "100%",
          boxSizing: "border-box",
          margin: "8px 0",
        }}
      >
        <MakoFocusable
          role="tablist"
          aria-label={t("CONTENT_IMAGE_PROCESSING", "Image Processing")}
          flow-children="grid"
          data-mako-focus-scroll="group"
          noFocusRing
          style={{
            width: "100%",
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            alignItems: "stretch",
            gap: "4px",
          }}
        >
          {options.map((option, index) => {
            const active = activeModality === option.id;
            const focused = focusedModality === option.id;
            const navRef = (navigation.current[index] ??=
              createRef<MakoNavigationHandle>());
            return (
              <MakoFocusable
                key={option.id}
                navRef={navRef}
                role="tab"
                id={`mako-modality-tab-${option.id}`}
                aria-label={option.label}
                aria-selected={active}
                aria-controls={`mako-modality-panel-${option.id}`}
                data-modality={option.id}
                onClick={() => onModalityChange(option.id)}
                onActivate={() => onModalityChange(option.id)}
                onKeyDown={(event) => {
                  if (
                    event.altKey ||
                    event.ctrlKey ||
                    event.metaKey ||
                    event.shiftKey
                  )
                    return;
                  navigate(index, event.key, event);
                }}
                onButtonDown={(event) =>
                  navigate(
                    index,
                    {
                      [GamepadButton.DIR_LEFT]: "ArrowLeft",
                      [GamepadButton.DIR_RIGHT]: "ArrowRight",
                      [GamepadButton.DIR_UP]: "ArrowUp",
                      [GamepadButton.DIR_DOWN]: "ArrowDown",
                    }[event.detail.button],
                    event,
                    event.detail.button,
                  )
                }
                onMouseEnter={() => setFocusedModality(option.id)}
                onMouseLeave={() => blur(option.id)}
                onFocus={() => setFocusedModality(option.id)}
                onBlur={() => blur(option.id)}
                onGamepadFocus={() => setFocusedModality(option.id)}
                onGamepadBlur={() => blur(option.id)}
                noFocusRing
                style={modalityButtonStyle(active, focused)}
              >
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {option.shortLabel}
                </span>
              </MakoFocusable>
            );
          })}
        </MakoFocusable>
      </div>
    </PanelSectionRow>
  );
}
