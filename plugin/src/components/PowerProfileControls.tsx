import { useRef, useState } from "react";
import { PanelSectionRow, ToggleField } from "@decky/ui";
import { MakoDropdownItem } from "./MakoDropdown";
import { setProfilePowerModes } from "../api/makoApi";
import { showErrorToast } from "../utils/toastUtils";
import t from "../i18n/i18n";
import { MakoInfo } from "./MakoInfo";
import { MakoRevealed, MakoSectionTail } from "./MakoUi";

interface Props {
  profileName: string;
  enabled: boolean;
  powerMode: string;
  powerSource: string;
  disabled?: boolean;
  /** Finishes queued writes and names the profile to change. */
  prepareProfile?: () => Promise<string | null>;
  loadProfileConfig: (name: string, mode?: string) => Promise<void>;
}

export function PowerProfileControls({
  profileName,
  enabled,
  powerMode,
  powerSource,
  disabled = false,
  prepareProfile,
  loadProfileConfig,
}: Props) {
  const [busy, setBusy] = useState(false);
  const currentProfile = useRef(profileName);
  currentProfile.current = profileName;
  const changeEnabled = async (value: boolean) => {
    setBusy(true);
    try {
      const profile = prepareProfile ? await prepareProfile() : profileName;
      if (!profile) return;
      const result = await setProfilePowerModes(profile, value);
      if (!result.success) throw new Error(result.error || "Unknown error");
      if (currentProfile.current === profile) await loadProfileConfig(profile);
    } catch (error) {
      showErrorToast(
        t("PROFILE_UPDATE_CONFIG_FAILED", "Failed to update profile config"),
        String(error),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PanelSectionRow>
        <ToggleField
          label={t("POWER_SEPARATE", "Separate power settings")}
          bottomSeparator={enabled ? undefined : "none"}
          checked={enabled}
          disabled={busy || disabled}
          onChange={(value) => void changeEnabled(value)}
        />
      </PanelSectionRow>
      {enabled && (
        <MakoRevealed>
          <PanelSectionRow>
            <MakoDropdownItem
              label={t("POWER_EDIT_MODE", "Settings for")}
              bottomSeparator="none"
              selectedOption={powerMode}
              disabled={busy || disabled}
              rgOptions={[
                { data: "shared", label: t("POWER_SHARED", "Base settings") },
                {
                  data: "handheld",
                  label: t("POWER_HANDHELD", "Handheld (Battery)"),
                },
                {
                  data: "docked",
                  label: t("POWER_DOCKED", "Docked (AC Power)"),
                },
              ]}
              onChange={(option) =>
                void loadProfileConfig(profileName, String(option.data))
              }
            />
          </PanelSectionRow>

          <MakoInfo as={PanelSectionRow}>
            <MakoSectionTail>
              <div
                style={{
                  paddingTop: "8px",
                  fontSize: "11px",
                  lineHeight: 1.35,
                  color: "#8b929a",
                }}
              >
                {powerSource === "docked"
                  ? t("POWER_CURRENT_AC", "Current power: AC")
                  : powerSource === "handheld"
                    ? t("POWER_CURRENT_BATTERY", "Current power: Battery")
                    : t(
                        "POWER_CURRENT_UNKNOWN",
                        "Power source unavailable; Base settings apply at startup.",
                      )}{" "}
                {t(
                  "POWER_HELP",
                  "Switches automatically with the power source. Some changes require a game restart.",
                )}
              </div>
            </MakoSectionTail>
          </MakoInfo>
        </MakoRevealed>
      )}
    </>
  );
}
