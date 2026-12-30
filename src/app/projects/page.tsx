"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useAccount } from "wagmi";
import { useWorldMutation, useWorldQuery, worldFetch } from "@/hooks/use-world";
import { RetroBox } from "@/components/world/primitives";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { CategoryBoard, type BoardChange, type BoardProject } from "@/components/explore/category-board";
import { WorldGate } from "@/components/world/world-gate";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  BUILDER_CATEGORIES,
  BUILDER_COLUMNS,
  COLUMN_LABELS,
  type BuilderCategory,
  type BuilderColumn,
} from "@/lib/world/builder-board";

interface BoardPayload {
  projects: BoardProject[];
  categories: Array<{ id: BuilderCategory; label: string }>;
  columns: Array<{ id: BuilderColumn; label: string }>;
}

export default function ProjectsPage() {
  const { address } = useAccount();
  const { data, isLoading, refetch } = useWorldQuery<BoardPayload>(
    ["builder-projects"],
    "/api/world/builder-projects"
  );
  const [category, setCategory] = useState<BuilderCategory | "ALL">("ALL");
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [formCategory, setFormCategory] = useState<BuilderCategory>("OTHER");
  const [formColumn, setFormColumn] = useState<BuilderColumn>("EXPLORING");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");

  const create = useWorldMutation(async () => {
    await worldFetch("/api/world/builder-projects", {
      method: "POST",
      body: {
        title,
        summary,
        category: formCategory,
        column: formColumn,
        repoUrl: repoUrl || undefined,
        liveUrl: liveUrl || undefined,
      },
    });
    setTitle("");
    setSummary("");
    setRepoUrl("");
    setLiveUrl("");
    setShowForm(false);
    refetch();
  });

  const update = useWorldMutation(
    async ({ id, ...change }: { id: string } & BoardChange) => {
      await worldFetch(`/api/world/builder-projects/${id}`, {
        method: "PATCH",
        body: change,
      });
      refetch();
    }
  );

  return (
    <BuildPageShell
      eyebrow="Public builder board"
      title="Projects"
      description="What everyone is working on, at once. Not a hackathon application form — a giant board organised by category. Pin a card when you connect your wallet."
      actions={
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="retro-btn-blue text-sm px-4 py-2 font-bold inline-flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Cancel" : "Pin a project"}
        </button>
      }
    >
        {showForm && (
          <WorldGate>
            <RetroBox title="New project card" iconColor="blue">
              <form
                className="grid gap-3 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  create.mutate(undefined);
                }}
              >
                <div className="sm:col-span-2">
                  <Label htmlFor="bp-title">Title</Label>
                  <Input
                    id="bp-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    minLength={2}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="bp-summary">What are you building?</Label>
                  <Textarea
                    id="bp-summary"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    required
                    rows={3}
                    minLength={10}
                  />
                </div>
                <div>
                  <Label>Category</Label>
                  <select
                    className="w-full h-9 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm px-2"
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as BuilderCategory)
                    }
                  >
                    {(data?.categories ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Stage</Label>
                  <select
                    className="w-full h-9 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm px-2"
                    value={formColumn}
                    onChange={(e) =>
                      setFormColumn(e.target.value as BuilderColumn)
                    }
                  >
                    {BUILDER_COLUMNS.map((c) => (
                      <option key={c} value={c}>
                        {COLUMN_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="bp-repo">Repo URL (optional)</Label>
                  <Input
                    id="bp-repo"
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="bp-live">Live URL (optional)</Label>
                  <Input
                    id="bp-live"
                    type="url"
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                  />
                </div>
                {create.isError && (
                  <p className="sm:col-span-2 text-xs text-red-600 dark:text-red-400">
                    {(create.error as Error)?.message || "Failed"}
                  </p>
                )}
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={create.isPending}
                    className="retro-btn-blue text-sm px-4 py-2 font-bold"
                  >
                    {create.isPending ? "Pinning…" : "Pin to board"}
                  </button>
                </div>
              </form>
            </RetroBox>
          </WorldGate>
        )}

        {/* Category filter */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory("ALL")}
            className={`text-[11px] font-bold px-2.5 py-1 rounded border transition-colors ${
              category === "ALL"
                ? "bg-sky-100 dark:bg-sky-950 border-sky-400 text-sky-800 dark:text-sky-200"
                : "border-zinc-300 dark:border-zinc-700 text-muted-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800"
            }`}
          >
            All categories
          </button>
          {(data?.categories ?? []).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`text-[11px] font-bold px-2.5 py-1 rounded border transition-colors ${
                category === c.id
                  ? "bg-sky-100 dark:bg-sky-950 border-sky-400 text-sky-800 dark:text-sky-200"
                  : "border-zinc-300 dark:border-zinc-700 text-muted-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {BUILDER_CATEGORIES.map((c) => (
              <div
                key={c}
                className="h-48 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <CategoryBoard
            projects={data?.projects ?? []}
            only={category === "ALL" ? undefined : category}
            address={address}
            onChange={(id, change) => update.mutate({ id, ...change })}
          />
        )}
        {update.isError && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {(update.error as Error)?.message || "That did not save. Try again."}
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          Shop / admin project directory stays under{" "}
          <Link href="/admin/projects" className="font-bold hover:underline">
            /admin/projects
          </Link>
          . This board is social — what builders are working on right now.
        </p>
    </BuildPageShell>
  );
}
