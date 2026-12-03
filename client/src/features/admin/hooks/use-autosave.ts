"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AdminApiError } from "../services/admin-api";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

/** How long after the last keystroke a change is saved. */
const TYPING_PAUSE_MS = 800;

/**
 * Saves changes without a Save button. Each change is queued under its key (one part of the
 * settings, such as `delivery`), replacing an older queued value for that key. The queue is
 * sent a moment after the admin stops typing, or straight away with `{ now: true }` (switches)
 * or `flush()` (a box losing focus). One save runs at a time; changes made meanwhile go in the
 * next one, so saves can't overlap or land out of order.
 *
 * A failed save stays queued: the next change, or `retry()`, sends it again. Leaving the page
 * with something unsaved asks first, and a page hidden by navigation sends what's queued.
 */
export function useAutosave<Patch extends object>(save: (patch: Partial<Patch>) => Promise<void>) {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const queued = useRef<Partial<Patch>>({});
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const run = useCallback(async () => {
    clearTimeout(timer.current);
    // A save is running: it sends the queue when it ends.
    if (running.current) return;
    running.current = true;
    try {
      while (Object.keys(queued.current).length > 0) {
        const patch = queued.current;
        queued.current = {};
        setStatus("saving");
        setError(null);
        try {
          await saveRef.current(patch);
        } catch (failure) {
          // Keep it for the next try, under anything changed since.
          queued.current = { ...patch, ...queued.current };
          setStatus("error");
          setError(failure instanceof AdminApiError ? failure.message : "Couldn't save. Check your connection and try again.");
          return;
        }
      }
      setStatus("saved");
    } finally {
      running.current = false;
    }
  }, []);

  const queue = useCallback(
    (patch: Partial<Patch>, { now = false }: { now?: boolean } = {}) => {
      queued.current = { ...queued.current, ...patch };
      setStatus("saving");
      clearTimeout(timer.current);
      if (now) void run();
      else timer.current = setTimeout(() => void run(), TYPING_PAUSE_MS);
    },
    [run],
  );

  /** Sends what's queued now, e.g. when a box loses focus. */
  const flush = useCallback(() => {
    if (Object.keys(queued.current).length > 0) void run();
  }, [run]);

  // Leaving or reloading with changes not saved yet: let the browser ask first.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (running.current || Object.keys(queued.current).length > 0) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // Moving to another admin page hides this one: send what's queued instead of waiting.
  useEffect(
    () => () => {
      if (Object.keys(queued.current).length > 0) void run();
    },
    [run],
  );

  return { status, error, queue, flush, retry: run };
}
