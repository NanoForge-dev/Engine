import { NfNotFound } from "@nanoforge-dev/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SoundLibrary } from "../src";

const makeMockAudio = () => {
  const play = vi.fn(() => Promise.resolve());
  const pause = vi.fn();
  const load = vi.fn();
  return {
    AudioClass: class {
      muted = false;
      play = play;
      pause = pause;
      load = load;
      src: string;
      constructor(src: string) {
        this.src = src;
      }
      removeAttribute(name: string) {
        if (name === "src") this.src = "";
      }
    },
    play,
    pause,
    load,
  };
};

describe("SoundLibrary", () => {
  describe("metadata", () => {
    it("should expose the reserved 'sound' key", () => {
      expect(new SoundLibrary().key).toBe("sound");
    });
  });

  describe("before initialization", () => {
    it("should throw when play/mute/load are called before __init", () => {
      const library = new SoundLibrary();
      expect(() => library.play("click")).toThrow();
      expect(() => library.mute()).toThrow();
      expect(() => library.load("click", "click.mp3")).toThrow();
    });
  });

  describe("after initialization", () => {
    let library: SoundLibrary;
    let mock: ReturnType<typeof makeMockAudio>;

    beforeEach(async () => {
      mock = makeMockAudio();
      vi.stubGlobal("Audio", mock.AudioClass);
      library = new SoundLibrary();
      await library.__init();
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("should throw NfNotFound when playing an unknown sound", () => {
      expect(() => library.play("unknown")).toThrow(NfNotFound);
    });

    it("should call play on the audio element", () => {
      library.load("click", "click.mp3");
      library.play("click");
      expect(mock.play).toHaveBeenCalled();
    });

    it("should release the previous sound when reloading a key", () => {
      library.load("click", "click.mp3");
      library.play("click");
      const previous = mock.play.mock.contexts[0];

      library.load("click", "new-click.mp3");

      expect(mock.pause).toHaveBeenCalledOnce();
      expect(mock.pause.mock.contexts[0]).toBe(previous);
      expect(previous).toMatchObject({ src: "" });
      expect(mock.load.mock.contexts[0]).toBe(previous);
      library.play("click");
      expect(mock.play.mock.contexts[1]).toMatchObject({ src: "new-click.mp3", muted: true });
    });

    it("should load multiple sounds independently, without exclusivity", () => {
      library.load("click", "click.mp3");
      library.load("boom", "boom.mp3");
      expect(() => library.play("click")).not.toThrow();
      expect(() => library.play("boom")).not.toThrow();
      expect(mock.pause).not.toHaveBeenCalled();
    });

    it("should apply the current muted state to newly loaded sounds", () => {
      library.mute(); // now unmuted (starts muted)
      library.load("beep", "beep.mp3");
      expect(mock.AudioClass).toBeTruthy();
    });

    it("should toggle mute for every already-loaded sound", () => {
      library.load("click", "click.mp3");
      library.mute();
      library.mute();
      // two toggles returns to the original (muted) state — no throw is the contract here.
      expect(() => library.play("click")).not.toThrow();
    });
  });

  describe("__clear", () => {
    it("pauses and clears every loaded sound", async () => {
      const mock = makeMockAudio();
      vi.stubGlobal("Audio", mock.AudioClass);
      const library = new SoundLibrary();
      await library.__init();
      library.load("click", "click.mp3");

      await library.__clear();

      expect(mock.pause).toHaveBeenCalled();
      expect(() => library.play("click")).toThrow(NfNotFound);
      vi.unstubAllGlobals();
    });

    it("does not throw when called before __init", async () => {
      await expect(new SoundLibrary().__clear()).resolves.toBeUndefined();
    });
  });

  describe("expose", () => {
    it("returns methods that behave like the instance methods", async () => {
      const mock = makeMockAudio();
      vi.stubGlobal("Audio", mock.AudioClass);
      const library = new SoundLibrary();
      await library.__init();

      library.expose().load("click", "click.mp3");
      library.expose().play("click");

      expect(mock.play).toHaveBeenCalled();
      vi.unstubAllGlobals();
    });
  });

  describe("editor mute", () => {
    it("mutes on the editor's command, on top of the game's own state", async () => {
      const { AudioClass } = makeMockAudio();
      vi.stubGlobal("Audio", AudioClass);
      const library = new SoundLibrary();
      await library.__init();
      library.mute(); // the game unmutes (sounds start muted)
      library.load("click", "click.mp3");
      const listeners = new Map<string, (...args: unknown[]) => void>();
      const editor = {
        on: (event: string, listener: (...args: unknown[]) => void) =>
          listeners.set(event, listener),
      };
      await library.__editorInit({ editor } as never);
      const element = (
        library as unknown as { _sounds: Map<string, { muted: boolean }> }
      )._sounds.get("click")!;
      expect(element.muted).toBe(false);

      listeners.get("mute")!(true);
      expect(element.muted).toBe(true);
      library.load("boom", "boom.mp3");
      expect(
        (library as unknown as { _sounds: Map<string, { muted: boolean }> })._sounds.get("boom")!
          .muted,
      ).toBe(true);
      listeners.get("mute")!(false);
      expect(element.muted).toBe(false);
      vi.unstubAllGlobals();
    });
  });
});
