import { describe, expect, test } from "vitest";

import { getDefaults } from "../../src/config/configSchema";
import {
  effectivePerformanceMode,
  FRAME_GENERATION_MODEL_CHOICES,
  frameGenerationModelChoice,
  frameGenerationModelChoiceChanges,
  frameGenerationModelLabel,
  frameGenerationModelShortLabel,
} from "../../src/config/frameGenerationModelChoice";

const lsfg = { ...getDefaults(), frame_generation_model: "lossless-scaling" };
const lsfg40 = { ...lsfg, lsfg_model: "lsfg-4.0" };

describe("Frame Generation model picker", () => {
  test("derives one choice from the model, and the lighter LSFG 3.1 variant separately", () => {
    expect(getDefaults().lsfg_model).toBe("lsfg-3.1");
    expect(frameGenerationModelChoice(getDefaults())).toBe("mako-fg");
    expect(
      frameGenerationModelChoice({ ...getDefaults(), performance_mode: true }),
    ).toBe("mako-fg");
    expect(frameGenerationModelChoice(lsfg)).toBe("lsfg-3.1");
    expect(effectivePerformanceMode(lsfg)).toBe(false);
    expect(effectivePerformanceMode({ ...lsfg, performance_mode: true })).toBe(true);
    expect(effectivePerformanceMode({ ...lsfg, ultra_performance: true })).toBe(true);
  });

  test("derives LSFG 4.0 from the saved LSFG model, whatever the LSFG 3.1 variant", () => {
    expect(frameGenerationModelChoice(lsfg40)).toBe("lsfg-4.0");
    expect(
      frameGenerationModelChoice({ ...lsfg40, performance_mode: true }),
    ).toBe("lsfg-4.0");
    expect(
      frameGenerationModelChoice({ ...lsfg40, ultra_performance: true }),
    ).toBe("lsfg-4.0");
    // MAKO FG keeps a saved LSFG 4.0 choice behind it.
    expect(
      frameGenerationModelChoice({ ...lsfg40, frame_generation_model: "mako-fg" }),
    ).toBe("mako-fg");
  });

  test("lists and names one entry per restart-bound model", () => {
    // LSFG 4.0 sits directly below MAKO FG.
    expect(FRAME_GENERATION_MODEL_CHOICES.map(frameGenerationModelLabel)).toEqual([
      "MAKO FG",
      "LSFG 4.0",
      "LSFG 3.1",
    ]);
  });

  test("shortens LSFG names for the live status", () => {
    expect(frameGenerationModelShortLabel("mako-fg")).toBe("MAKO FG");
    expect(frameGenerationModelShortLabel("lsfg-quality")).toBe("LSFG 3.1 Q");
    expect(frameGenerationModelShortLabel("lsfg-performance")).toBe("LSFG 3.1 P");
    expect(frameGenerationModelShortLabel("lsfg-4.0")).toBe("LSFG 4.0");
  });

  test("a model change never touches the saved Performance Mode", () => {
    expect(frameGenerationModelChoiceChanges("mako-fg")).toEqual({
      frame_generation_model: "mako-fg",
    });
    expect(frameGenerationModelChoiceChanges("lsfg-3.1")).toEqual({
      frame_generation_model: "lossless-scaling",
      lsfg_model: "lsfg-3.1",
    });
    expect(frameGenerationModelChoiceChanges("lsfg-4.0")).toEqual({
      frame_generation_model: "lossless-scaling",
      lsfg_model: "lsfg-4.0",
    });
  });
});
