import { Tabs } from "@decky/ui";
import { useRef, type ReactNode } from "react";
import { FaExternalLinkAlt, FaGamepad, FaSteam, FaTools } from "react-icons/fa";
import { useSteadyTabScroll } from "../hooks/useSteadyTabScroll";
import t from "../i18n/i18n";
import { InfoVisibility } from "./InfoVisibility";

export type PanelTabId = "now-playing" | "steam" | "non-steam" | "settings";

interface PanelTabsProps {
  activeTab: PanelTabId;
  onTabChange: (tab: PanelTabId) => void;
  /** Tabs without content are left out. */
  contents: Partial<Record<PanelTabId, () => ReactNode>>;
}

// Layout adapted from decky-lsfg-vk (BSD-3-Clause, see THIRD_PARTY_NOTICES.md):
// the tab row stays in place while each tab scrolls on its own.
const panelTabsCss = `
  .Mako_PanelTabs > div > div:first-child {
    background: #0d141c;
    box-shadow: none;
    backdrop-filter: none;
  }
  /* The settings groups inside a tab are tab panels too, but must not add the
     same side padding again: Steam's sliders do not shrink below 270px. */
  .Mako_PanelTabs [role="tabpanel"]:not([data-mako-modality-panel]) {
    padding-left: 8px !important;
    padding-right: 8px !important;
  }
  .Mako_PanelTabs [role="tablist"][aria-orientation="horizontal"] {
    display: flex;
    flex-wrap: nowrap;
    justify-content: center;
  }
  .Mako_PanelTabs [role="tablist"][aria-orientation="horizontal"] [role="tab"] {
    flex: 0 1 auto;
    min-width: 0;
    box-sizing: border-box;
    padding-left: 8px !important;
    padding-right: 8px !important;
    display: flex !important;
    align-items: center;
    justify-content: center;
  }
  .Mako_PanelTabContent {
    padding-bottom: 96px;
  }
`;

export function PanelTabs({
  activeTab,
  onTabChange,
  contents,
}: PanelTabsProps) {
  const panel = useRef<HTMLDivElement>(null);
  useSteadyTabScroll(panel);
  const options: { id: PanelTabId; label: string; icon: ReactNode }[] = [
    {
      id: "now-playing",
      label: t("TABS_NOW_PLAYING", "Now Playing"),
      icon: <FaGamepad size={18} />,
    },
    {
      id: "steam",
      label: t("TABS_STEAM_GAMES", "Steam Games"),
      icon: <FaSteam size={18} />,
    },
    {
      id: "non-steam",
      label: t("TABS_NON_STEAM_GAMES", "Non-Steam Games"),
      icon: <FaExternalLinkAlt size={16} />,
    },
    {
      id: "settings",
      label: t("TABS_SETTINGS", "MAKO Settings"),
      icon: <FaTools size={18} />,
    },
  ];
  const tabs = options
    .filter(({ id }) => contents[id])
    .map(({ id, label, icon }) => ({
      id,
      title: (
        <span aria-label={label} style={{ display: "flex" }}>
          {icon}
        </span>
      ),
      // One editor exists at a time, so only the open tab renders.
      content:
        id === activeTab ? (
          <div className="Mako_PanelTabContent">
            <InfoVisibility>{contents[id]?.()}</InfoVisibility>
          </div>
        ) : null,
    }));

  return (
    <div
      ref={panel}
      className="Mako_PanelTabs"
      style={{
        height: "95%",
        width: "300px",
        position: "fixed",
        marginTop: "-12px",
        overflow: "hidden",
      }}
    >
      <style>{panelTabsCss}</style>
      <Tabs
        activeTab={activeTab}
        onShowTab={(tab: string) => {
          if (tabs.some(({ id }) => id === tab)) onTabChange(tab as PanelTabId);
        }}
        tabs={tabs}
      />
    </div>
  );
}
