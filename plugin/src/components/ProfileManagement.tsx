import { MakoInfo } from "./MakoInfo";
import { useState, type CSSProperties } from "react";
import {
  type AppOverview,
  ButtonItem,
  ConfirmModal,
  DialogButton,
  Field,
  ModalRoot,
  PanelSectionRow,
  TextField,
  showModal,
} from "@decky/ui";
import { MakoDropdown } from "./MakoDropdown";
import {
  RiAddLine,
  RiDeleteBinLine,
  RiEditLine,
  RiRestartLine,
} from "react-icons/ri";
import t from "../i18n/i18n";
import {
  DEFAULT_PROFILE_NAME,
  PROFILE_KIND_DEFAULT,
  PROFILE_KIND_GAME,
} from "../config/configSchema";
import { useProfileEditorModel } from "../hooks/useProfileEditorModel";
import type { ProfilesSnapshot } from "../hooks/panelSnapshot";
import {
  MakoFocusable,
  MakoSectionTail,
  makoNavEntryMaintainY,
} from "./MakoUi";

const profileActionButtonStyle: CSSProperties = {
  width: "100%",
  minWidth: 0,
  // A long translation wraps instead of overflowing its half-width cell.
  minHeight: "30px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "5px",
  padding: "3px 6px",
  fontSize: "12px",
  lineHeight: 1.15,
  whiteSpace: "normal",
};

// Two Steam focus columns, Create and Reset then Rename and Delete, so up and
// down stay in a column and left and right keep the row. The columns share the
// grid's rows so a wrapped translation keeps each row's buttons level.
const profileActionGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gridTemplateRows: "auto auto",
  gap: "6px",
  width: "100%",
  marginTop: "6px",
};

const profileActionColumnStyle: CSSProperties = {
  display: "grid",
  gridRow: "span 2",
  gridTemplateRows: "subgrid",
  rowGap: "6px",
  minWidth: 0,
};

interface TextInputModalProps {
  title: string;
  description: string;
  defaultValue?: string;
  okText: string;
  cancelText: string;
  onOK: (value: string) => void;
  closeModal?: () => void;
}

function TextInputModal({
  title,
  description,
  defaultValue = "",
  okText,
  cancelText,
  onOK,
  closeModal,
}: TextInputModalProps) {
  const [value, setValue] = useState(defaultValue);
  const handleOK = () => {
    if (value.trim()) {
      onOK(value.trim());
      closeModal?.();
    }
  };

  return (
    <ModalRoot>
      <div style={{ padding: "16px", minWidth: "400px" }}>
        <h2 style={{ marginBottom: "16px" }}>{title}</h2>
        <p style={{ marginBottom: "24px" }}>{description}</p>
        <Field
          label={t("PROFILE_NAME_LABEL", "Name")}
          childrenLayout="below"
          childrenContainerWidth="max"
        >
          <TextField
            value={value}
            onChange={(event) => setValue(event?.target?.value || "")}
            style={{ width: "100%" }}
          />
        </Field>
        <MakoFocusable
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "8px",
            marginTop: "24px",
          }}
          flow-children="row"
        >
          <DialogButton onClick={closeModal}>{cancelText}</DialogButton>
          <DialogButton onClick={handleOK} disabled={!value.trim()}>
            {okText}
          </DialogButton>
        </MakoFocusable>
      </div>
    </ModalRoot>
  );
}

interface ProfileManagementProps {
  editingProfile?: string;
  onBeforeProfileMutation?: () => Promise<void>;
  onProfileChange?: (profileName: string) => void | Promise<void>;
  onProfileReset?: (profileName: string) => Promise<void>;
  mainRunningApp?: AppOverview;
  sessionRunning?: boolean;
  profileRevision?: number;
  restoredProfiles?: ProfilesSnapshot | null;
  onProfilesLoaded?: (profiles: ProfilesSnapshot | null) => void;
}

