import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_STEAM_LAUNCH_OPTION, getLaunchOption } from "../api/makoApi";
import {
  addMakoLaunchOption,
  analyzeLaunchOptions,
  isSteamLaunchOptionApiAvailable,
  removeMakoLaunchOption,
  watchGameLaunchDetails,
  writeGameLaunchOptions,
  type GameLaunchDetails,
  type InstalledGame,
} from "../api/steamLaunchOptions";

/** Steam reports a saved launch option within a second; longer means it was not saved. */
const WRITE_CONFIRM_TIMEOUT_MS = 4000;

export interface GameLaunchOption {
  /** Undefined until Steam describes the game. */
  details?: GameLaunchDetails;
  /** The game starts through MAKO. */
  enabled: boolean;
  /** MAKO can switch its launch option without touching anything else. */
  canChange: boolean;
  /** The options are too complex for MAKO to edit. */
  needsManualEdit: boolean;
  setEnabled: (enable: boolean) => Promise<void>;
}

/** Watch and switch MAKO's launch option for one Steam game or shortcut. */
export function useGameLaunchOption({
  appId,
  name,
  isShortcut,
}: InstalledGame): GameLaunchOption {
  const [launchOption, setLaunchOption] = useState<string | null>(null);
  const [details, setDetails] = useState<GameLaunchDetails>();
  const [pending, setPending] = useState<string | null>(null);
  const write = useRef<{
    expected: string;
    settle: (error?: Error) => void;
  } | null>(null);

  useEffect(() => {
    let active = true;
    getLaunchOption()
      .then((result) => result.launch_option || DEFAULT_STEAM_LAUNCH_OPTION)
      .catch(() => DEFAULT_STEAM_LAUNCH_OPTION)
      .then((option) => {
        if (active) setLaunchOption(option);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setDetails(undefined);
    let stop = () => {};
    try {
      if (isSteamLaunchOptionApiAvailable())
        stop = watchGameLaunchDetails({ appId, name, isShortcut }, (next) => {
          setDetails(next);
          if (write.current?.expected === next.launchOptions.trim())
            write.current.settle();
        });
    } catch {
      // The game stays unreadable and read-only.
    }
    return () => {
      stop();
      write.current?.settle();
    };
  }, [appId, isShortcut]);

  const analysis = analyzeLaunchOptions(
    pending ?? details?.launchOptions ?? "",
  );
  const runsFromTarget = details?.shortcutSetup === "target";
  const enabled = !!details && (runsFromTarget || analysis.enabled);

  const setEnabled = useCallback(
    async (enable: boolean) => {
      if (!details || launchOption === null || write.current) return;
      const next = enable
        ? addMakoLaunchOption(details.launchOptions, launchOption)
        : removeMakoLaunchOption(details.launchOptions);
      if (next === null || next === details.launchOptions.trim()) return;
      setPending(next);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => write.current?.settle(new Error("Steam did not confirm")),
          WRITE_CONFIRM_TIMEOUT_MS,
        );
        // Recorded first: Steam may confirm it before the setter returns.
        write.current = {
          expected: next,
          settle: (error) => {
            clearTimeout(timer);
            write.current = null;
            setPending(null);
            if (error) reject(error);
            else resolve();
          },
        };
        try {
          writeGameLaunchOptions({ appId, name, isShortcut }, next);
        } catch (error) {
          write.current?.settle(
            error instanceof Error ? error : new Error(String(error)),
          );
        }
      });
    },
    [appId, name, isShortcut, details, launchOption],
  );

  return {
    details,
    enabled,
    canChange:
      !!details &&
      launchOption !== null &&
      pending === null &&
      !runsFromTarget &&
      analysis.editable &&
      (enabled || !details.shortcutSetup),
    needsManualEdit: !!details && !analysis.editable && !details.shortcutSetup,
    setEnabled,
  };
}
