import { ShaderParametersModal } from "./settings/shaders/ShaderParametersModal";
import {
  ButtonItem,
  PanelSection,
  PanelSectionRow,
  showModal,
  Navigation,
  QuickAccessTab,
  Router,
} from "@decky/ui";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useInstallationStatus,
  useDllDetection,
  useMakoConfig,
  useRuntimeScalingStatus,
} from "../hooks/useMakoHooks";
import { useProfileManagement } from "../hooks/useProfileManagement";
import { useInstallationActions } from "../hooks/useInstallationActions";
import { useProfileSession } from "../hooks/useProfileSession";
import { useGameProfileAutosave } from "../hooks/useGameProfileAutosave";
import { useProfileConfigWriter } from "../hooks/useProfileConfigWriter";
import {
  forgetPanel,
  rememberPanel,
  restorePanel,
  type PanelView,
  type ProfilesSnapshot,
} from "../hooks/panelSnapshot";
import { PowerProfileControls } from "./PowerProfileControls";
import { StatusDisplay } from "./StatusDisplay";
import { InstallationButton } from "./InstallationButton";
import { RemotePlaySection } from "./RemotePlaySection";
import { useModelStatus } from "../hooks/useModelStatus";
import { useModelWarnings } from "../hooks/useModelWarnings";
import { ProfileManagement } from "./ProfileManagement";
import { UsageInstructions } from "./UsageInstructions";
import { FgmodClipboardButton } from "./FgmodClipboardButton";
import { FeatureSettings } from "./FeatureSettings";
import { RuntimeStatusCard } from "./RuntimeStatusCard";
import { ContentNotices } from "./ContentNotices";
import { GamesTab } from "./GamesTab";
import { NowPlayingTab } from "./NowPlayingTab";
import { PanelTabs, type PanelTabId } from "./PanelTabs";
import { AdvancedDetailsModal } from "./AdvancedDetailsModal";
import { FlatpaksModal } from "./FlatpaksModal";
import { localDevelopmentBuildInfo } from "../config/devBuildInfo.generated";
import { currentRelease } from "virtual:mako-release-info";
import { MakoFocusable, MakoPageHeader, MakoReleaseIdentity } from "./MakoUi";
import t from "../i18n/i18n";
import { DEFAULT_PROFILE_NAME } from "../config/configSchema";
import type { InstalledGame } from "../api/steamLaunchOptions";
import { showErrorToast } from "../utils/toastUtils";
import {
  addProfileShader,
  captureGameProfile,
  createGameProfile,
  deleteProfile,
  deleteProfileShaders,
  getProfiles,
  reloadProfileShaders,
  type ProfileDetails,
  type RemotePlayResult,
} from "../api/makoApi";

const PROCESS_CAPTURE_RETRY_MS = 5000;

function currentAppId() {
  const app = Router.MainRunningApp;
  return app ? String(app.appid) : null;
}

