import {
  ButtonItem,
  ConfirmModal,
  Field,
  PanelSection,
  PanelSectionRow,
  ToggleField,
  showModal,
} from "@decky/ui";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { RiArrowDownSFill, RiArrowUpSFill } from "react-icons/ri";
import type { ProfileDetails } from "../api/makoApi";
import {
  getInstalledGames,
  type InstalledGame,
} from "../api/steamLaunchOptions";
import {
  useGameLaunchOption,
  type GameLaunchOption,
} from "../hooks/useGameLaunchOption";
import { usePersistentCollapseState } from "../hooks/usePersistentCollapseState";
import t from "../i18n/i18n";
import { showErrorToast } from "../utils/toastUtils";
import { manualEditText, setupHint } from "./LaunchOptionGamesModal";
import { MakoFocusable, MakoInlineTip, MakoPageHeader } from "./MakoUi";

const FOCUSABLE = 'button, [role="button"], [tabindex]';

/** Move focus once the view that replaced the focused control has rendered. */
function useFocusOnOpen(
  container: RefObject<HTMLElement>,
  selector: string | null,
  view?: unknown,
) {
  useEffect(() => {
    if (!selector) return;
    const frame = requestAnimationFrame(() => {
      const target =
        container.current?.querySelector<HTMLElement>(selector) ??
        // The game may now sit in a collapsed group.
        container.current?.querySelector<HTMLElement>("button");
      target?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [view]);
}

/** Switch MAKO on or off for the next launch of one game. */
export function LaunchOptionToggle({ option }: { option: GameLaunchOption }) {
  const { details, enabled, canChange, needsManualEdit, setEnabled } = option;
  const hint = details ? setupHint(details) : null;
  const change = async (value: boolean) => {
    try {
      await setEnabled(value);
    } catch (error) {
      showErrorToast(
        t("LAUNCH_GAMES_FAILED", "Could not update launch options"),
        String(error),
      );
    }
  };
  return (
    <>
      <PanelSectionRow>
        <ToggleField
          label={t("GAMES_START_WITH_MAKO", "Start with MAKO")}
          description={t(
            "GAMES_NEXT_LAUNCH",
            "Applies the next time the game starts.",
          )}
          checked={enabled}
          disabled={!canChange}
          onChange={(value) => void change(value)}
        />
      </PanelSectionRow>
      {(hint || needsManualEdit) && (
        <PanelSectionRow>
          <MakoInlineTip
            tone={details?.shortcutSetup === "target" ? "info" : "warning"}
            alwaysVisible
          >
            {hint ?? manualEditText()}
          </MakoInlineTip>
        </PanelSectionRow>
      )}
    </>
  );
}

function GameGroup({
  title,
  games,
  collapsed,
  onToggle,
  onOpen,
}: {
  title: string;
  games: InstalledGame[];
  collapsed: boolean;
  onToggle: () => void;
  onOpen: (game: InstalledGame) => void;
}) {
  if (games.length === 0) return null;
  return (
    <>
      <PanelSectionRow>
        <ButtonItem layout="below" bottomSeparator="none" onClick={onToggle}>
          {collapsed ? <RiArrowDownSFill /> : <RiArrowUpSFill />} {title}
        </ButtonItem>
      </PanelSectionRow>
      {!collapsed &&
        games.map((game) => (
          <PanelSectionRow key={game.appId}>
            <div data-mako-game={game.appId}>
              <Field
                label={game.name}
                highlightOnFocus
                onActivate={() => onOpen(game)}
              />
            </div>
          </PanelSectionRow>
        ))}
    </>
  );
}

function GameList({
  games,
  profileFor,
  returnTo,
  storageKey,
  onOpen,
}: {
  games: InstalledGame[];
  profileFor: (game: InstalledGame) => ProfileDetails | undefined;
  returnTo: number | null;
  storageKey: string;
  onOpen: (game: InstalledGame) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [configuredCollapsed, setConfiguredCollapsed] =
    usePersistentCollapseState(
      `mako-${storageKey}-configured-collapsed`,
      false,
      "configured games",
    );
  const [availableCollapsed, setAvailableCollapsed] =
    usePersistentCollapseState(
      `mako-${storageKey}-available-collapsed`,
      true,
      "available games",
    );
  useFocusOnOpen(
    container,
    returnTo === null
      ? null
      : `[data-mako-game="${returnTo}"] :is(${FOCUSABLE})`,
  );
  const configured = games.filter((game) => profileFor(game));
  const available = games.filter((game) => !profileFor(game));
  return (
    <div ref={container}>
      {games.length === 0 && (
        <PanelSectionRow>
          <Field label={t("LAUNCH_GAMES_NONE", "No installed games found")} />
        </PanelSectionRow>
      )}
      <GameGroup
        title={t("GAMES_CONFIGURED", "Configured ({count})", {
          count: String(configured.length),
        })}
        games={configured}
        collapsed={configuredCollapsed}
        onToggle={() => setConfiguredCollapsed(!configuredCollapsed)}
        onOpen={onOpen}
      />
      <GameGroup
        title={t("GAMES_AVAILABLE", "Available ({count})", {
          count: String(available.length),
        })}
        games={available}
        collapsed={availableCollapsed}
        onToggle={() => setAvailableCollapsed(!availableCollapsed)}
        onOpen={onOpen}
      />
    </div>
  );
}

function GameDetails({
  game,
  profile,
  locked,
  editor,
  onBack,
  onEnable,
  onRemove,
}: {
  game: InstalledGame;
  profile?: ProfileDetails;
  locked: boolean;
  editor: ReactNode;
  onBack: () => void;
  onEnable: (game: InstalledGame) => Promise<void>;
  onRemove: (profile: ProfileDetails) => Promise<void>;
}) {
  const option = useGameLaunchOption(game);
  const container = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  // The enable button gives way to the settings, so start again from the top.
  useFocusOnOpen(container, "button", !!profile);

  const enable = async () => {
    setBusy(true);
    try {
      await onEnable(game);
      if (option.canChange && !option.enabled) await option.setEnabled(true);
    } catch (error) {
      showErrorToast(
        t("GAMES_ENABLE_FAILED", "Could not enable MAKO for this game"),
        String(error),
      );
    } finally {
      setBusy(false);
    }
  };
  const remove = async (target: ProfileDetails) => {
    setBusy(true);
    try {
      if (option.canChange && option.enabled) await option.setEnabled(false);
      await onRemove(target);
      onBack();
    } catch (error) {
      showErrorToast(
        t("PROFILE_DELETE_FAILED", "Failed to delete profile"),
        String(error),
      );
      setBusy(false);
    }
  };
  const confirmRemove = (target: ProfileDetails) =>
    showModal(
      <ConfirmModal
        strTitle={t("PROFILE_DELETE_TITLE", "Delete Game / Process Profile")}
        strDescription={t(
          "PROFILE_DELETE_CONFIRM",
          'Delete "{profile}" and all of its saved settings?',
          { profile: target.display_name },
        )}
        strOKButtonText={t("PROFILE_DELETE_BTN", "Delete")}
        strCancelButtonText={t("PROFILE_CANCEL_BTN", "Cancel")}
        onOK={() => void remove(target)}
      />,
    );

  return (
    <MakoFocusable flow-children="column" onCancelButton={onBack}>
      <div ref={container}>
        {/* Like decky-lsfg-vk, only the header is a section. Settings use the
            whole panel width, which Steam's sliders need. */}
        <PanelSection>
          <MakoPageHeader title={game.name} onBack={onBack} />
        </PanelSection>
        {!profile && (
          <PanelSectionRow>
            <div>
              <ButtonItem
                layout="below"
                bottomSeparator="none"
                disabled={busy || locked}
                onClick={() => void enable()}
              >
                {t("GAMES_ENABLE", "Enable MAKO for this game")}
              </ButtonItem>
            </div>
          </PanelSectionRow>
        )}
        {(profile || option.enabled || option.details?.shortcutSetup) && (
          <LaunchOptionToggle option={option} />
        )}
        {locked && (
          <PanelSectionRow>
            <MakoInlineTip alwaysVisible>
              {t(
                "GAMES_LOCKED",
                "Close the running game to edit another game's settings.",
              )}
            </MakoInlineTip>
          </PanelSectionRow>
        )}
        {profile && !locked && editor}
        {profile && (
          <PanelSectionRow>
            <div>
              <ButtonItem
                layout="below"
                bottomSeparator="none"
                disabled={busy || locked}
                onClick={() => confirmRemove(profile)}
              >
                {t("GAMES_REMOVE", "Remove profile")}
              </ButtonItem>
            </div>
          </PanelSectionRow>
        )}
      </div>
    </MakoFocusable>
  );
}

export interface GamesTabProps {
  shortcuts: boolean;
  /** Undefined while loading, null when the profiles could not be read. */
  profiles?: ProfileDetails[] | null;
  runningAppId: string | null;
  /** A running game or stream owns the editor. */
  locked: boolean;
  editingProfile: string;
  editor: ReactNode;
  onSelectProfile: (profileName: string) => Promise<void>;
  onEnable: (game: InstalledGame) => Promise<void>;
  onRemove: (profile: ProfileDetails) => Promise<void>;
  onShowRunningGame: () => void;
}

/** Steam or non-Steam games, each opening its own settings page. */
export function GamesTab({
  shortcuts,
  profiles,
  runningAppId,
  locked,
  editingProfile,
  editor,
  onSelectProfile,
  onEnable,
  onRemove,
  onShowRunningGame,
}: GamesTabProps) {
  const [opened, setOpened] = useState<InstalledGame | null>(null);
  const [returnTo, setReturnTo] = useState<number | null>(null);
  const games = useMemo(
    () => getInstalledGames().filter((game) => game.isShortcut === shortcuts),
    [shortcuts],
  );
  const profileFor = (game: InstalledGame) =>
    profiles?.find((profile) => profile.steam_app_id === String(game.appId));
  const openedProfile = opened ? profileFor(opened) : undefined;

  const open = (game: InstalledGame) => {
    if (String(game.appId) === runningAppId) {
      onShowRunningGame();
      return;
    }
    setOpened(game);
    const profile = profileFor(game);
    if (!profile || locked) return;
    onSelectProfile(profile.profile_name).catch((error) =>
      showErrorToast(
        t("PROFILE_SWITCH_FAILED", "Failed to switch profile"),
        String(error),
      ),
    );
  };

  const loadProblem = profiles === null && (
    <PanelSectionRow>
      <MakoInlineTip tone="warning" alwaysVisible>
        {t("PROFILE_LOAD_FAILED", "Failed to load profiles")}
      </MakoInlineTip>
    </PanelSectionRow>
  );
  if (opened)
    return (
      <>
        {loadProblem}
        <GameDetails
          key={opened.appId}
          game={opened}
          profile={openedProfile}
          locked={locked}
          editor={
            // Never show another profile's settings under this game's name.
            openedProfile?.profile_name === editingProfile ? editor : null
          }
          onBack={() => {
            setReturnTo(opened.appId);
            setOpened(null);
          }}
          onEnable={onEnable}
          onRemove={onRemove}
        />
      </>
    );
  return (
    <PanelSection
      title={
        shortcuts
          ? t("TABS_NON_STEAM_GAMES", "Non-Steam Games")
          : t("TABS_STEAM_GAMES", "Steam Games")
      }
    >
      {loadProblem}
      {profiles && (
        <GameList
          games={games}
          profileFor={profileFor}
          returnTo={returnTo}
          storageKey={shortcuts ? "shortcuts" : "steam-games"}
          onOpen={open}
        />
      )}
    </PanelSection>
  );
}
