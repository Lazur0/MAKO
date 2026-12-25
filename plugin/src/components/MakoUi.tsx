import { MakoInfo } from "./MakoInfo";
import {
  DialogButton,
  Focusable,
  PanelSectionRow,
  Spinner,
  type GamepadButton,
  type NavEntryPositionPreferences,
} from "@decky/ui";
import { useEffect, useRef } from "react";
import type { ComponentProps, CSSProperties, ReactNode, Ref } from "react";
import { FaArrowLeft } from "react-icons/fa";
import { FiAlertTriangle, FiInfo, FiLink } from "react-icons/fi";
import t from "../i18n/i18n";

interface MakoSectionHeaderProps {
  children: ReactNode;
  description?: ReactNode;
  topMargin?: CSSProperties["marginTop"];
}

interface MakoReleaseIdentityProps {
  version: string;
  codename: string;
}

interface MakoSectionTailProps {
  children: ReactNode;
}

interface MakoExperimentalSettingLabelProps {
  label: string;
  badgeLabel: string;
}

type SteamFocusFlow =
  "column" | "column-reverse" | "row" | "row-reverse" | "grid" | "geometric";

export interface MakoNavigationHandle {
  TakeFocus(button?: GamepadButton): boolean;
}

/** Steam focus events carry navigation nodes, independently of DOM focus. */
export type MakoFocusEvent = CustomEvent<{
  focusedNode?: { Element?: HTMLElement | null } | null;
  blurredNode?: { Element?: HTMLElement | null } | null;
}>;

type MakoFocusableProps = Omit<
  ComponentProps<typeof Focusable>,
  "flow-children" | "onGamepadFocus" | "onGamepadBlur"
> & {
  "flow-children"?: SteamFocusFlow;
  onGamepadFocus?: (event: MakoFocusEvent) => void;
  onGamepadBlur?: (event: MakoFocusEvent) => void;
  // Steam's Focusable supports navRef, including in virtual-focus trees.
  navRef?: Ref<MakoNavigationHandle>;
  // Steam's scroll owner hooks are also omitted from Decky's Focusable types.
  scrollIntoViewWhenChildFocused?: boolean | "force";
  fnScrollIntoViewHandler?: (focused: {
    Element?: HTMLElement | null;
  }) => boolean;
  // Which child Steam focuses when navigation enters this group. FIRST, or no
  // preference, re-enters at the child that was focused last.
  navEntryPreferPosition?: NavEntryPositionPreferences;
  // Forget the last focused child when navigation enters this group, so FIRST
  // or no preference starts at the first available child.
  resetNavOnEntry?: boolean;
};

/**
 * Steam's NavEntryPositionPreferences.MAINTAIN_Y: moving up or down into a
 * column focuses its nearest end, and moving sideways keeps the row focus came
 * from. Decky declares the enum in its types only.
 */
export const makoNavEntryMaintainY = 3 as NavEntryPositionPreferences;

/** Type Steam's focus, navigation, and scroll options omitted by Decky. */
export function MakoFocusable(props: MakoFocusableProps) {
  return <Focusable {...(props as ComponentProps<typeof Focusable>)} />;
}

// Steam draws its own buttons, fields and focus; these cover only what it has no control for.
export const makoPanelDivider = "1px solid rgba(255, 255, 255, 0.1)";
export const makoAccentColor = "#1a9fff";
export const makoSectionGap = "16px";
export const makoSectionTailGap = "12px";

export const makoPanelStyle: CSSProperties = {
  overflow: "hidden",
};

export const makoPanelSectionHeaderStyle: CSSProperties = {
  padding: "12px 0 9px",
  color: "#ffffff",
  fontSize: "14px",
  fontWeight: 600,
  lineHeight: 1.25,
};

export function MakoSectionTail({ children }: MakoSectionTailProps) {
  return (
    <div
      data-mako-section-tail="true"
      style={{
        width: "100%",
        boxSizing: "border-box",
        paddingBottom: makoSectionTailGap,
      }}
    >
      {children}
    </div>
  );
}