export function Content() {
  const [profileRevision, setProfileRevision] = useState(0);
  // Decky remounts the panel on every open; start from what it last showed.
  const [restored] = useState(() => restorePanel(currentAppId()));
  const {
    isInstalled,
    installationStatus,
    engineUpdateRequired,
    hostArchitectureSupported,
    installedEngineVersion,
    expectedEngineVersion,
    installationVerified,
    installationGeneration,
    setIsInstalled,
    setInstallationStatus,
    checkInstallation,
  } = useInstallationStatus(restored?.installation);

  const {
    config,
    configProfile,
    vkBasaltConfigPath,
    customShaderEffects,
    powerMode,
    separatePowerModes,
    powerSource,
    getEditingPowerMode,
    isConfigLoading,
    isConfigLoadingShown,
    canEditConfig,
    applyConfigPatch,
    replaceConfig,
    loadMakoConfig,
  } = useMakoConfig(restored?.config);

  // Session selection and the writer depend on each other. Keep only the
  // current queue drain here; useMakoConfig owns load locking and stale replies.
  const flushConfigChangesRef = useRef<(() => Promise<void>) | undefined>();
  // A running game's first change copies the shown settings to its own profile.
  // The editor stays in place meanwhile, with its open menu and highlight.
  const carryingOver = useRef(false);
  const isCarryingOver = useCallback(() => carryingOver.current, []);
  const carriedTo = useRef<string | null>(null);
  const loadEditorConfig = useCallback(
    (profileName?: string, mode?: string) =>
      loadMakoConfig(
        profileName,
        mode,
        () => flushConfigChangesRef.current?.() ?? Promise.resolve(),
        carryingOver.current,
      ),
    [loadMakoConfig],
  );

  const { dllDetected, dllMissing } = useDllDetection(config.dll);

  const { updateProfileConfigFields, syncCurrentProfile, setCurrentProfile } =
    useProfileManagement();

  const {
    isInstalling,
    isUninstalling,
    isInstallCompletionVisible,
    handleInstall,
    handleUninstall,
  } = useInstallationActions();

  const {
    mainRunningApp,
    remotePlayRunning,
    powerSource: currentPowerSource,
    editingProfile,
    profileSynced,
    selectEditingProfile,
    getEditingProfile,
  } = useProfileSession({
    isInstalled,
    loadProfileConfig: loadEditorConfig,
    syncCurrentProfile,
    restored: restored?.session,
    isSelectionHeld: isCarryingOver,
  });
  const scalingRuntimeState = useRuntimeScalingStatus(
    editingProfile,
    Boolean(isInstalled && (mainRunningApp || remotePlayRunning)),
    mainRunningApp ? String(mainRunningApp.appid) : "",
  );
  // Live Status shows the remembered reading until the first poll completes.
  const initialRuntimeState = useRef(scalingRuntimeState);
  const [runtimeLive, setRuntimeLive] = useState(false);
  useEffect(() => {
    if (scalingRuntimeState !== initialRuntimeState.current)
      setRuntimeLive(true);
  }, [scalingRuntimeState]);
  const shownRuntimeState =
    !runtimeLive && restored?.runtime?.profile === editingProfile
      ? restored.runtime.state
      : scalingRuntimeState;
  const [loadedProfiles, setLoadedProfiles] = useState<
    ProfilesSnapshot | null | undefined
  >(restored?.profiles ?? undefined);
  const [remotePlayStatus, setRemotePlayStatus] =
    useState<RemotePlayResult | null>();
  const canCheckModels =
    isInstalled &&
    installationVerified &&
    !isConfigLoading &&
    configProfile === editingProfile;
  const modelStatus = useModelStatus(config, canCheckModels, [
    editingProfile,
    powerMode,
  ]);
  const { saveConfigChanges, saveConfigField, flushConfigChanges } =
    useProfileConfigWriter({
      editingProfile,
      editingPowerMode: powerMode,
      getEditingPowerMode,
      canEditConfig,
      getEditingProfile,
      updateProfileConfigFields,
      loadProfileConfig: loadMakoConfig,
      applyConfigPatch,
      replaceConfig,
    });
  flushConfigChangesRef.current = flushConfigChanges;
  const modelWarnings = useModelWarnings({
    config,
    enabled: canCheckModels,
    dllMissing,
    ...modelStatus,
  });

  const customizeShaders = async () => {
    const profile = await prepareProfile();
    if (!profile || getEditingProfile() !== profile) return;
    Navigation.CloseSideMenus();
    showModal(
      <ShaderParametersModal
        profileName={profile}
        onReturn={() => Navigation.OpenQuickAccessMenu(QuickAccessTab.Decky)}
      />,
      undefined,
      { bNeverPopOut: true },
    );
  };
  const refreshShaders = async () => {
    const profile = editingProfile;
    await flushConfigChanges();
    const result = await reloadProfileShaders(profile);
    if (!result.success)
      throw new Error(result.error || "Unable to reload shaders");
    if (getEditingProfile() === profile) {
      await loadEditorConfig(profile, getEditingPowerMode());
    }
  };

  const addShader = async (path: string) => {
    const profile = await prepareProfile();
    if (!profile) return;
    const result = await addProfileShader(profile, path);
    if (!result.success)
      throw new Error(result.error || "Unable to add shader");
    if (getEditingProfile() === profile) {
      await loadEditorConfig(profile, getEditingPowerMode());
    }
  };

  const deleteShaders = async (shaderIds: string[]) => {
    const profile = await prepareProfile();
    if (!profile) return;
    const result = await deleteProfileShaders(profile, shaderIds);
    if (!result.success)
      throw new Error(result.error || "Unable to delete custom shaders");
    if (getEditingProfile() === profile) {
      await loadEditorConfig(profile, getEditingPowerMode());
    }
  };

  // Installation actions act on the real check, never on a restored snapshot,
  // and the snapshot is dropped before and after every change they make.
  const installationActed = useRef(false);
  const onInstall = async () => {
    if (!installationVerified) return;
    installationActed.current = true;
    forgetPanel();
    await handleInstall(
      setIsInstalled,
      setInstallationStatus,
      loadEditorConfig,
      engineUpdateRequired ? "update" : "install",
      async () => {
        forgetPanel();
        await checkInstallation();
      },
    );
  };

  const onUninstall = async () => {
    if (!installationVerified) return;
    forgetPanel();
    try {
      await handleUninstall(setIsInstalled, setInstallationStatus);
    } finally {
      forgetPanel();
    }
  };

  // A snapshot that outlived the Renderer loaded a profile; show the global
  // settings view instead, as on a panel that never restored one.
  const restoredConfigChecked = useRef(!restored?.config);
  useEffect(() => {
    if (!installationVerified || restoredConfigChecked.current) return;
    restoredConfigChecked.current = true;
    if (!isInstalled) void loadMakoConfig();
  }, [installationVerified, isInstalled, loadMakoConfig]);

  const panelView = useMemo((): PanelView | null => {
    if (!isInstalled || !hostArchitectureSupported) return null;
    const settled = profileSynced && !isConfigLoading;
    return {
      installation: {
        engineUpdateRequired,
        installedEngineVersion: installedEngineVersion ?? null,
        expectedEngineVersion: expectedEngineVersion ?? null,
      },
      profiles: loadedProfiles,
      remotePlay: remotePlayStatus,
      session: profileSynced
        ? {
            profile: editingProfile,
            appId: currentAppId(),
            gameRunning: Boolean(mainRunningApp),
            remotePlayRunning,
          }
        : undefined,
      config: !settled
        ? undefined
        : configProfile === editingProfile
          ? {
              profile: editingProfile,
              powerMode,
              separatePowerModes,
              powerSource,
              config,
              vkBasaltConfigPath,
              customShaderEffects,
            }
          : null,
      runtime:
        !profileSynced || !runtimeLive
          ? undefined
          : mainRunningApp || remotePlayRunning
            ? { profile: editingProfile, state: scalingRuntimeState }
            : null,
    };
  }, [
    isInstalled,
    hostArchitectureSupported,
    profileSynced,
    isConfigLoading,
    engineUpdateRequired,
    installedEngineVersion,
    expectedEngineVersion,
    loadedProfiles,
    remotePlayStatus,
    editingProfile,
    mainRunningApp,
    remotePlayRunning,
    configProfile,
    powerMode,
    separatePowerModes,
    powerSource,
    config,
    vkBasaltConfigPath,
    customShaderEffects,
    runtimeLive,
    scalingRuntimeState,
  ]);
  // Only a successful check, outside an installation change, describes what
  // the next panel should show.
  const canRemember =
    installationGeneration !== null &&
    !isInstalling &&
    !isUninstalling &&
    !isInstallCompletionVisible;
  useEffect(() => {
    if (canRemember && installationGeneration !== null)
      rememberPanel(panelView, installationGeneration);
  }, [canRemember, installationGeneration, panelView]);

  const handleShowAdvancedDetails = () => {
    showModal(<AdvancedDetailsModal />);
  };

  const handleShowFlatpaks = () => {
    showModal(<FlatpaksModal />);
  };

  const runningAppId = mainRunningApp ? String(mainRunningApp.appid) : null;
  const sessionActive = Boolean(mainRunningApp || remotePlayRunning);
  const profileDetails = loadedProfiles?.details;
  const runningProfile = runningAppId
    ? profileDetails?.find((profile) => profile.steam_app_id === runningAppId)
    : undefined;

  const reloadProfiles = useCallback(async () => {
    try {
      const result = await getProfiles();
      if (!result.success || !result.profiles)
        throw new Error(result.error || "Unknown error");
      setLoadedProfiles({
        profiles: result.profiles,
        details: result.profile_details || [],
      });
    } catch (error) {
      console.error("Error loading profiles:", error);
      setLoadedProfiles(null);
    }
  }, []);
  useEffect(() => {
    if (isInstalled) void reloadProfiles();
  }, [isInstalled, editingProfile, profileRevision, reloadProfiles]);

  const selectProfile = async (profileName: string, mode?: string) => {
    await flushConfigChanges();
    const result = await setCurrentProfile(profileName);
    if (!result.success)
      throw new Error(result.error || "Could not select profile");
    selectEditingProfile(profileName);
    await loadEditorConfig(profileName, mode);
  };

  const {
    saveConfigChanges: handleConfigChanges,
    saveConfigField: handleConfigChange,
    prepareProfile,
  } = useGameProfileAutosave({
    needsProfile: () =>
      Boolean(mainRunningApp) &&
      !runningProfile &&
      getEditingProfile() === DEFAULT_PROFILE_NAME &&
      canEditConfig(),
    createProfile: async () => {
      if (!mainRunningApp) throw new Error("The game closed");
      carryingOver.current = true;
      const appId = String(mainRunningApp.appid);
      const name = mainRunningApp.display_name;
      let result = await captureGameProfile(appId, name, DEFAULT_PROFILE_NAME);
      // A game that is still loading has no process to match yet; its profile
      // is created by Steam app ID and completed below.
      if (!result.success)
        result = await createGameProfile(appId, name, DEFAULT_PROFILE_NAME);
      if (!result.success || !result.profile_name)
        throw new Error(result.error || "Unknown error");
      return result.profile_name;
    },
    openProfile: async (profileName, mode) => {
      carriedTo.current = profileName;
      try {
        await selectProfile(profileName, mode);
      } finally {
        carryingOver.current = false;
      }
    },
    reloadProfiles,
    restoreEditor: async (error) => {
      carryingOver.current = false;
      showErrorToast(
        t("PROFILE_GAME_SAVE_FAILED", "Could not save game profile"),
        String(error),
      );
      await loadEditorConfig(getEditingProfile(), getEditingPowerMode());
    },
    editingProfile,
    getEditingPowerMode,
    applyConfigPatch,
    saveConfigChanges,
    saveConfigField,
    flushConfigChanges,
    updateProfileConfigFields,
  });

  // A profile created before the game's process was seen has no process names
  // yet. Add them as soon as it is, so the running game follows its profile and
  // launchers that hide Steam's app ID match it too.
  const missingProcesses =
    runningAppId && runningProfile && runningProfile.processes.length === 0
      ? runningProfile
      : null;
  const missingProfileName = missingProcesses?.profile_name;
  const missingDisplayName = missingProcesses?.display_name;
  useEffect(() => {
    if (!runningAppId || !missingProfileName || !missingDisplayName) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const complete = async () => {
      try {
        const result = await captureGameProfile(
          runningAppId,
          missingDisplayName,
          missingProfileName,
        );
        if (cancelled) return;
        if (result.success) {
          await reloadProfiles();
          return;
        }
        console.log("Game processes not saved yet:", result.error);
      } catch (error) {
        console.error("Error saving game processes:", error);
      }
      if (!cancelled)
        timer = setTimeout(() => void complete(), PROCESS_CAPTURE_RETRY_MS);
    };
    void complete();
    return () => {
      cancelled = true;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [runningAppId, missingProfileName, missingDisplayName, reloadProfiles]);

  const enableGame = async (game: InstalledGame) => {
    await flushConfigChanges();
    const result = await createGameProfile(
      String(game.appId),
      game.name,
      DEFAULT_PROFILE_NAME,
    );
    if (!result.success || !result.profile_name)
      throw new Error(result.error || "Could not create profile");
    await selectProfile(result.profile_name);
    await reloadProfiles();
  };

  const removeProfile = async (profile: ProfileDetails) => {
    await flushConfigChanges();
    const result = await deleteProfile(profile.profile_name);
    if (!result.success) throw new Error(result.error || "Unknown error");
    await selectProfile(result.current_profile || DEFAULT_PROFILE_NAME);
    await reloadProfiles();
  };

  // The running game's page opens by itself; an installation or update that
  // needs attention takes its place until the player picks another tab.
  const needsSetup = !isInstalled || engineUpdateRequired;
  const [selectedTab, setSelectedTab] = useState<PanelTabId>(() =>
    needsSetup ? "settings" : sessionActive ? "now-playing" : "steam",
  );
  // Profiles without a page of their own, such as Default, open from the settings.
  const [profilesOpen, setProfilesOpen] = useState(false);
  const profilesButton = useRef<HTMLDivElement>(null);
  const closeProfiles = () => {
    setProfilesOpen(false);
    requestAnimationFrame(() =>
      profilesButton.current?.querySelector<HTMLElement>("button")?.focus(),
    );
  };
  const session = sessionActive ? (runningAppId ?? "remote-play") : null;
  const previousSession = useRef(session);
  useEffect(() => {
    const previous = previousSession.current;
    previousSession.current = session;
    if (session === previous || needsSetup) return;
    if (session) setSelectedTab("now-playing");
    else setSelectedTab((tab) => (tab === "now-playing" ? "steam" : tab));
  }, [session, needsSetup]);
  const previousNeedsSetup = useRef(needsSetup);
  useEffect(() => {
    if (previousNeedsSetup.current === needsSetup) return;
    previousNeedsSetup.current = needsSetup;
    // An update finished from the settings page stays there with its result.
    if (needsSetup) setSelectedTab("settings");
    else if (!installationActed.current)
      setSelectedTab(session ? "now-playing" : "steam");
  }, [needsSetup, session]);
  const activeTab: PanelTabId = !isInstalled
    ? "settings"
    : selectedTab === "now-playing" && !sessionActive
      ? "steam"
      : selectedTab;

  // Every other profile change starts a new editor.
  const shownEditor = useRef({ profile: editingProfile, key: 0 });
  if (shownEditor.current.profile !== editingProfile) {
    const carried = carriedTo.current === editingProfile;
    carriedTo.current = null;
    shownEditor.current = {
      profile: editingProfile,
      key: shownEditor.current.key + (carried ? 0 : 1),
    };
  }
  // Loading keeps the editor's height, or the page would jump to its top.
  const editorBox = useRef<HTMLDivElement>(null);
  const editorHeight = useRef(0);
  useLayoutEffect(() => {
    if (!isConfigLoadingShown)
      editorHeight.current = editorBox.current?.offsetHeight ?? 0;
  });
  const editor = (
    <>
      <div
        ref={editorBox}
        style={
          isConfigLoadingShown ? { minHeight: editorHeight.current } : undefined
        }
      >
        {isConfigLoadingShown && (
          <PanelSectionRow>
            {t("POWER_LOADING", "Loading profile settings...")}
          </PanelSectionRow>
        )}
        <div hidden={isConfigLoadingShown}>
          <FeatureSettings
            config={config}
            modelWarnings={modelWarnings}
            runtimeState={shownRuntimeState}
            profileName={editingProfile}
            editorKey={shownEditor.current.key}
            vkBasaltConfigPath={vkBasaltConfigPath}
            customShaderEffects={customShaderEffects}
            onAddShader={addShader}
            onRefreshShaders={refreshShaders}
            onCustomizeShaders={customizeShaders}
            onDeleteShaders={deleteShaders}
            onConfigChange={handleConfigChange}
            onConfigUpdate={handleConfigChanges}
          />
        </div>
      </div>
      <PowerProfileControls
        profileName={editingProfile}
        enabled={separatePowerModes}
        powerMode={powerMode}
        powerSource={currentPowerSource ?? powerSource}
        disabled={isConfigLoadingShown}
        prepareProfile={prepareProfile}
        loadProfileConfig={loadEditorConfig}
      />
    </>
  );

  const nowPlaying = () => (
    <NowPlayingTab
      app={mainRunningApp}
      profile={runningProfile}
      // The profile list is not known yet: do not offer to save a duplicate.
      profilesKnown={Boolean(loadedProfiles)}
      editingLabel={
        profileDetails?.find(
          (profile) => profile.profile_name === editingProfile,
        )?.display_name ??
        (editingProfile === DEFAULT_PROFILE_NAME
          ? t("PROFILE_DEFAULT", "Default")
          : editingProfile)
      }
      editor={editor}
      status={
        <RuntimeStatusCard
          runtimeState={shownRuntimeState}
          profileDetails={profileDetails}
          // The editor's settings describe the session only when it
          // runs this profile.
          activeConfig={
            !isConfigLoadingShown &&
            !shownRuntimeState.runningProfileName &&
            (!separatePowerModes ||
              powerMode === (currentPowerSource ?? powerSource))
              ? config
              : undefined
          }
        />
      }
    />
  );

  const games = (shortcuts: boolean) => (
    <GamesTab
      key={shortcuts ? "non-steam" : "steam"}
      shortcuts={shortcuts}
      profiles={loadedProfiles === null ? null : profileDetails}
      runningAppId={runningAppId}
      locked={sessionActive}
      editingProfile={editingProfile}
      editor={editor}
      onSelectProfile={selectProfile}
      onEnable={enableGame}
      onRemove={removeProfile}
      onShowRunningGame={() => setSelectedTab("now-playing")}
    />
  );

  const profiles = () => (
    <MakoFocusable flow-children="column" onCancelButton={closeProfiles}>
      <PanelSection>
        <MakoPageHeader
          title={t("PROFILE_SECTION_TITLE", "Game / Process Profiles")}
          onBack={closeProfiles}
        />
        <ProfileManagement
          editingProfile={editingProfile}
          onBeforeProfileMutation={flushConfigChanges}
          sessionRunning={remotePlayRunning}
          profileRevision={profileRevision}
          mainRunningApp={mainRunningApp}
          restoredProfiles={loadedProfiles ?? restored?.profiles}
          onProfilesLoaded={setLoadedProfiles}
          onProfileChange={selectProfile}
          onProfileReset={async (profileName) => {
            if (getEditingProfile() === profileName)
              await loadEditorConfig(profileName);
          }}
        />
      </PanelSection>
      {editor}
    </MakoFocusable>
  );

  const installationButton = (
    <InstallationButton
      topMargin={isInstalled ? "16px" : "8px"}
      isInstalled={isInstalled}
      isInstalling={isInstalling}
      isInstallCompletionVisible={isInstallCompletionVisible}
      isUninstalling={isUninstalling}
      hostArchitectureSupported={hostArchitectureSupported}
      installationVerified={installationVerified}
      onInstall={onInstall}
      onUninstall={onUninstall}
    />
  );
  const statusDisplay = (
    <StatusDisplay
      dllDetected={dllDetected}
      isInstalled={isInstalled}
      installationStatus={installationStatus}
      engineUpdateRequired={isInstalled && engineUpdateRequired}
      topMargin="16px"
    />
  );
  const settings = () => (
    <PanelSection>
      <MakoReleaseIdentity
        version={currentRelease.version}
        codename={currentRelease.codename}
      />
      <ContentNotices
        developmentBuildInfo={localDevelopmentBuildInfo}
        engineUpdateRequired={isInstalled && engineUpdateRequired}
        installedEngineVersion={installedEngineVersion}
        expectedEngineVersion={expectedEngineVersion}
        isInstalling={isInstalling}
        isInstallCompletionVisible={isInstallCompletionVisible}
        isUninstalling={isUninstalling}
        installationVerified={installationVerified}
        onInstall={onInstall}
      />
      {!isInstalled && (
        <>
          {installationButton}
          {statusDisplay}
        </>
      )}

      {isInstalled && (
        <PanelSectionRow>
          <div ref={profilesButton}>
            <ButtonItem layout="below" onClick={() => setProfilesOpen(true)}>
              {t("PROFILE_SECTION_TITLE", "Game / Process Profiles")}
            </ButtonItem>
          </div>
        </PanelSectionRow>
      )}

      <UsageInstructions rendererInstalled={isInstalled} />

      {isInstalled && <FgmodClipboardButton />}

      {isInstalled && (
        <RemotePlaySection
          onPrepare={async () => {
            await flushConfigChanges();
            const result = await setCurrentProfile(getEditingProfile());
            if (!result.success)
              throw new Error(result.error || "Could not select profile");
          }}
          onChanged={() => setProfileRevision((value) => value + 1)}
          restoredStatus={remotePlayStatus ?? restored?.remotePlay}
          onStatus={setRemotePlayStatus}
        />
      )}

      <PanelSectionRow>
        <ButtonItem layout="below" onClick={handleShowFlatpaks}>
          {t("CONTENT_FLATPAK_SETUP", "Flatpak Setup")}
        </ButtonItem>
      </PanelSectionRow>

      <PanelSectionRow>
        <ButtonItem layout="below" onClick={handleShowAdvancedDetails}>
          {t("CONTENT_ADVANCED_DETAILS", "Advanced Details")}
        </ButtonItem>
      </PanelSectionRow>

      {isInstalled && (
        <>
          {statusDisplay}
          {installationButton}
        </>
      )}
    </PanelSection>
  );

  return (
    <>
      <PanelTabs
        activeTab={activeTab}
        onTabChange={(tab) => {
          setProfilesOpen(false);
          setSelectedTab(tab);
        }}
        contents={
          isInstalled
            ? {
                ...(sessionActive ? { "now-playing": nowPlaying } : {}),
                steam: () => games(false),
                "non-steam": () => games(true),
                settings: profilesOpen ? profiles : settings,
              }
            : { settings }
        }
      />
    </>
  );
}
