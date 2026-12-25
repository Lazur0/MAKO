import {
  FRAME_GENERATION_MODEL,
  LSFG_MODEL,
  type ConfigurationData,
} from "./configSchema";
import t from "../i18n/i18n";

/** Saved `lsfg_model` values. */
export const LSFG_MODEL_3_1 = "lsfg-3.1";
export const LSFG_MODEL_4_0 = "lsfg-4.0";

/**
 * Model picker entries. Changing entry needs a game restart. LSFG 3.1 has two
 * variants, chosen with the live `performance_mode` field.
 */
export type FrameGenerationModelChoice = "mako-fg" | "lsfg-3.1" | "lsfg-4.0";

export const FRAME_GENERATION_MODEL_CHOICES: readonly FrameGenerationModelChoice[] =
  ["mako-fg", "lsfg-4.0", "lsfg-3.1"];

/** The model a running game reports, with its LSFG 3.1 variant. */
export type FrameGenerationRuntimeModel =
  "mako-fg" | "lsfg-quality" | "lsfg-performance" | "lsfg-4.0";

export function frameGenerationModelChoice(
  config: Pick<ConfigurationData, "frame_generation_model" | "lsfg_model">,
): FrameGenerationModelChoice {
  if (config.frame_generation_model === "mako-fg") return "mako-fg";
  return config.lsfg_model === LSFG_MODEL_4_0 ? "lsfg-4.0" : "lsfg-3.1";
}

/** The other saved model fields, Performance Mode included, stay as they are. */
export function frameGenerationModelChoiceChanges(
  choice: FrameGenerationModelChoice,
): Partial<ConfigurationData> {
  if (choice === "mako-fg") return { [FRAME_GENERATION_MODEL]: "mako-fg" };
  return {
    [FRAME_GENERATION_MODEL]: "lossless-scaling",
    [LSFG_MODEL]: choice === "lsfg-4.0" ? LSFG_MODEL_4_0 : LSFG_MODEL_3_1,
  };
}

/** Ultra Performance always runs the lighter LSFG 3.1 variant. */
export function effectivePerformanceMode(
  config: Pick<ConfigurationData, "performance_mode" | "ultra_performance">,
): boolean {
  return Boolean(config.ultra_performance || config.performance_mode);
}

/** Compact alias for the live status, where a full LSFG name would wrap. */
export function frameGenerationModelShortLabel(
  choice: FrameGenerationRuntimeModel,
): string {
  switch (choice) {
    case "lsfg-quality":
      return t("LIVE_STATUS_MODEL_LSFG_QUALITY", "LSFG 3.1 Q");
    case "lsfg-performance":
      return t("LIVE_STATUS_MODEL_LSFG_PERFORMANCE", "LSFG 3.1 P");
    case "lsfg-4.0":
      return t("LIVE_STATUS_MODEL_LSFG_4_0", "LSFG 4.0");
    default:
      return "MAKO FG";
  }
}

export function frameGenerationModelLabel(
  choice: FrameGenerationModelChoice,
): string {
  switch (choice) {
    case "lsfg-3.1":
      return "LSFG 3.1";
    case "lsfg-4.0":
      return t("CONFIG_FG_MODEL_LSFG_4_0", "LSFG 4.0");
    default:
      return "MAKO FG";
  }
}
