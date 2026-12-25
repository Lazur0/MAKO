import { PanelSectionRow, TextField } from "@decky/ui";
import { ACTIVE_IN, DLL, GPU } from "../../config/configSchema";
import t from "../../i18n/i18n";
import { MakoSectionHeader } from "../MakoUi";
import type { ConfigurationGroupProps } from "./types";
import { CollapseControl } from "./CollapseControl";

export function ManualOverridesConfigurationGroup({
  config,
  onConfigChange,
  collapsed,
  onToggle,
}: ConfigurationGroupProps) {
  return (
    <>
      <MakoSectionHeader>
        {t("CONFIG_MANUAL_OVERRIDES_TITLE", "Manual Overrides")}
      </MakoSectionHeader>

      {onToggle && (
        <CollapseControl
          containerClassName="MAKO_ManualOverridesCollapseButton_Container"
          collapsed={collapsed}
          onToggle={onToggle}
        />
      )}

      {!collapsed && (
        <PanelSectionRow>
          <div className="MAKO_ManualOverrideFields">
            <TextField
              label={t("CONFIG_DLL_PATH", "Lossless.dll Path")}
              description={
                <span className="Mako_OptionDescription">
                  {t(
                    "CONFIG_DLL_PATH_DESC",
                    "Optional full path to Lossless.dll. Leave blank to use MAKO Renderer automatic discovery.",
                  )}
                </span>
              }
              value={config.dll}
              onChange={(event) =>
                onConfigChange(DLL, event.currentTarget.value)
              }
            />

            <TextField
              label={t("CONFIG_GPU", "GPU")}
              description={
                <span className="MAKO_GpuDescription Mako_OptionDescription">
                  {t(
                    "CONFIG_GPU_DESC",
                    "Optional GPU name, vendor:device ID, or PCI bus ID. Applies in the running game after a brief pause.",
                  )}
                </span>
              }
              value={config.gpu}
              onChange={(event) =>
                onConfigChange(GPU, event.currentTarget.value)
              }
            />

            <TextField
              label={t("CONFIG_ACTIVE_IN", "Matched Processes")}
              description={
                <span className="Mako_OptionDescription">
                  {t(
                    "CONFIG_ACTIVE_IN_DESC",
                    "Comma-separated process names. Game capture fills these; edit only to add a launcher or emulator alias.",
                  )}
                </span>
              }
              value={config.active_in}
              onChange={(event) =>
                onConfigChange(ACTIVE_IN, event.currentTarget.value)
              }
            />
          </div>
        </PanelSectionRow>
      )}
    </>
  );
}
