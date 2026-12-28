/**
 * Playground model catalog bucket regression tests.
 *
 * The public model catalog mixes short capability tokens (`image`, `music`)
 * with capability names (`image_generation`, `music_generation`,
 * `sound_effect_generation`, `text_to_speech`) and sometimes omits output
 * modalities. Every creation type must still land in exactly the picker bucket
 * it belongs to.
 *
 * Runs with `node --import tsx --test` (no browser, no network).
 */
import assert from "node:assert/strict";
import test from "node:test";

import { modelBucketsForOption } from "./packages/sdkwork-cloudrouter-pc-playground/src/playgroundService.ts";
import type { PlaygroundModelOption } from "./packages/sdkwork-cloudrouter-pc-playground/src/playgroundTypes.ts";

function option(overrides: Partial<PlaygroundModelOption> = {}): PlaygroundModelOption {
  return {
    id: "vendor/model",
    catalogKey: "vendor/model",
    model: "model",
    name: "Model",
    displayName: "Model",
    desc: "Model",
    ver: "AI",
    versionLabel: "AI",
    vendorCode: "vendor",
    vendorName: "Vendor",
    modalities: [],
    inputModalities: [],
    outputModalities: [],
    capabilities: [],
    officialReferencePrices: [],
    priceAvailability: { status: "unavailable" },
    providerCodes: [],
    supportsStreaming: false,
    supportsTools: false,
    supportsJsonSchema: false,
    ...overrides,
  };
}

test("compound capability names resolve into their picker buckets without output modalities", () => {
  assert.deepEqual(modelBucketsForOption(option({ capabilities: ["image_generation"] })), ["images"]);
  assert.deepEqual(modelBucketsForOption(option({ capabilities: ["video_generation"] })), ["videos"]);
  assert.deepEqual(modelBucketsForOption(option({ capabilities: ["music_generation"] })), ["music"]);
  assert.deepEqual(modelBucketsForOption(option({ capabilities: ["sound_effect_generation"] })), ["sfx"]);
  assert.deepEqual(modelBucketsForOption(option({ capabilities: ["text_to_speech"] })), ["audios"]);
});

test("a music model with an audio output modality is not duplicated into the voice picker", () => {
  assert.deepEqual(
    modelBucketsForOption(option({
      modalities: ["audio"],
      outputModalities: ["audio"],
      capabilities: ["music_generation"],
    })),
    ["music"],
  );
});

test("a video model with synchronized audio output is not listed in the voice picker", () => {
  assert.deepEqual(
    modelBucketsForOption(option({
      outputModalities: ["video", "audio"],
      capabilities: ["video_generation"],
    })),
    ["videos"],
  );
});

test("speech and sound-effect models stay separated onto their own pickers", () => {
  assert.deepEqual(
    modelBucketsForOption(option({
      outputModalities: ["audio"],
      capabilities: ["text_to_speech"],
    })),
    ["audios"],
  );
  assert.deepEqual(
    modelBucketsForOption(option({
      outputModalities: ["audio"],
      capabilities: ["sound_effects_generation"],
    })),
    ["sfx"],
  );
});

test("multimodal chat models stay visible in the LLM bucket alongside their media output", () => {
  assert.deepEqual(
    modelBucketsForOption(option({
      modalities: ["text", "image"],
      outputModalities: ["text", "image"],
      capabilities: ["chat", "image_generation"],
    })),
    ["llms", "images"],
  );
});

test("older catalog rows without output modalities still land in their media bucket", () => {
  assert.deepEqual(modelBucketsForOption(option({ modalities: ["image"] })), ["images"]);
  assert.deepEqual(modelBucketsForOption(option({ modalities: ["video"] })), ["videos"]);
  assert.deepEqual(modelBucketsForOption(option({ modalities: ["audio"] })), ["audios"]);
  assert.deepEqual(
    modelBucketsForOption(option({ modalities: ["audio"], capabilities: ["audio_input"] })),
    [],
  );
});

test("input-only audio capability does not turn a text model into a speech model", () => {
  assert.deepEqual(
    modelBucketsForOption(option({
      modalities: ["text"],
      inputModalities: ["text", "audio"],
      outputModalities: ["text"],
      capabilities: ["chat", "audio_input"],
    })),
    ["llms"],
  );
});
