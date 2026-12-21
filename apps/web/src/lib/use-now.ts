"use client";
import { useSyncExternalStore } from "react";

/**
 * Une seule horloge partagée par toute l'app (au lieu d'un setInterval par carte) :
 * tous les compteurs « il y a 4 s » se mettent à jour ensemble, une fois par seconde.
 */
let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(cb: () => void) {
  listeners.add(cb);
  timer ??= setInterval(() => {
    now = Date.now();
    listeners.forEach((l) => l());
  }, 1000);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

export function useNow(): number {
  return useSyncExternalStore(subscribe, () => now, () => 0);
}
