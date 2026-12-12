import type { Context, InitContext } from "@nanoforge-dev/common";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { EcsLibrary } from "../../src/server";
import type { Registry } from "../../src/server";

class Position {
  name = "Position";
  constructor(
    public x: number,
    public y: number,
  ) {}
}

class Velocity {
  name = "Velocity";
  constructor(
    public x: number,
    public y: number,
  ) {}
}

const makeInitContext = (): InitContext => ({
  vars: { get: () => undefined, set: () => {} },
  env: {},
  files: new Map([["/libecs.wasm", "./lib/node/libecs.wasm"]]),
});

const makeContext = (): Context =>
  ({
    app: {} as any,
    vars: { get: () => undefined, set: () => {} },
    assets: {} as any,
  }) as unknown as Context;

describe("EcsLibrary (server)", () => {
  let ecs: EcsLibrary;
  let registry: Registry;

  beforeAll(async () => {
    ecs = new EcsLibrary();
    await ecs.__init(makeInitContext());
    registry = ecs.registry;
  });

  describe("metadata", () => {
    it("should expose the reserved 'ecs' key", () => {
      expect(ecs.key).toBe("ecs");
    });
  });

  describe("before initialization", () => {
    it("should throw when registry is accessed before __init", () => {
      expect(() => new EcsLibrary().registry).toThrow();
    });
  });

  describe("entity management", () => {
    it("should spawn entities with incrementing ids", () => {
      const e0 = registry.spawnEntity();
      const e1 = registry.spawnEntity();
      expect(e1.getId()).toBe(e0.getId() + 1);
    });

    it("should kill an entity and remove its components", () => {
      const entity = registry.spawnEntity();
      registry.addComponent(entity, new Position(1, 2));
      registry.killEntity(entity);
      expect(registry.getComponents(Position).get(entity.getId())).toBeUndefined();
    });

    it("should ignore a second kill of the same entity", () => {
      const entity = registry.spawnEntity();
      registry.killEntity(entity);
      registry.killEntity(entity);
      const a = registry.spawnEntity();
      const b = registry.spawnEntity();
      expect(a.getId()).toBe(entity.getId());
      expect(b.getId()).not.toBe(a.getId());
    });

    it("should throw a C++ error as a JS Error with its message", () => {
      expect(() => registry.entityFromIndex(1_000_000)).toThrow(Error);
      expect(() => registry.entityFromIndex(1_000_000)).toThrow("Entity index out of range.");
    });
  });

  describe("component management", () => {
    it("should add and override components on an entity", () => {
      const entity = registry.spawnEntity();
      registry.addComponent(entity, new Position(1, 2));
      registry.addComponent(entity, new Position(9, 9));
      expect(registry.getComponents(Position).get(entity.getId())).toStrictEqual(
        new Position(9, 9),
      );
    });

    it("should add multiple component types to the same entity", () => {
      const entity = registry.spawnEntity();
      registry.addComponent(entity, new Position(3, 4));
      registry.addComponent(entity, new Velocity(1, 0));
      expect(registry.getComponents(Velocity).get(entity.getId())).toStrictEqual(
        new Velocity(1, 0),
      );
    });

    it("should remove a component from an entity", () => {
      const entity = registry.spawnEntity();
      registry.addComponent(entity, new Position(1, 2));
      registry.removeComponent(entity, Position);
      expect(registry.getComponents(Position).get(entity.getId())).toBeUndefined();
    });

    it("should iterate a sparse array like a JS array", () => {
      const empty = registry.spawnEntity();
      const entity = registry.spawnEntity();
      registry.addComponent(entity, new Position(5, 6));
      registry.removeComponent(empty, Position);
      const positions = registry.getComponents(Position);
      const all = [...positions];
      expect(all).toHaveLength(positions.size());
      expect(Array.from(positions)[entity.getId()]).toStrictEqual(new Position(5, 6));
      expect(all[empty.getId()]).toBeUndefined();
    });
  });

  describe("zippers", () => {
    it("should key results by the keys of an object of components", () => {
      const entity = registry.spawnEntity();
      registry.addComponent(entity, new Position(71, 72));
      registry.addComponent(entity, new Velocity(1, 2));
      const row = registry.getZipper({ pos: Position, vel: Velocity }).find((r) => r.pos.x === 71);
      expect(row).toStrictEqual({ pos: new Position(71, 72), vel: new Velocity(1, 2) });
      const indexed = registry.getIndexedZipper({ Position }).find((r) => r.Position.x === 71);
      expect(indexed?.id).toBe(entity.getId());
    });

    it("should still key results by class name for an array of components", () => {
      const entity = registry.spawnEntity();
      registry.addComponent(entity, new Position(81, 82));
      const row = registry.getZipper([Position]).find((r) => r.Position.x === 81);
      expect(row).toStrictEqual({ Position: new Position(81, 82) });
    });

    it("should return nothing for no components", () => {
      expect(registry.getZipper([])).toStrictEqual([]);
      expect(registry.getZipper({})).toStrictEqual([]);
    });

    it("should reject an id key and inputs that are not arrays or objects", () => {
      expect(() => registry.getIndexedZipper({ id: Position } as any)).toThrow(
        "getIndexedZipper: 'id' is reserved for the entity id",
      );
      expect(() => registry.getZipper(42 as any)).toThrow(
        "getZipper: need an array or an object of comps as parameter",
      );
    });
  });

  describe("system management", () => {
    it("should run all registered systems in order on __run", async () => {
      const order: number[] = [];
      registry.clearSystems();
      registry.addSystem(() => order.push(1));
      registry.addSystem(() => order.push(2));

      await ecs.__run(makeContext());

      expect(order).toStrictEqual([1, 2]);
      registry.clearSystems();
    });
  });

  describe("editor hot-reload", () => {
    it("registers a 'hot-reload' listener on the editor bridge once, in __editorInit, and applies it via addComponent", async () => {
      const on = vi.fn();
      const lib = new EcsLibrary();
      await lib.__init(makeInitContext());
      expect(on).not.toHaveBeenCalled();

      await lib.__editorInit({ ...makeContext(), editor: { emit: vi.fn(), on } } as any);

      expect(on).toHaveBeenCalledTimes(1);
      expect(on).toHaveBeenCalledWith("hot-reload", expect.any(Function));

      const reg = lib.registry;
      const entity = reg.spawnEntity();
      const handler = on.mock.calls[0]?.[1] as (...args: unknown[]) => void;
      handler(entity, new Position(5, 5));
      expect(reg.getComponents(Position).get(entity.getId())).toStrictEqual(new Position(5, 5));

      await lib.__events(makeContext());
      await lib.__run(makeContext());
      expect(on).toHaveBeenCalledTimes(1); // wired once, never per tick
    });
  });

  describe("expose", () => {
    it("should expose the same registry via the context API", () => {
      expect(ecs.expose().registry).toBe(registry);
    });
  });

  describe("lifecycle", () => {
    it("should clear without error", async () => {
      await expect(ecs.__clear(makeContext())).resolves.toBeUndefined();
    });
  });
});