export const makoPanelItemStyle: CSSProperties = {
  padding: "12px 0",
  borderTop: makoPanelDivider,
};

/** Used only by interactive list rows in the launch-option and Flatpak dialogs. */
export const makoModalListFocusCss = `
  .Mako_ModalListRow:hover {
    background-color: rgba(255, 255, 255, 0.06);
      }

  .Mako_ModalListRow:focus-within,
  .Mako_ModalListRow:has(.gpfocus),
  .Mako_ModalListRow:has(.gpfocuswithin) {
    background-color: rgba(255, 255, 255, 0.12);
    box-shadow: inset 0 0 0 2px #ffffff;
  }
`;

const trailingParentheticalPattern = /(\s*)(\([^()]+\)|（[^（）]+）)\s*$/u;

/** Render a translated restart-bound label while keeping its qualifier visually secondary. */
export function MakoRestartLabel({ label }: { label: string }) {
  const match = trailingParentheticalPattern.exec(label);
  if (!match || match.index === undefined) return <span>{label}</span>;

  return (
    <span>
      {label.slice(0, match.index)}
      {match[1]}
      <span
        data-mako-restart-marker="true"
        style={{
          fontSize: "0.72em",
          fontWeight: 500,
          opacity: 0.72,
          verticalAlign: "0.08em",
          whiteSpace: "nowrap",
        }}
      >
        {match[2]}
      </span>
    </span>
  );
}

/** Show early-access status with the panel's optional information. */
export function MakoExperimentalBadge({ label }: { label: string }) {
  return (
    <MakoInfo
      as="span"
      data-mako-info="true"
      data-mako-experimental-badge="true"
      style={{
        display: "inline-flex",
        alignItems: "center",
        alignSelf: "flex-start",
        padding: "1px 5px",
        border: "1px solid rgba(255, 255, 255, 0.3)",
        borderRadius: "999px",
        color: "#b8bcbf",
        fontSize: "0.62em",
        fontWeight: 600,
        lineHeight: 1.35,
        letterSpacing: "0.15px",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </MakoInfo>
  );
}

/** Place the experimental badge on its own line below the complete setting label. */
export function MakoExperimentalSettingLabel({
  label,
  badgeLabel,
}: MakoExperimentalSettingLabelProps) {
  return (
    <span
      data-mako-experimental-setting-label="true"
      style={{
        display: "inline-flex",
        alignItems: "flex-start",
        flexDirection: "column",
        rowGap: "4px",
      }}
    >
      <MakoRestartLabel label={label} />
      <MakoExperimentalBadge label={badgeLabel} />
    </span>
  );
}

/** Use info for context and potential performance effects; reserve warning for known added runtime cost. */
export function MakoInlineTip({
  children,
  tone = "info",
  alwaysVisible = false,
}: {
  children: ReactNode;
  tone?: "info" | "warning";
  alwaysVisible?: boolean;
}) {
  const isWarning = tone === "warning";
  const accentColor = isWarning ? "#f4a259" : makoAccentColor;
  const Icon = isWarning ? FiAlertTriangle : FiInfo;
  const Container = alwaysVisible ? "div" : MakoInfo;
  return (
    <Container
      role="note"
      className={alwaysVisible ? undefined : "Mako_OptionMessage"}
      data-mako-info={alwaysVisible ? undefined : "true"}
      data-tone={tone}
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "6px",
        marginTop: "7px",
        color: isWarning ? "#f7d9b4" : "#8b929a",
        fontSize: "10px",
        fontWeight: 450,
        lineHeight: 1.35,
        letterSpacing: "0.05px",
      }}
    >
      <Icon
        aria-hidden="true"
        size={11}
        style={{
          flex: "0 0 11px",
          marginTop: "1px",
          color: accentColor,
        }}
      />
      <span
        style={{
          minWidth: 0,
          overflowWrap: "anywhere",
          wordBreak: "break-word",
        }}
      >
        {children}
      </span>
    </Container>
  );
}

