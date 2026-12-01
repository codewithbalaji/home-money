import type { Href } from "expo-router";

/** Plan routes are dynamic strings; one place to cast them for typed routes. */
export const planHref = (path: string) => `/plan/${path}` as Href;
