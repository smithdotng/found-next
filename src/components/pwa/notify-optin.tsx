"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, BellRing, X } from "lucide-react";
import clsx from "clsx";
import { getPushState, isSubscribed, subscribeToPush, unsubscribeFromPush, type PushState } from "@/lib/push-client";

const DISMISS_KEY = "found-notify-dismissed";

function useNotify() {
  const [state, setState] = useState<PushState | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setState(await getPushState());
    setSubscribed(await isSubscribed());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const enable = useCallback(async () => {
    setBusy(true);
    try {
      await subscribeToPush();
    } finally {
      setBusy(false);
      await refresh();
    }
  }, [refresh]);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      await unsubscribeFromPush();
    } finally {
      setBusy(false);
      await refresh();
    }
  }, [refresh]);

  return { state, subscribed, busy, enable, disable };
}

/** Toggle shown in the dashboard sidebar so signed-in users can manage alerts. */
export function NotifyButton() {
  const { state, subscribed, busy, enable, disable } = useNotify();
  if (state === null || state === "unsupported" || state === "unconfigured") return null;

  if (state === "denied") {
    return (
      <div className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-400" title="Notifications are blocked in your browser settings">
        <BellOff className="size-[18px]" /> Alerts blocked
      </div>
    );
  }

  if (subscribed) {
    return (
      <button
        onClick={disable}
        disabled={busy}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-60"
      >
        <BellRing className="size-[18px]" /> {busy ? "Updating…" : "Alerts on"}
      </button>
    );
  }

  return (
    <button
      onClick={enable}
      disabled={busy}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-60"
    >
      <Bell className="size-[18px]" /> {busy ? "Enabling…" : "Enable alerts"}
    </button>
  );
}

/** Dismissible prompt shown to any visitor (public or signed-in) who hasn't decided yet. */
export function NotifyPrompt() {
  const { state, subscribed, busy, enable } = useNotify();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  const close = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const show = state === "default" && !subscribed && !dismissed;
  if (!show) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-[55] mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-lift animate-slide-up sm:inset-x-auto sm:right-4">
      <button onClick={close} className="absolute right-3 top-3 text-slate-400 hover:text-slate-600" aria-label="Dismiss">
        <X className="size-4" />
      </button>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Bell className="size-5" />
        </span>
        <div className="min-w-0 pr-4">
          <p className="text-sm font-semibold text-ink">Turn on notifications</p>
          <p className="mt-0.5 text-xs text-slate-500">Get alerts about new listings, enquiries and updates from Found — even when the app is closed.</p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={enable}
              disabled={busy}
              className={clsx("rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60")}
            >
              {busy ? "Enabling…" : "Enable"}
            </button>
            <button onClick={close} className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100">
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
