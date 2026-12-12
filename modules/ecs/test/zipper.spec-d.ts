import { describe, expectTypeOf, it } from "vitest";

import type { Registry } from "../src/client";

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

declare const registry: Registry;

describe("zipper typing", () => {
  it("keeps any[] for an array of components", () => {
    expectTypeOf(registry.getZipper([Position])).toEqualTypeOf<any[]>();
    expectTypeOf(registry.getIndexedZipper([Position])).toEqualTypeOf<any[]>();
  });

  it("infers getZipper results from an object of components", () => {
    expectTypeOf(registry.getZipper({ Position, Velocity })).toEqualTypeOf<
      { Position: Position; Velocity: Velocity }[]
    >();
    expectTypeOf(registry.getZipper({ pos: Position })).toEqualTypeOf<{ pos: Position }[]>();
  });

  it("accepts plain component objects, typed any", () => {
    const Tag = { name: "Tag" };
    expectTypeOf(registry.getZipper({ Tag, Position })).toEqualTypeOf<Record<string, any>[]>();
  });

  it("adds the entity id to getIndexedZipper results", () => {
    const [first] = registry.getIndexedZipper({ Position });
    expectTypeOf(first!.id).toEqualTypeOf<number>();
    expectTypeOf(first!.Position).toEqualTypeOf<Position>();
  });

  it("rejects an id key in getIndexedZipper", () => {
    // @ts-expect-error: `id` is the entity id in the output
    registry.getIndexedZipper({ id: Position });
  });
});
