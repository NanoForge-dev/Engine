import { Transform } from "class-transformer";

const transformStringToBoolean = ({ value }: { value: unknown }): boolean | undefined => {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
};

/**
 * Property decorator that transforms the string environment variable value
 * `"true"` or `"false"` into a native `boolean`.
 *
 * @remarks
 * A value that is already a `boolean` is kept as is, so the decorator can be
 * combined with `@Default(false)` in either order. Returns `undefined` for any
 * other value. Pair with `@IsBoolean()` and `@Default(false)` for a fully
 * validated and defaulted boolean property.
 */
export const TransformToBoolean = (): PropertyDecorator => Transform(transformStringToBoolean);
