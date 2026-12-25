import {
  Field,
  PanelSection,
  PanelSectionRow,
  type AppOverview,
} from "@decky/ui";
import { useMemo, useRef, type ReactNode } from "react";
import type { ProfileDetails } from "../api/makoApi";
import {
  getInstalledGames,
  type InstalledGame,
} from "../api/steamLaunchOptions";
import { useGameLaunchOption } from "../hooks/useGameLaunchOption";
import t from "../i18n/i18n";
import { LaunchOptionToggle } from "./GamesTab";
import { MakoInlineTip } from "./MakoUi";

/** Offered only for a game that Steam started without MAKO. */
function RunningGameLaunchOption({ game }: { game: InstalledGame }) {
  const option = useGameLaunchOption(game);
  // Stays after it is switched on, so focus is not lost under the player.
  const startedOff = useRef(false);
  if (option.details && !option.enabled) startedOff.current = true;
  return startedOff.current ? <LaunchOptionToggle option={option} /> : null;
}

interface NowPlayingTabProps {
  /** Undefined while only a native Steam stream is running. */
  app?: AppOverview;
  /** The running game's own profile; without one it uses Default. */
  profile?: ProfileDetails;
  profilesKnown: boolean;
  editingLabel: string;
  editor: ReactNode;
  status: ReactNode;
}

/** Everything that can change while the game runs, on one page. */
export function NowPlayingTab({
  app,
  profile,
  profilesKnown,
  editingLabel,
  editor,
  status,
}: NowPlayingTabProps) {
  // Steam's library entry says whether the game is a shortcut, which decides
  // where its launch options are stored.
  const appId = app ? Number(app.appid) : null;
  const game = useMemo(
    () => getInstalledGames().find((entry) => entry.appId === appId),
    [appId],
  );
  return (
    <>
      <PanelSection>
        <PanelSectionRow>
          <Field
            label={app?.display_name ?? editingLabel}
            description={
              app && (
                <span data-mako-info-keep="true">
                  {t("GAMES_EDITING_PROFILE", "Profile: {profile}", {
                    profile: editingLabel,
                  })}
                </span>
              )
            }
          />
        </PanelSectionRow>
      </PanelSection>
      {app && profilesKnown && !profile && (
        <PanelSectionRow>
          <MakoInlineTip>
            {t(
              "GAMES_NO_PROFILE",
              "Changes save automatically. Your first one creates this game's own profile.",
            )}
          </MakoInlineTip>
        </PanelSectionRow>
      )}
      {app && game && <RunningGameLaunchOption key={app.appid} game={game} />}
      {editor}
      {status}
    </>
  );
}
