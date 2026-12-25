import type { ConfigurationEditorProps } from "./settings/types";
import type { ModelFamilyWarning } from "../hooks/useModelWarnings";
import { ModelWarning } from "./ModelWarning";
import {
  Field,
  PanelSectionRow,
  SliderField,
  ToggleField,
} from "@decky/ui";
import { MakoDropdown } from "./MakoDropdown";
import { useContext, type ComponentProps } from "react";
import {
  ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_AUTO,
  ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_HIGH,
  ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_LOW,
  ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_MEDIUM,
  ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_VERY_HIGH,
  ADAPTIVE_MAX_MULTIPLIER_MAX,
  ADAPTIVE_MINIMUM_BASE_FPS,
  ADAPTIVE_STABLE_CADENCE,
  ADAPTIVE_TARGET_REFRESH_RATE,
  type AdaptiveFractionalRealFramePriority,
  FLOW_SCALE,
  FLOW_SCALE_MAX,
  FLOW_SCALE_MIN,
  FRAME_GENERATION_ENABLED,
  MAKO_FG_MODE,
  PERFORMANCE_MODE,
  FG_CAMERA_INPUT,
  FG_MOVEMENT_INPUT,
  FG_MOTION_BOOST,
  FRAME_GENERATION_PROVISIONED,
  GAMESCOPE_VRR_MODE,
  getDefaults,
  TARGET_FPS,
  TARGET_FPS_UI_MAX,
  TARGET_FPS_MIN,
} from "../config/configSchema";
import {
  fractionalAdaptivePresetChanges,
  fractionalRealFramePriorityCap,
  fractionalRealFramePriorityChanges,
  isFractionalAdaptivePresetEnabled,
  steadyBaseCapChanges,
} from "../config/fractionalAdaptivePreset";
import { ultraPerformanceFlowScale } from "../config/ultraPerformancePreset";
import {
  FRAME_GENERATION_TYPES,
  frameGenerationType,
  frameGenerationTypeChanges,
  partitionedEffectiveRealFps,
  partitionedOutputFps,
  partitionedRatio,
  partitionedRefreshHz,
  partitionedSlider,
  partitionedSliderChanges,
  partitionedSplit,
  type FrameGenerationType,
} from "../config/frameGenerationType";
import {
  frameGenerationModelChoice,
  frameGenerationModelChoiceChanges,
  effectivePerformanceMode,
  FRAME_GENERATION_MODEL_CHOICES,
  frameGenerationModelLabel,
  type FrameGenerationModelChoice,
} from "../config/frameGenerationModelChoice";
import {
  effectiveMakoFgMode,
  makoFgModeChoices,
  makoFgModeLabel,
  type MakoFgMode,
} from "../config/makoFgMode";
import {
  FG_CAMERA_INPUT_CHOICES,
  FG_MOVEMENT_INPUT_CHOICES,
  FG_MOTION_BOOST_CHOICES,
  effectiveFgMotionBoost,
  fgMotionBoostLabel,
  effectiveFgCameraInput,
  effectiveFgMovementInput,
  fgInputLabel,
} from "../config/fgInput";
import t from "../i18n/i18n";
import {
  MakoRestartLabel,
  MakoRevealed,
  MakoSettingRelationship,
} from "./MakoUi";
import { InfoHiddenContext, MakoInfo } from "./MakoInfo";
import { PartitionedSplitBar } from "./PartitionedSplitBar";

const DEFAULT_CONFIGURATION = getDefaults();
const GENERATION_MULTIPLIER_MAX = ADAPTIVE_MAX_MULTIPLIER_MAX;

/**
 * The slider of decky-lsfg-vk: Steam's own control with a labelled notch per
 * choice. It counts from 1, because Steam's D-pad can get stuck at zero.
 */