export function ProfileManagement({
  editingProfile,
  onBeforeProfileMutation,
  onProfileChange,
  onProfileReset,
  mainRunningApp,
  sessionRunning = false,
  profileRevision,
  restoredProfiles,
  onProfilesLoaded,
}: ProfileManagementProps) {
  const {
    selectedProfile,
    selectedDetails,
    runningProfile,
    profileOptions,
    isLoading,
    switchProfile,
    saveRunningGame,
    createSelectedProfile,
    renameSelectedProfile,
    resetSelectedProfile,
    deleteSelectedProfile,
  } = useProfileEditorModel({
    editingProfile,
    onBeforeProfileMutation,
    onProfileChange,
    onProfileReset,
    mainRunningApp,
    profileRevision,
    restoredProfiles,
    onProfilesLoaded,
  });

  const showRenameProfile = () => {
    if (selectedProfile === DEFAULT_PROFILE_NAME) return;
    showModal(
      <TextInputModal
        title={t("PROFILE_RENAME_TITLE", "Rename Profile")}
        description={t(
          "PROFILE_RENAME_DESC_PREFIX",
          "Choose a friendly name for this game or process profile.",
        )}
        defaultValue={selectedDetails?.display_name || selectedProfile}
        okText={t("PROFILE_RENAME_BTN", "Rename")}
        cancelText={t("PROFILE_CANCEL_BTN", "Cancel")}
        onOK={(name) => void renameSelectedProfile(name)}
      />,
    );
  };

  const showCreateProfile = () => {
    showModal(
      <TextInputModal
        title={t("PROFILE_CREATE_TITLE", "Create Profile")}
        description={t(
          "PROFILE_CREATE_DESCRIPTION",
          "Create a profile from the selected profile's settings.",
        )}
        okText={t("PROFILE_CREATE_BUTTON", "Create")}
        cancelText={t("PROFILE_CANCEL_BTN", "Cancel")}
        onOK={(name) => void createSelectedProfile(name)}
      />,
    );
  };

  const showResetProfile = () => {
    showModal(
      <ConfirmModal
        strTitle={t("PROFILE_RESET_TITLE", "Reset Profile")}
        strDescription={t(
          "PROFILE_RESET_CONFIRM",
          'Reset "{profile}" to the default settings? Its name, Matched Processes, custom shaders and advanced shader options are kept.',
          { profile: selectedDetails?.display_name || selectedProfile },
        )}
        strOKButtonText={t("PROFILE_RESET_BTN", "Reset")}
        strCancelButtonText={t("PROFILE_CANCEL_BTN", "Cancel")}
        onOK={() => void resetSelectedProfile()}
      />,
    );
  };

  const showDeleteProfile = () => {
    if (selectedProfile === DEFAULT_PROFILE_NAME) return;
    showModal(
      <ConfirmModal
        strTitle={t("PROFILE_DELETE_TITLE", "Delete Game / Process Profile")}
        strDescription={t(
          "PROFILE_DELETE_CONFIRM",
          'Delete "{profile}" and all of its saved settings?',
          { profile: selectedDetails?.display_name || selectedProfile },
        )}
        strOKButtonText={t("PROFILE_DELETE_BTN", "Delete")}
        strCancelButtonText={t("PROFILE_CANCEL_BTN", "Cancel")}
        onOK={() => void deleteSelectedProfile()}
      />,
    );
  };

  return (
    <>
      <MakoInfo as={PanelSectionRow}>
        <div
          data-mako-info="true"
          style={{
            fontSize: "11px",
            lineHeight: "1.35",
            color: "#8b929a",
            marginBottom: "4px",
          }}
        >
          {t(
            "PROFILE_HELP",
            "Save a game's process once for automatic profile selection. Outside a game, the dropdown selects the profile to edit.",
          )}
        </div>
      </MakoInfo>

      {mainRunningApp && !runningProfile && (
        <PanelSectionRow>
          <div>
            <ButtonItem
              layout="below"
              onClick={() => void saveRunningGame()}
              disabled={isLoading}
            >
              {t("PROFILE_SAVE_RUNNING", "Save profile for {game}", {
                game: mainRunningApp.display_name,
              })}
            </ButtonItem>
          </div>
        </PanelSectionRow>
      )}

      <PanelSectionRow>
        <Field
          label={t("PROFILE_SAVED_LABEL", "Saved profile")}
          childrenLayout="below"
          childrenContainerWidth="max"
          bottomSeparator="none"
        >
          <MakoDropdown
            rgOptions={profileOptions}
            selectedOption={selectedProfile}
            onChange={(option) => void switchProfile(String(option.data))}
            disabled={isLoading || !!mainRunningApp || sessionRunning}
          />
        </Field>
      </PanelSectionRow>

      {selectedDetails && (
        <MakoInfo as={PanelSectionRow}>
          <div
            data-mako-info="true"
            style={{
              width: "100%",
              padding: "6px 8px",
              boxSizing: "border-box",
              borderRadius: "4px",
              background: "rgba(255,255,255,0.06)",
              color: "#8b929a",
              fontSize: "10px",
              lineHeight: "1.35",
              overflowWrap: "anywhere",
            }}
          >
            <div>
              {selectedDetails.kind === PROFILE_KIND_DEFAULT
                ? t("PROFILE_DETAIL_DEFAULT", "Open a game to save its profile")
                : selectedDetails.kind === PROFILE_KIND_GAME
                  ? t("PROFILE_DETAIL_GAME", "Saved game")
                  : t("PROFILE_DETAIL_PROCESS", "Saved process")}
            </div>
            {selectedDetails.steam_app_id && (
              <div>
                {t("PROFILE_STEAM_APP_ID", "Steam app ID: {app_id}", {
                  app_id: selectedDetails.steam_app_id,
                })}
              </div>
            )}
            {selectedDetails.kind !== PROFILE_KIND_DEFAULT && (
              <div>
                {selectedDetails.processes.length
                  ? t("PROFILE_PROCESSES", "Processes: {processes}", {
                      processes: selectedDetails.processes.join(", "),
                    })
                  : t(
                      "PROFILE_PROCESSES_EMPTY",
                      "Processes: enter one in Matched Processes below",
                    )}
              </div>
            )}
            {mainRunningApp && (
              <div style={{ marginTop: "4px", color: "#d9b98c" }}>
                {t(
                  "PROFILE_MANAGE_WHEN_IDLE",
                  "Close the running game to rename or delete profiles.",
                )}
              </div>
            )}
          </div>
        </MakoInfo>
      )}

      <PanelSectionRow>
        <MakoSectionTail>
          <MakoFocusable
            style={profileActionGridStyle}
            flow-children="row"
            resetNavOnEntry
            noFocusRing
          >
            <MakoFocusable
              style={profileActionColumnStyle}
              flow-children="column"
              navEntryPreferPosition={makoNavEntryMaintainY}
              noFocusRing
            >
              <DialogButton
                style={{
                  ...profileActionButtonStyle,
                }}
                onClick={showCreateProfile}
                disabled={isLoading || !!mainRunningApp}
              >
                <RiAddLine size={14} />
                <span>{t("PROFILE_CREATE_BUTTON", "Create")}</span>
              </DialogButton>
              <DialogButton
                style={{
                  ...profileActionButtonStyle,
                }}
                onClick={showResetProfile}
                disabled={isLoading}
              >
                <RiRestartLine size={14} />
                <span>{t("PROFILE_RESET_BTN", "Reset")}</span>
              </DialogButton>
            </MakoFocusable>
            <MakoFocusable
              style={profileActionColumnStyle}
              flow-children="column"
              navEntryPreferPosition={makoNavEntryMaintainY}
              noFocusRing
            >
              <DialogButton
                style={{
                  ...profileActionButtonStyle,
                }}
                onClick={showRenameProfile}
                disabled={
                  isLoading ||
                  selectedProfile === DEFAULT_PROFILE_NAME ||
                  !!mainRunningApp ||
                  sessionRunning
                }
              >
                <RiEditLine size={14} />
                <span>{t("PROFILE_RENAME_BTN", "Rename")}</span>
              </DialogButton>
              <DialogButton
                style={{
                  ...profileActionButtonStyle,
                }}
                onClick={showDeleteProfile}
                disabled={
                  isLoading ||
                  selectedProfile === DEFAULT_PROFILE_NAME ||
                  !!mainRunningApp ||
                  sessionRunning
                }
              >
                <RiDeleteBinLine size={14} />
                <span>{t("PROFILE_DELETE_BTN", "Delete")}</span>
              </DialogButton>
            </MakoFocusable>
          </MakoFocusable>
        </MakoSectionTail>
      </PanelSectionRow>
    </>
  );
}
