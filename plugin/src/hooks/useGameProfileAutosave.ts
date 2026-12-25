import { useRef } from "react";
import type { ConfigUpdateResult } from "../api/makoApi";
import type {
  ConfigurationData,
  ConfigurationPatch,
} from "../config/configSchema";

interface GameProfileAutosaveOptions {
  /** A game runs without a profile of its own, so the editor shows Default. */
  needsProfile: () => boolean;
  createProfile: () => Promise<string>;
  /** Select the new profile and show its saved settings. */
  openProfile: (profileName: string, powerMode: string) => Promise<void>;
  reloadProfiles: () => Promise<void>;
  /** Show what is really saved again after a failure. */
  restoreEditor: (error: unknown) => Promise<void>;
  editingProfile: string;
  getEditingPowerMode: () => string;
  applyConfigPatch: (changes: ConfigurationPatch) => void;
  saveConfigChanges: (changes: ConfigurationPatch) => Promise<void>;
  saveConfigField: (
    fieldName: keyof ConfigurationData,
    value: boolean | number | string,
  ) => Promise<void>;
  flushConfigChanges: () => Promise<void>;
  updateProfileConfigFields: (
    profileName: string,
    changes: ConfigurationPatch,
    powerMode?: string,
  ) => Promise<ConfigUpdateResult>;
}

/**
 * Gives a running game its own profile at the first change, so nothing has to
 * be saved by hand and Default never receives one game's settings.
 *
 * Edits made while the profile is created are shown at once, merged, and
 * written to the new profile in order. Other edits use the normal writer.
 */
export function useGameProfileAutosave({
  needsProfile,
  createProfile,
  openProfile,
  reloadProfiles,
  restoreEditor,
  editingProfile,
  getEditingPowerMode,
  applyConfigPatch,
  saveConfigChanges,
  saveConfigField,
  flushConfigChanges,
  updateProfileConfigFields,
}: GameProfileAutosaveOptions) {
  const pending = useRef<ConfigurationPatch>({});
  const creation = useRef<Promise<string | null> | null>(null);

  const create = async (): Promise<string | null> => {
    const powerMode = getEditingPowerMode();
    const writePending = async (profileName: string) => {
      const changes = pending.current;
      pending.current = {};
      const result = await updateProfileConfigFields(
        profileName,
        changes,
        powerMode,
      );
      if (!result.success) throw new Error(result.error || "Unknown error");
      return changes;
    };
    const hasPending = () => Object.keys(pending.current).length > 0;
    try {
      await flushConfigChanges();
      const profileName = await createProfile();
      while (hasPending()) await writePending(profileName);
      await openProfile(profileName, powerMode);
      await reloadProfiles();
      // Loading replaced what was shown; restore edits made meanwhile.
      while (hasPending()) applyConfigPatch(await writePending(profileName));
      return profileName;
    } catch (error) {
      pending.current = {};
      await restoreEditor(error);
      return null;
    }
  };
  const ensure = () => {
    creation.current ??= create().finally(() => {
      creation.current = null;
    });
    return creation.current;
  };

  const usesWriter = () => !creation.current && !needsProfile();
  const saveToNewProfile = (changes: ConfigurationPatch): Promise<void> => {
    applyConfigPatch(changes);
    pending.current = { ...pending.current, ...changes };
    void ensure();
    return Promise.resolve();
  };

  return {
    saveConfigChanges: (changes: ConfigurationPatch) =>
      usesWriter() ? saveConfigChanges(changes) : saveToNewProfile(changes),
    saveConfigField: async (
      fieldName: keyof ConfigurationData,
      value: boolean | number | string,
    ) =>
      usesWriter()
        ? saveConfigField(fieldName, value)
        : saveToNewProfile({ [fieldName]: value } as ConfigurationPatch),
    /**
     * Finish queued writes and name the profile that other saved actions,
     * such as shaders and power settings, must change. Null after a failure.
     */
    prepareProfile: async (): Promise<string | null> => {
      if (!usesWriter()) return ensure();
      await flushConfigChanges();
      return editingProfile;
    },
  };
}
