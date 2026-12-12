import type { Context } from "@nanoforge-dev/common";

export type Component = { name: string; [key: string]: any };

export type System = (registry: Registry, ctx: Context) => void;

type ComponentClass = abstract new (...args: any[]) => any;
type Zipped<T extends Record<string, ComponentClass>> = { [K in keyof T]: InstanceType<T[K]> };

export interface Registry {
  getZipper<T extends Record<string, ComponentClass>>(_0: T): Zipped<T>[];
  getZipper(_0: Record<string, Component>): Record<string, any>[];
  getIndexedZipper<T extends Record<string, ComponentClass> & { id?: never }>(
    _0: T,
  ): (Zipped<T> & { id: number })[];
  getIndexedZipper(_0: Record<string, Component> & { id?: never }): (Record<string, any> & { id: number })[];
}