function NotchedSlider({
  label,
  description,
  notches,
  value,
  onChange,
}: Pick<ComponentProps<typeof SliderField>, "description" | "value"> & {
  label: string;
  notches: readonly string[];
  onChange: (value: number) => void;
}) {
  return (
    <PanelSectionRow>
      <SliderField
        label={label}
        description={description}
        value={value}
        min={1}
        max={notches.length}
        step={1}
        notchCount={notches.length}
        notchLabels={notches.map((notch, index) => ({
          notchIndex: index,
          label: notch,
          value: index + 1,
        }))}
        notchTicksVisible
        showValue={false}
        onChange={(next) => {
          if (Number.isInteger(next) && next >= 1 && next <= notches.length)
            onChange(next);
        }}
      />
    </PanelSectionRow>
  );
}

/** 1 pauses generation live; every other stop is the multiplier itself. */
function MultiplierSlider({
  label,
  description,
  multiplier,
  enabled,
  onChange,
}: Pick<ComponentProps<typeof SliderField>, "description"> & {
  label: string;
  multiplier: number;
  enabled: boolean;
  onChange: (multiplier: number | null) => void;
}) {
  const off = t("MULTIPLIER_OFF", "OFF");
  const value = enabled
    ? Math.min(GENERATION_MULTIPLIER_MAX, Math.max(2, multiplier))
    : 1;
  return (
    <NotchedSlider
      label={`${label} · ${enabled ? `${value}x` : off}`}
      description={description}
      notches={Array.from({ length: GENERATION_MULTIPLIER_MAX }, (_, index) =>
        index === 0 ? off : `${index + 1}X`,
      )}
      value={value}
      onChange={(next) => onChange(next === 1 ? null : next)}
    />
  );
}

function frameGenerationTypeLabel(type: FrameGenerationType): string {
  switch (type) {
    case "fixed":
      return t("FRAME_GENERATION_TYPE_FIXED", "Fixed");
    case "partitioned":
      return t("FRAME_GENERATION_TYPE_PARTITIONED", "Partitioned");
    case "adaptive":
      return t("FRAME_GENERATION_TYPE_ADAPTIVE", "Adaptive");
  }
}