export function MakoSettingRelationship({ children }: { children: ReactNode }) {
  return (
    <MakoInfo
      className="Mako_OptionMessage"
      data-mako-setting-relationship="true"
      data-mako-info="true"
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "5px",
        marginTop: "5px",
        color: "#8b929a",
        fontSize: "9.5px",
        fontWeight: 450,
        lineHeight: 1.35,
        letterSpacing: "0.03px",
      }}
    >
      <FiLink
        aria-hidden="true"
        size={10}
        style={{
          flex: "0 0 10px",
          marginTop: "1px",
          color: "#8b929a",
        }}
      />
      <span style={{ minWidth: 0 }}>{children}</span>
    </MakoInfo>
  );
}

/** Rows that another setting reveals. They look like any other Steam row. */
export function MakoRevealed({ children }: { children: ReactNode }) {
  return <div data-mako-revealed="true">{children}</div>;
}

export function MakoReleaseIdentity({
  version,
  codename,
}: MakoReleaseIdentityProps) {
  const codenameSlug = codename
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return (
    <PanelSectionRow>
      <div
        aria-label={`Current release: MAKO Decky v${version}, ${codename}`}
        style={{
          width: "100%",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          margin: "-2px 0 8px",
          padding: "2px 4px 4px",
          opacity: 0.5,
          color: "#8b929a",
          fontSize: "10px",
          fontWeight: 600,
          lineHeight: 1.2,
          letterSpacing: "0.55px",
          whiteSpace: "nowrap",
        }}
      >
        <span>v{version}</span>
        <span aria-hidden="true" style={{ padding: "0 6px", color: "#557f88" }}>
          -
        </span>
        <span style={{ color: makoAccentColor }}>{codenameSlug}</span>
      </div>
    </PanelSectionRow>
  );
}

export function MakoSectionHeader({
  children,
  description,
  topMargin = makoSectionGap,
}: MakoSectionHeaderProps) {
  return (
    <PanelSectionRow>
      <div
        style={{
          width: "100%",
          boxSizing: "border-box",
          marginTop: topMargin,
          marginBottom: "6px",
          color: "#ffffff",
          fontSize: "14px",
          fontWeight: "bold",
          lineHeight: "1.25",
        }}
      >
        <div
          style={{
            paddingBottom: "3px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.2)",
          }}
        >
          {children}
        </div>
        {description && (
          <MakoInfo
            data-mako-info="true"
            style={{
              marginTop: "8px",
              color: "#8b929a",
              fontSize: "11px",
              fontWeight: "400",
              lineHeight: "1.35",
              letterSpacing: "normal",
            }}
          >
            {description}
          </MakoInfo>
        )}
      </div>
    </PanelSectionRow>
  );
}

/** The name of an opened page, with a way back beside it. */
export function MakoPageHeader({
  title,
  onBack,
}: {
  title: ReactNode;
  onBack: () => void;
}) {
  const header = useRef<HTMLDivElement>(null);
  // The control that opened the page is gone, so start from its top.
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      header.current?.querySelector<HTMLElement>("button")?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <PanelSectionRow>
      <div
        ref={header}
        style={{ display: "flex", alignItems: "center", width: "100%" }}
      >
        <DialogButton
          aria-label={t("GAMES_BACK", "Back")}
          onClick={onBack}
          style={{
            flex: "none",
            width: "48px",
            minWidth: "48px",
            height: "24px",
            minHeight: "24px",
            padding: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <FaArrowLeft />
        </DialogButton>
        <div
          style={{
            flex: 1,
            minWidth: 0,
            marginLeft: "8px",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </div>
      </div>
    </PanelSectionRow>
  );
}

export function MakoCompactSpinner({ size = 18 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flex: `0 0 ${size}px`,
        overflow: "hidden",
      }}
    >
      <Spinner
        width={size}
        height={size}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          maxWidth: `${size}px`,
          maxHeight: `${size}px`,
          display: "block",
          flex: `0 0 ${size}px`,
        }}
      />
    </span>
  );
}
