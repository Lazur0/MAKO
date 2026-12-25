import { ButtonItem, PanelSectionRow } from "@decky/ui";
import { RiArrowDownSFill, RiArrowUpSFill } from "react-icons/ri";

export function CollapseControl({
  containerClassName,
  collapsed,
  onToggle,
}: {
  containerClassName: string;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <PanelSectionRow>
      <div
        className={containerClassName}
        style={{ marginTop: "2px", marginBottom: "4px" }}
      >
        <ButtonItem layout="below" bottomSeparator="none" onClick={onToggle}>
          {collapsed ? <RiArrowDownSFill /> : <RiArrowUpSFill />}
        </ButtonItem>
      </div>
    </PanelSectionRow>
  );
}
