import { plainToInstance } from "class-transformer";
import { describe, expect, it } from "vitest";

import { Default, Expose, IsBoolean, TransformToBoolean, registerEnv } from "../src";

class Fixture {
  @Expose()
  @TransformToBoolean()
  FLAG?: boolean;
}

// The order used in the README and by the network client.
class TransformThenDefault {
  @Expose()
  @TransformToBoolean()
  @IsBoolean()
  @Default(false)
  FLAG!: boolean;
}

class DefaultThenTransform {
  @Expose()
  @Default(false)
  @TransformToBoolean()
  @IsBoolean()
  FLAG!: boolean;
}

describe("TransformToBoolean", () => {
  it("maps the string 'true' to true", () => {
    expect(plainToInstance(Fixture, { FLAG: "true" }).FLAG).toBe(true);
  });

  it("maps the string 'false' to false", () => {
    expect(plainToInstance(Fixture, { FLAG: "false" }).FLAG).toBe(false);
  });

  it("maps anything else to undefined", () => {
    expect(plainToInstance(Fixture, { FLAG: "yes" }).FLAG).toBeUndefined();
    expect(plainToInstance(Fixture, {}).FLAG).toBeUndefined();
  });

  it("keeps a boolean value unchanged", () => {
    expect(plainToInstance(Fixture, { FLAG: true }).FLAG).toBe(true);
    expect(plainToInstance(Fixture, { FLAG: false }).FLAG).toBe(false);
  });

  describe.each([
    ["@TransformToBoolean above @Default", TransformThenDefault],
    ["@Default above @TransformToBoolean", DefaultThenTransform],
  ])("combined with @Default (%s)", (_, Config) => {
    it("uses the default when the value is unset", () => {
      expect(plainToInstance(Config, {}).FLAG).toBe(false);
    });

    it("maps the strings 'true' and 'false'", () => {
      expect(plainToInstance(Config, { FLAG: "true" }).FLAG).toBe(true);
      expect(plainToInstance(Config, { FLAG: "false" }).FLAG).toBe(false);
    });

    it("keeps a boolean value unchanged", () => {
      expect(plainToInstance(Config, { FLAG: true }).FLAG).toBe(true);
    });

    it("passes registerEnv validation when the value is unset", async () => {
      await expect(registerEnv(Config, {})).resolves.toMatchObject({ FLAG: false });
    });
  });
});
