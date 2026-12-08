import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Plus } from "lucide-react";
import { useState } from "react";
import { maxStatusServices } from "../../backend/status-pages/status-page-schema.js";
import { Badge } from "./ui/badge.jsx";
import { Button } from "./ui/button.jsx";
import { Input } from "./ui/input.jsx";
import { Label } from "./ui/label.jsx";
const endpoint = "/api/v1/status-pages";
const initialSettings = { name: "", slug: "", monitorIds: [], published: true };
async function request(path, options) {
  const response = await fetch(endpoint + path, options);
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(
      error?.issues?.[0]?.message || error?.message || "The status page request failed.",
    );
  }
  return response;
}
export function StatusPagesManager({ ownerId, monitors }) {
  const queryClient = useQueryClient();
  const queryKey = ["status-pages", ownerId];
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState("");
  const pages = useQuery({
    queryKey,
    queryFn: async () => (await (await request("")).json()).pages,
  });
  const save = useMutation({
    mutationFn: async ({ id, settings }) => {
      await request(id ? "/" + id : "", {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
    },
    onSuccess: async () => {
      setEditor(null);
      setNotice("Status page saved.");
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const remove = useMutation({
    mutationFn: (id) => request("/" + id, { method: "DELETE" }),
    onSuccess: async () => {
      setNotice("Status page deleted.");
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  function open(page) {
    save.reset();
    remove.reset();
    setNotice("");
    setEditor({ page });
  }
  const busy = save.isPending || remove.isPending;
  return (
    <section className="mb-6 rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-md text-sm text-muted-foreground">
          Share the names, uptime, and incident history of the services you select.
        </p>
        <Button
          type="button"
          className="gap-2"
          disabled={busy || Boolean(editor) || !monitors.length}
          onClick={() => open(null)}
        >
          <Plus aria-hidden="true" className="size-4" /> New status page
        </Button>
      </div>

      {!monitors.length ? (
        <p className="mt-3 text-sm">Add a monitor to publish a status page.</p>
      ) : null}
      {notice ? (
        <p className="mt-4 text-sm" role="status">
          {notice}
        </p>
      ) : null}
      {pages.isPending ? (
        <p className="mt-4 text-sm" role="status">
          Loading status pages…
        </p>
      ) : null}
      {pages.isError || remove.error ? (
        <p className="mt-4 text-sm text-destructive" role="alert">
          {pages.error?.message || remove.error?.message}
        </p>
      ) : null}
      {pages.data?.length ? (
        <ul className="mt-4 divide-y divide-border border-t border-border">
          {pages.data.map((page) => (
            <li key={page.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-words font-semibold">{page.name}</p>
                {page.published ? (
                  <a
                    className="inline-flex items-center gap-1 break-all text-sm text-primary underline"
                    href={"/status/" + page.slug}
                  >
                    /status/{page.slug} <ArrowUpRight aria-hidden="true" className="size-3" />
                  </a>
                ) : (
                  <Badge variant="secondary">Draft</Badge>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy || Boolean(editor)}
                  onClick={() => open(page)}
                >
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy || Boolean(editor)}
                  onClick={() => {
                    if (window.confirm("Delete the status page “" + page.name + "”?")) {
                      remove.mutate(page.id);
                    }
                  }}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {editor ? (
        <StatusPageEditor
          key={editor.page?.id ?? "new"}
          page={editor.page}
          monitors={monitors}
          saving={save.isPending}
          error={save.error?.message}
          onCancel={() => setEditor(null)}
          onSave={(settings) => save.mutate({ id: editor.page?.id, settings })}
        />
      ) : null}
    </section>
  );
}
function StatusPageEditor({ page, monitors, saving, error, onCancel, onSave }) {
  const [name, setName] = useState(page?.name ?? initialSettings.name);
  const [slug, setSlug] = useState(page?.slug ?? initialSettings.slug);
  const [editedSlug, setEditedSlug] = useState(Boolean(page));
  const [monitorIds, setMonitorIds] = useState(page?.monitorIds ?? initialSettings.monitorIds);
  const [published, setPublished] = useState(page?.published ?? initialSettings.published);
  const selected = monitorIds.filter((id) => monitors.some((monitor) => monitor.id === id));
  function submit(event) {
    event.preventDefault();
    onSave({ name, slug, monitorIds: selected, published });
  }
  return (
    <form onSubmit={submit} className="mt-6 space-y-4 border-t border-border pt-5">
      <h2 className="text-lg font-semibold">{page ? "Edit status page" : "New status page"}</h2>
      <fieldset className="space-y-4" disabled={saving}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="status-page-name">Page name</Label>
            <Input
              id="status-page-name"
              value={name}
              required
              maxLength={100}
              onChange={(event) => {
                setName(event.target.value);
                if (!editedSlug)
                  setSlug(
                    event.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .slice(0, 60)
                      .replace(/^-|-$/g, ""),
                  );
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="status-page-slug">URL slug</Label>
            <Input
              id="status-page-slug"
              value={slug}
              required
              minLength={3}
              maxLength={60}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              aria-describedby="status-page-slug-preview"
              onChange={(event) => {
                setEditedSlug(true);
                setSlug(event.target.value.toLowerCase());
              }}
            />
            <p id="status-page-slug-preview" className="break-all text-xs text-muted-foreground">
              /status/{slug || "your-page"}
              {page?.published && page.slug !== slug ? " (the old link will stop working)" : ""}
            </p>
          </div>
        </div>
        <fieldset className="max-h-56 overflow-auto rounded-md border border-border px-3 pb-3">
          <legend className="px-1 text-sm font-medium">
            Services ({selected.length}/{maxStatusServices})
          </legend>
          {monitors.map(({ id, name }) => (
            <label key={id} className="flex items-start gap-2 py-1 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={selected.includes(id)}
                disabled={!selected.includes(id) && selected.length >= maxStatusServices}
                onChange={(event) => {
                  setMonitorIds(
                    event.target.checked
                      ? [...selected, id]
                      : selected.filter((item) => item !== id),
                  );
                }}
              />
              <span className="min-w-0 break-words">{name}</span>
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={published}
            onChange={(event) => setPublished(event.target.checked)}
          />
          Publish for anyone with the link
        </label>
      </fieldset>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving || (published && !selected.length)}>
          {published ? "Save and publish" : "Save draft"}
        </Button>
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
