import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useEffect, useState } from "react";
import { type CheckStore, checkForUpdate, type Release } from "./check";

const KEY = "home-money-update-check";

const store: CheckStore = {
  get: async () => {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  },
  set: (v) => AsyncStorage.setItem(KEY, JSON.stringify(v)),
};

/** A newer GitHub release than this build, or null (also null while offline / on any failure). */
export function useUpdateAvailable(): Release | null {
  const [release, setRelease] = useState<Release | null>(null);
  useEffect(() => {
    const current = Constants.expoConfig?.version;
    if (!current) return;
    let alive = true;
    checkForUpdate(current, store)
      .then((r) => alive && setRelease(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return release;
}