export function FpsMultiplierControl({
  modelWarning = null,
  displayRefreshHz = null,
  partitionedOutputLimitFps = null,
  config,
  onConfigChange,
  onConfigUpdate,
}: ConfigurationEditorProps & {
  modelWarning?: ModelFamilyWarning | null;
  /** The game's refresh, or Steam's active display mode before the Renderer reports one. */
  displayRefreshHz?: number | null;
  partitionedOutputLimitFps?: number | null;
}) {
  const motionBoost = effectiveFgMotionBoost(config.fg_motion_boost);
  const targetFps = config.target_fps;
  const adaptiveMaxMultiplier =
    config.adaptive_max_multiplier ??
    DEFAULT_CONFIGURATION.adaptive_max_multiplier;
  const frameGenerationEnabled =
    config.frame_generation_enabled ??
    DEFAULT_CONFIGURATION.frame_generation_enabled;
  const frameGenerationProvisioned =
    config.frame_generation_provisioned ??
    DEFAULT_CONFIGURATION.frame_generation_provisioned;
  const fixedMultiplier = config.multiplier ?? DEFAULT_CONFIGURATION.multiplier;
  const automaticBaseFpsCap = Math.max(
    ADAPTIVE_MINIMUM_BASE_FPS,
    targetFps / 2,
  );
  const automaticBaseFpsCapLabel = Number.isInteger(automaticBaseFpsCap)
    ? automaticBaseFpsCap.toFixed(0)
    : automaticBaseFpsCap.toFixed(1);
  const fractionalAdaptive = isFractionalAdaptivePresetEnabled(config);
  const generationType = frameGenerationType(config);
  // Hide info removes descriptions, but Partitioned's split bar is live state and stays.
  const infoHidden = useContext(InfoHiddenContext);
  const partitionedRefresh = partitionedRefreshHz(displayRefreshHz);
  const outputFps = partitionedOutputFps(
    partitionedRefresh,
    partitionedOutputLimitFps,
  );
  const partitionedLimit = config.base_fps_cap ?? 0;
  const realFps = partitionedEffectiveRealFps(config);
  const partitionedLimitLower =
    realFps < (config.partitioned_real_fps ?? 0) && realFps < outputFps;
  // A temporary output cap can leave zero generated frames without the
  // user having paused generation. Show the resulting real-only split.
  const partitionedPaused =
    !frameGenerationEnabled || realFps >= partitionedRefresh;
  const partitionedActiveSplit = partitionedSplit(
    realFps,
    fixedMultiplier,
    outputFps,
  );
  const realFpsSlider = partitionedSlider(outputFps, partitionedLimit);
  const fractionalPriority = (config.adaptive_fractional_real_frame_priority ??
    ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_AUTO) as AdaptiveFractionalRealFramePriority;
  const fractionalPriorityCap = fractionalRealFramePriorityCap(
    targetFps,
    fractionalPriority,
  );
  const fractionalPriorityCapLabel =
    fractionalPriorityCap === undefined
      ? undefined
      : Number.isInteger(fractionalPriorityCap)
        ? fractionalPriorityCap.toFixed(0)
        : fractionalPriorityCap.toFixed(1);
  const fractionalGeneratedFps =
    fractionalPriorityCap === undefined
      ? undefined
      : targetFps - fractionalPriorityCap;
  const fractionalGeneratedFpsLabel =
    fractionalGeneratedFps === undefined
      ? undefined
      : Number.isInteger(fractionalGeneratedFps)
        ? fractionalGeneratedFps.toFixed(0)
        : fractionalGeneratedFps.toFixed(1);
  const fractionalPriorityOptions = [
    {
      data: ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_AUTO,
      label: t("ADAPTIVE_REAL_FRAME_PRIORITY_AUTO", "Automatic"),
    },
    ...(
      [
        [
          ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_LOW,
          t("ADAPTIVE_REAL_FRAME_PRIORITY_LOW", "Low"),
        ],
        [
          ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_MEDIUM,
          t("ADAPTIVE_REAL_FRAME_PRIORITY_MEDIUM", "Medium"),
        ],
        [
          ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_HIGH,
          t("ADAPTIVE_REAL_FRAME_PRIORITY_HIGH", "High"),
        ],
        [
          ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_VERY_HIGH,
          t("ADAPTIVE_REAL_FRAME_PRIORITY_VERY_HIGH", "Very High"),
        ],
      ] as const
    ).map(([data, priority]) => {
      const cap = fractionalRealFramePriorityCap(targetFps, data)!;
      return {
        data,
        label: t(
          "ADAPTIVE_REAL_FRAME_PRIORITY_OPTION",
          "{priority} — up to {cap} real FPS ({percent}% of target)",
          {
            priority,
            cap: Number(cap.toFixed(1)),
            percent: Math.round((cap / targetFps) * 100),
          },
        ),
      };
    }),
  ];
  const fractionalPriorityRatio =
    fractionalPriority === ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_LOW
      ? { real: 3, generated: 2 }
      : fractionalPriority === ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_MEDIUM
        ? { real: 2, generated: 1 }
        : fractionalPriority === ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_HIGH
          ? { real: 3, generated: 1 }
          : fractionalPriority ===
              ADAPTIVE_FRACTIONAL_REAL_FRAME_PRIORITY_VERY_HIGH
            ? { real: 4, generated: 1 }
            : undefined;

  return (
    <>
      <PanelSectionRow>
        <ToggleField
          label={t("FRAME_GENERATION_PROVISIONED", "Enable Frame-gen")}
          description={t(
            "FRAME_GENERATION_PROVISIONED_DESC",
            "Turns Frame Generation on or off, also while the game runs. Turning it on can pause the game briefly; if nothing changes, switch the game's resolution or restart it.",
          )}
          checked={frameGenerationProvisioned}
          bottomSeparator={frameGenerationProvisioned ? undefined : "none"}
          onChange={(value) =>
            onConfigChange(FRAME_GENERATION_PROVISIONED, value)
          }
        />
      </PanelSectionRow>

      {frameGenerationProvisioned && (
        <>
          {generationType === "fixed" && (
            <MultiplierSlider
              label={t("FIXED_MULTIPLIER", "FPS Multiplier")}
              description={t(
                "FIXED_MULTIPLIER_DESC",
                "2x–6x sets a constant output ratio; 6x costs more and suits high-refresh displays. OFF pauses generation live without unloading resources.",
              )}
              multiplier={fixedMultiplier}
              enabled={frameGenerationEnabled}
              onChange={(multiplier) =>
                void (multiplier === null
                  ? onConfigChange(FRAME_GENERATION_ENABLED, false)
                  : onConfigUpdate({
                      frame_generation_enabled: true,
                      multiplier,
                    }))
              }
            />
          )}
          {config.adaptive && (
            <MultiplierSlider
              label={t(
                "ADAPTIVE_MAX_MULTIPLIER",
                "Maximum Adaptive Multiplier",
              )}
              description={t(
                "ADAPTIVE_MAX_MULTIPLIER_DESC",
                "Use OFF to pause or resume Frame Generation live without unloading its resources. Otherwise this is the interpolation ceiling, not a fixed ratio; Adaptive may use lower or fractional multipliers. Set it only as high as needed to reach Target FPS. Test 2x–6x per game.",
              )}
              multiplier={adaptiveMaxMultiplier}
              enabled={frameGenerationEnabled}
              onChange={(multiplier) =>
                void (multiplier === null
                  ? onConfigChange(FRAME_GENERATION_ENABLED, false)
                  : onConfigUpdate({
                      frame_generation_enabled: true,
                      adaptive_max_multiplier: multiplier,
                    }))
              }
            />
          )}
          {generationType === "partitioned" && (
            <MakoRevealed>
              <PanelSectionRow>
                <SliderField
                  label={`${t("PARTITIONED_REAL_FPS", "Real FPS")} (${
                    !partitionedPaused
                      ? `${partitionedActiveSplit.real} · ${partitionedRatio(partitionedActiveSplit)}x`
                      : t("PARTITIONED_PAUSED", "Paused")
                  })`}
                  description={
                    <>
                      {!infoHidden && (
                        <div>
                          {t(
                            "PARTITIONED_REAL_FPS_DESC",
                            "Slide left for more generated frames or right for more real frames. The right end pauses generation. Real FPS Limit excludes generated frames. Steam’s limit counts both.",
                          )}
                        </div>
                      )}
                      {!infoHidden &&
                        partitionedLimitLower &&
                        !partitionedPaused && (
                          <MakoSettingRelationship>
                            {t(
                              "PARTITIONED_LIMIT_RELATION",
                              "Real FPS Limit ({fps} FPS) is lower and applies instead.",
                              { fps: realFps },
                            )}
                          </MakoSettingRelationship>
                        )}
                      <PartitionedSplitBar
                        real={partitionedActiveSplit.real}
                        generated={partitionedActiveSplit.generated}
                        multiplier={partitionedActiveSplit.multiplier}
                        outputFps={outputFps}
                        steamLimited={outputFps < partitionedRefresh}
                        assumedRefresh={displayRefreshHz === null}
                        paused={partitionedPaused}
                        belowText={!infoHidden}
                      />
                    </>
                  }
                  value={realFpsSlider.positionForFps(
                    partitionedPaused ? outputFps : partitionedActiveSplit.real,
                  )}
                  min={1}
                  max={realFpsSlider.pausePosition}
                  step={1}
                  onChange={(position) =>
                    onConfigUpdate(
                      partitionedSliderChanges(
                        realFpsSlider.fpsForPosition(position),
                        partitionedRefresh,
                        partitionedLimit,
                        outputFps,
                      ),
                    )
                  }
                />
              </PanelSectionRow>
            </MakoRevealed>
          )}

          <PanelSectionRow>
            <Field
              label={t("FRAME_GENERATION_TYPE", "Frame Generation Type")}
              description={t(
                "FRAME_GENERATION_TYPE_DESC",
                "Fixed multiplies every real frame. Partitioned keeps the real FPS you choose and generates the rest up to the display refresh rate. Adaptive targets an output FPS; Fractional Adaptive keeps more real frames. Test per game.",
              )}
              childrenLayout="below"
              childrenContainerWidth="max"
            >
              <MakoDropdown
                menuLabel={t("FRAME_GENERATION_TYPE", "Frame Generation Type")}
                rgOptions={FRAME_GENERATION_TYPES.map((type) => ({
                  data: type,
                  label: frameGenerationTypeLabel(type),
                }))}
                selectedOption={generationType}
                onChange={(option) =>
                  void onConfigUpdate(
                    frameGenerationTypeChanges(
                      option.data as FrameGenerationType,
                      config,
                      partitionedRefresh,
                      outputFps,
                    ),
                  )
                }
              />
            </Field>
          </PanelSectionRow>

          {config.adaptive && (
            <MakoRevealed>
              <PanelSectionRow>
                <ToggleField
                  label={t("FRACTIONAL_ADAPTIVE_PRESET", "Fractional Adaptive")}
                  description={
                    <>
                      <div>
                        {t(
                          "FRACTIONAL_ADAPTIVE_PRESET_DESC",
                          "Mixes generation ratios to reach targets such as 60 real FPS → 90 displayed FPS. It keeps more real frames and may reduce input lag and ghosting, but can feel less smooth in some games.",
                        )}
                      </div>
                      <MakoSettingRelationship>
                        {t(
                          "FRACTIONAL_ADAPTIVE_PRESET_RELATION",
                          "Cannot be combined with Steady Base Cap. Changing it also turns Dynamic Cadence Recovery off.",
                        )}
                      </MakoSettingRelationship>
                    </>
                  }
                  checked={fractionalAdaptive}
                  onChange={(value) =>
                    onConfigUpdate(fractionalAdaptivePresetChanges(value))
                  }
                />
              </PanelSectionRow>
              {fractionalAdaptive && (
                <MakoRevealed>
                  <PanelSectionRow>
                    <Field
                      label={t(
                        "ADAPTIVE_REAL_FRAME_PRIORITY",
                        "Real Frame Priority",
                      )}
                      description={
                        <>
                          <div>
                            {t(
                              "ADAPTIVE_REAL_FRAME_PRIORITY_DESC",
                              "The shown FPS values estimate real-frame caps from Target FPS, not rates a game is guaranteed to deliver. Higher priority allows more real frames and may reduce latency and ghosting, but can feel less even.",
                            )}
                          </div>
                          <MakoSettingRelationship>
                            {fractionalPriorityRatio &&
                            fractionalPriorityCapLabel !== undefined &&
                            fractionalGeneratedFpsLabel !== undefined
                              ? t(
                                  "ADAPTIVE_REAL_FRAME_PRIORITY_ACTIVE_RELATION",
                                  "At {target} FPS, expect about {cap} real and {generated_fps} generated FPS ({real}:{generated}). Actual rates vary. This overrides Real FPS Limit.",
                                  {
                                    real: fractionalPriorityRatio.real,
                                    generated:
                                      fractionalPriorityRatio.generated,
                                    target: targetFps,
                                    cap: fractionalPriorityCapLabel,
                                    generated_fps: fractionalGeneratedFpsLabel,
                                  },
                                )
                              : t(
                                  "ADAPTIVE_REAL_FRAME_PRIORITY_AUTO_RELATION",
                                  "Automatic keeps Fractional Adaptive's current behavior. Real FPS Limit remains available.",
                                )}
                          </MakoSettingRelationship>
                        </>
                      }
                      childrenLayout="below"
                      childrenContainerWidth="max"
                    >
                      <MakoDropdown
                        rgOptions={fractionalPriorityOptions}
                        selectedOption={fractionalPriority}
                        onChange={(option) =>
                          onConfigUpdate(
                            fractionalRealFramePriorityChanges(
                              option.data as AdaptiveFractionalRealFramePriority,
                            ),
                          )
                        }
                      />
                    </Field>
                  </PanelSectionRow>
                </MakoRevealed>
              )}
              <PanelSectionRow>
                <SliderField
                  label={`${
                    config.adaptive_target_refresh_rate
                      ? t("ADAPTIVE_FALLBACK_TARGET_FPS", "Fallback Target FPS")
                      : t("ADAPTIVE_TARGET_FPS", "Target FPS")
                  } (${targetFps})`}
                  description={
                    config.adaptive_target_refresh_rate
                      ? t(
                          "ADAPTIVE_FALLBACK_TARGET_FPS_DESC",
                          "Used if refresh detection fails. Turn matching off to edit.",
                        )
                      : t(
                          "ADAPTIVE_TARGET_FPS_DESC",
                          "Desired output FPS. Fractional may mix ratios; Steady Base Cap starts at half the target and can align a validated lower integer ratio.",
                        )
                  }
                  value={targetFps}
                  disabled={config.adaptive_target_refresh_rate ?? false}
                  min={TARGET_FPS_MIN}
                  max={TARGET_FPS_UI_MAX}
                  step={1}
                  onChange={(value) => onConfigChange(TARGET_FPS, value)}
                />
              </PanelSectionRow>
              <PanelSectionRow>
                <ToggleField
                  label={t(
                    "ADAPTIVE_TARGET_REFRESH_RATE",
                    "Match Display Refresh Rate",
                  )}
                  description={t(
                    "ADAPTIVE_TARGET_REFRESH_RATE_DESC",
                    "Matches Target FPS to the current display refresh rate. Updates automatically during play when you switch displays or change refresh rate.",
                  )}
                  checked={config.adaptive_target_refresh_rate ?? false}
                  onChange={(value) =>
                    onConfigChange(ADAPTIVE_TARGET_REFRESH_RATE, value)
                  }
                />
              </PanelSectionRow>
              <PanelSectionRow>
                <ToggleField
                  label={`${t("ADAPTIVE_AUTO_BASE_FPS_CAP", "Steady Base Cap")} (${automaticBaseFpsCapLabel} FPS)`}
                  description={
                    <>
                      <div>
                        {t(
                          "ADAPTIVE_AUTO_BASE_FPS_CAP_DESC",
                          "Default Adaptive mode: starts at half the target; Smooth Cadence can align validated 3x–5x ratios. Usually smoother, with fewer real frames and possible extra lag or ghosting.",
                        )}
                      </div>
                      <MakoSettingRelationship>
                        {t(
                          "ADAPTIVE_AUTO_BASE_FPS_CAP_RELATION",
                          "Overrides Real FPS Limit. Cannot be combined with Fractional Adaptive or Dynamic Cadence Recovery.",
                        )}
                      </MakoSettingRelationship>
                    </>
                  }
                  checked={
                    config.adaptive_auto_base_fps_cap ??
                    DEFAULT_CONFIGURATION.adaptive_auto_base_fps_cap
                  }
                  onChange={(value) =>
                    onConfigUpdate(steadyBaseCapChanges(value))
                  }
                />
              </PanelSectionRow>
            </MakoRevealed>
          )}

          <PanelSectionRow>
            <Field
              label={t("CONFIG_FG_MODEL", "Frame Generation Model")}
              description={
                <>
                  <MakoInfo>
                    {t(
                      "CONFIG_FG_MODEL_DESC",
                      "MAKO FG installs alongside MAKO Renderer and needs no Lossless Scaling. LSFG 3.1 needs Lossless Scaling. LSFG 4.0 needs a Lossless Scaling version that includes it. Changing the model applies in the running game; the first switch can pause it briefly.",
                    )}
                  </MakoInfo>
                  <ModelWarning
                    family="frame-generation"
                    warning={modelWarning}
                  />
                </>
              }
              childrenLayout="below"
              childrenContainerWidth="max"
            >
              <MakoDropdown
                menuLabel={t("CONFIG_FG_MODEL", "Frame Generation Model")}
                rgOptions={FRAME_GENERATION_MODEL_CHOICES.map((choice) => ({
                  data: choice,
                  label: frameGenerationModelLabel(choice),
                }))}
                selectedOption={frameGenerationModelChoice(config)}
                onChange={(option) =>
                  void onConfigUpdate(
                    frameGenerationModelChoiceChanges(
                      option.data as FrameGenerationModelChoice,
                    ),
                  )
                }
              />
            </Field>
          </PanelSectionRow>
          <PanelSectionRow>
            <SliderField
              label={`${t("CONFIG_FLOW_SCALE", "Flow Scale")} (${Math.round((config.ultra_performance ? ultraPerformanceFlowScale(config) : config.flow_scale) * 100)}%)`}
              description={t(
                "CONFIG_FLOW_SCALE_DESC",
                "Frame Generation motion-estimation resolution. Lower saves GPU work; higher improves quality and reduces ghosting.",
              )}
              value={
                config.ultra_performance
                  ? ultraPerformanceFlowScale(config)
                  : config.flow_scale
              }
              min={FLOW_SCALE_MIN}
              max={FLOW_SCALE_MAX}
              step={0.01}
              disabled={config.ultra_performance}
              onChange={(value) => onConfigChange(FLOW_SCALE, value)}
            />
          </PanelSectionRow>
          {frameGenerationModelChoice(config) === "lsfg-3.1" && (
            <MakoRevealed>
              <PanelSectionRow>
                <ToggleField
                  label={t("CONFIG_PERFORMANCE_MODE", "Performance Mode")}
                  description={t(
                    "CONFIG_PERFORMANCE_MODE_DESC",
                    "Uses the lighter LSFG 3.1 model, which ghosts more. Changes while you play. Ultra Performance keeps it on.",
                  )}
                  checked={effectivePerformanceMode(config)}
                  disabled={config.ultra_performance ?? false}
                  onChange={(value) => onConfigChange(PERFORMANCE_MODE, value)}
                />
              </PanelSectionRow>
            </MakoRevealed>
          )}
          {config.frame_generation_model === "mako-fg" && (
            <MakoRevealed>
              <PanelSectionRow>
                <Field
                  label={t("CONFIG_MAKO_FG_MODE", "MAKO FG Mode")}
                  description={t(
                    "CONFIG_MAKO_FG_MODE_DESC",
                    "How often MAKO FG works out motion. Balanced suits most games. Performance and Extra Performance free more GPU time but can add artifacts. Quality works it out for every frame. Ultra Performance uses at least Performance.",
                  )}
                  childrenLayout="below"
                  childrenContainerWidth="max"
                >
                  <MakoDropdown
                    rgOptions={makoFgModeChoices(config).map((mode) => ({
                      data: mode,
                      label: makoFgModeLabel(mode),
                    }))}
                    selectedOption={effectiveMakoFgMode(config)}
                    onChange={(option) =>
                      onConfigChange(MAKO_FG_MODE, option.data as MakoFgMode)
                    }
                  />
                </Field>
              </PanelSectionRow>

              <PanelSectionRow>
                <Field
                  label={
                    <MakoRestartLabel
                      label={t(
                        "CONFIG_FG_MOVEMENT_INPUT",
                        "Movement Control (Optional)",
                      )}
                    />
                  }
                  description={t(
                    "CONFIG_FG_MOVEMENT_INPUT_DESC",
                    "Can smooth out character movement and reduce ghosting and smearing when you start, stop or suddenly change direction. Pick the stick or keys that move your character.",
                  )}
                  childrenLayout="below"
                  childrenContainerWidth="max"
                >
                  <MakoDropdown
                    rgOptions={FG_MOVEMENT_INPUT_CHOICES.map((value) => ({
                      data: value,
                      label: fgInputLabel(value),
                    }))}
                    selectedOption={effectiveFgMovementInput(
                      config.fg_movement_input,
                    )}
                    onChange={(option) =>
                      onConfigChange(FG_MOVEMENT_INPUT, option.data as string)
                    }
                  />
                </Field>
              </PanelSectionRow>

              <PanelSectionRow>
                <Field
                  label={
                    <MakoRestartLabel
                      label={t(
                        "CONFIG_FG_CAMERA_INPUT",
                        "Camera Control (Optional)",
                      )}
                    />
                  }
                  description={t(
                    "CONFIG_FG_CAMERA_INPUT_DESC",
                    "Can smooth out camera movement, reduce ghosting on characters when you reverse direction, and keep screen edges cleaner. Pick the stick or mouse that turns the camera.",
                  )}
                  childrenLayout="below"
                  childrenContainerWidth="max"
                >
                  <MakoDropdown
                    rgOptions={FG_CAMERA_INPUT_CHOICES.map((value) => ({
                      data: value,
                      label: fgInputLabel(value),
                    }))}
                    selectedOption={effectiveFgCameraInput(
                      config.fg_camera_input,
                    )}
                    onChange={(option) =>
                      onConfigChange(FG_CAMERA_INPUT, option.data as string)
                    }
                  />
                </Field>
              </PanelSectionRow>

              <NotchedSlider
                label={`${t("CONFIG_FG_MOTION_BOOST", "Motion Boost")} · ${fgMotionBoostLabel(motionBoost)}`}
                description={t(
                  "CONFIG_FG_MOTION_BOOST_DESC",
                  "Helps motion look smoother, especially when the game runs below 45 real FPS. Higher levels can soften moving details.",
                )}
                notches={FG_MOTION_BOOST_CHOICES.map(fgMotionBoostLabel)}
                value={FG_MOTION_BOOST_CHOICES.indexOf(motionBoost) + 1}
                onChange={(position) => {
                  const level = FG_MOTION_BOOST_CHOICES[position - 1];
                  if (level !== motionBoost)
                    void onConfigChange(FG_MOTION_BOOST, level);
                }}
              />
            </MakoRevealed>
          )}
          <PanelSectionRow>
            <ToggleField
              label={t("ADAPTIVE_SMOOTH_CADENCE", "Smooth Cadence")}
              description={t(
                "ADAPTIVE_SMOOTH_CADENCE_DESC",
                "Uses validated ordered Gamescope presentation for steadier pacing. Fractional Adaptive keeps real frames; Fixed and Steady Base Cap can favor even output. It may reduce real FPS and responsiveness. On by default; turn it off per game if preferred.",
              )}
              checked={
                config.adaptive_stable_cadence ??
                DEFAULT_CONFIGURATION.adaptive_stable_cadence
              }
              onChange={(value) =>
                onConfigChange(ADAPTIVE_STABLE_CADENCE, value)
              }
            />
          </PanelSectionRow>

          <PanelSectionRow>
            <Field
              label={t("GAMESCOPE_VRR_MODE", "Gamescope VRR")}
              description={t(
                "GAMESCOPE_VRR_MODE_DESC",
                "Disabling VRR lets MAKO control frame pacing. This can improve frame generation in some games but not others, so test it per game. If your device or display does not support VRR, this setting has no effect.",
              )}
              childrenLayout="below"
              childrenContainerWidth="max"
              bottomSeparator="none"
            >
              <MakoDropdown
                rgOptions={[
                  {
                    data: "follow-steam",
                    label: t("GAMESCOPE_VRR_FOLLOW_STEAM", "Follow Steam"),
                  },
                  { data: "on", label: t("GAMESCOPE_VRR_ON", "On") },
                  { data: "off", label: t("GAMESCOPE_VRR_OFF", "Off") },
                ]}
                selectedOption={config.gamescope_vrr_mode ?? "follow-steam"}
                onChange={(option) =>
                  onConfigChange(
                    GAMESCOPE_VRR_MODE,
                    option.data as "follow-steam" | "on" | "off",
                  )
                }
              />
            </Field>
          </PanelSectionRow>
        </>
      )}
    </>
  );
}
