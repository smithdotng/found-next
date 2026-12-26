"use client";

import { useActionState, useState } from "react";
import { Send, Bell } from "lucide-react";
import { broadcastPush } from "@/app/actions/push";
import { FormMessage, SubmitButton } from "@/components/ui/form-bits";

type State = { ok: boolean; message: string } | null;

export function PushComposer({ reach }: { reach: number }) {
  const [state, action] = useActionState<State, FormData>(broadcastPush, null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`Send this notification to all ${reach.toLocaleString()} subscribed device${reach === 1 ? "" : "s"}?`)) e.preventDefault();
      }}
      className="grid gap-6 lg:grid-cols-[1fr_320px]"
    >
      <section className="card p-5 sm:p-6">
        <label className="field-label" htmlFor="pn-title">Title</label>
        <input
          id="pn-title"
          name="title"
          required
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="field"
          placeholder="e.g. New listings just landed"
        />
        <p className="mt-1 text-right text-xs text-slate-400">{title.length}/80</p>

        <label className="field-label mt-4" htmlFor="pn-body">Message</label>
        <textarea
          id="pn-body"
          name="body"
          rows={3}
          maxLength={300}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="field resize-none"
          placeholder="Short line that shows under the title."
        />
        <p className="mt-1 text-right text-xs text-slate-400">{body.length}/300</p>

        <label className="field-label mt-4" htmlFor="pn-url">Link (optional)</label>
        <input id="pn-url" name="url" className="field" placeholder="/properties or https://found.ng/properties" />
        <p className="mt-1 text-xs text-slate-400">Where tapping the notification takes the user. Defaults to the home page.</p>

        <div className="mt-5">
          <FormMessage state={state} />
        </div>
      </section>

      <aside className="card h-fit p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Bell className="size-4 text-brand-600" /> Preview
        </div>
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-brand-600 text-[10px] font-bold text-white">F</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{title || "Notification title"}</p>
              <p className="line-clamp-2 text-xs text-slate-600">{body || "Your message appears here."}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-400">Found</p>
            </div>
          </div>
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Reaches <span className="font-semibold text-ink">{reach.toLocaleString()}</span> subscribed device{reach === 1 ? "" : "s"} across all users who turned
          notifications on.
        </p>
        <div className="mt-4">
          <SubmitButton pendingText="Sending…">
            <Send className="size-4" /> Send to everyone
          </SubmitButton>
        </div>
      </aside>
    </form>
  );
}
