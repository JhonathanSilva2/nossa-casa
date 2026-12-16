import React from "react";

export default function DashboardLoading() {
  return (
    <main className="px-4 pt-5 space-y-5 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-3 w-20 rounded bg-stone-200" />
          <div className="h-5 w-36 rounded bg-stone-200" />
        </div>
        <div className="flex -space-x-2">
          <div className="h-9 w-9 rounded-full bg-stone-200" />
          <div className="h-9 w-9 rounded-full bg-stone-200" />
        </div>
      </div>

      <div className="h-36 rounded-2xl bg-white border border-stone-200/70 p-5 space-y-3">
        <div className="h-3 w-28 rounded bg-stone-200" />
        <div className="h-8 w-44 rounded bg-stone-200" />
        <div className="h-3 w-52 rounded bg-stone-100" />
      </div>

      <div className="flex gap-3 overflow-hidden">
        <div className="h-36 w-44 shrink-0 rounded-2xl bg-white border border-stone-200/70" />
        <div className="h-36 w-44 shrink-0 rounded-2xl bg-white border border-stone-200/70" />
      </div>

      <div className="space-y-2">
        <div className="h-4 w-36 rounded bg-stone-200" />
        <div className="h-44 rounded-2xl bg-white border border-stone-200/70" />
      </div>
    </main>
  );
}
