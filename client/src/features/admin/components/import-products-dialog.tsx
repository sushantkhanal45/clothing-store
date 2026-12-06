"use client";

import { MAX_IMPORT_PRODUCTS, PRODUCT_STATUS_LABELS, locateIssue, readProductSheet, type ImportCategory, type ImportIssue, type ImportProduct, type ImportSheet } from "@clothing-store/shared";
import { AlertCircle, CheckCircle2, Download, FileUp, X } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent, type MouseEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { rs } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { templateWithCategories } from "../lib/import-template";
import { refreshShop } from "../lib/refresh-shop";
import { AdminApiError } from "../services/admin-api";
import { importProducts } from "../services/admin-products";

const TEMPLATE_URL = "/templates/product-import-template.xlsx";
const TEMPLATE_NAME = "product-import-template.xlsx";
const MAX_FILE_BYTES = 10 * 1024 * 1024;

type Stage =
  | { step: "choose"; error?: string }
  | { step: "checking"; fileName: string }
  | { step: "review"; fileName: string; sheet: ImportSheet; ready: ImportProduct[]; failed: ImportProduct[]; error?: string }
  | { step: "importing"; fileName: string; count: number; done: number }
  | { step: "done"; created: ImportProduct[]; failed: ImportProduct[] };

/** CSV bytes → text. Excel's "CSV UTF-8" is UTF-8; its plain "CSV" on Windows is Windows-1252. */
function decode(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

const errorText = (error: unknown, fallback: string) => (error instanceof AdminApiError ? error.message : fallback);
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
const rowsText = (rows: number[]) => (rows.length === 1 ? `row ${rows[0]}` : `rows ${rows[0]}–${rows[rows.length - 1]}`);

/**
 * Downloads the template with this store's categories in its Category drop-down. If that can't
 * be made (an old browser, say), the plain template downloads instead, as the link would.
 */
async function downloadTemplate(event: MouseEvent<HTMLAnchorElement>, categories: ImportCategory[]) {
  event.preventDefault();
  let href = TEMPLATE_URL;
  try {
    const response = await fetch(TEMPLATE_URL);
    if (!response.ok) throw new Error(`The template answered ${response.status}`);
    href = URL.createObjectURL(await templateWithCategories(await response.arrayBuffer(), categories));
  } catch (error) {
    console.error("[import] couldn't add the store's categories to the template:", error);
  }
  const link = Object.assign(document.createElement("a"), { href, download: TEMPLATE_NAME });
  link.click();
  if (href !== TEMPLATE_URL) setTimeout(() => URL.revokeObjectURL(href), 60_000);
}

/**
 * Products per request. Hundreds in one request come near the host's limits on a request's size
 * and time (Vercel: 4.5 MB); in batches each request stays small and quick, and the dialog can
 * show how far the import has got.
 */
const IMPORT_BATCH = 100;

type ImportResults = Awaited<ReturnType<typeof importProducts>>["results"];

/** Sends the products a batch at a time, in order, and hands each batch's results to `onBatch`. */
async function inBatches(products: ImportProduct[], dryRun: boolean, onBatch: (results: ImportResults) => void) {
  for (let start = 0; start < products.length; start += IMPORT_BATCH) {
    const batch = products.slice(start, start + IMPORT_BATCH);
    onBatch((await importProducts({ dryRun, products: batch.map((p) => p.input) })).results);
  }
}

/** Adds the server's answer for each product (by position) to that product's own issues. */
function withServerIssues(products: ImportProduct[], results: { issues: { path: (string | number)[]; message: string }[] }[]) {
  products.forEach((product, i) => {
    for (const issue of results[i]?.issues ?? []) product.issues.push(locateIssue(product, issue.path, issue.message));
  });
}

/**
 * Bulk import from a CSV saved from the template (docs/product-import-template.xlsx).
 * 1. The file is read in the browser and each product checked with the product form's rules.
 * 2. The server checks the rest (Product codes already in the shop) without saving: a dry run.
 * 3. The admin sees every problem by row, then imports the products without problems.
 * Existing products are never changed: their codes are reported as problems.
 */
export function ImportProductsDialog({ categories, onClose, onImported }: { categories: ImportCategory[]; onClose: () => void; onImported: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [stage, setStage] = useState<Stage>({ step: "choose" });
  const [dragging, setDragging] = useState(false);
  const busy = stage.step === "checking" || stage.step === "importing";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function check(file: File) {
    if (/\.(xlsx|xlsm|xls|ods|numbers)$/i.test(file.name)) {
      return setStage({ step: "choose", error: "That's a spreadsheet file. In Excel choose File › Save As › “CSV UTF-8 (Comma delimited)”, then choose the .csv file here." });
    }
    if (file.size > MAX_FILE_BYTES) return setStage({ step: "choose", error: "That file is over 10 MB. Split it into smaller files." });

    setStage({ step: "checking", fileName: file.name });
    try {
      const sheet = readProductSheet(decode(await file.arrayBuffer()), categories);
      // Only products that passed the checks here go to the server, which checks their codes.
      const clean = sheet.products.filter((p) => !p.issues.length);
      const checked: ImportResults = [];
      await inBatches(clean, true, (results) => checked.push(...results));
      withServerIssues(clean, checked);
      const ready = sheet.products.filter((p) => !p.issues.length);
      const failed = sheet.products.filter((p) => p.issues.length);
      setStage({ step: "review", fileName: file.name, sheet, ready, failed });
    } catch (error) {
      setStage({ step: "choose", error: errorText(error, "Couldn't read that file. Check it's a CSV saved from the template.") });
    }
  }

  async function runImport(review: Extract<Stage, { step: "review" }>) {
    const { fileName, ready } = review;
    setStage({ step: "importing", fileName, count: ready.length, done: 0 });
    const results: ImportResults = [];
    try {
      await inBatches(ready, false, (batch) => {
        results.push(...batch);
        setStage({ step: "importing", fileName, count: ready.length, done: results.length });
      });
    } catch (error) {
      if (!results.length) return setStage({ ...review, error: errorText(error, "Couldn't import. Please try again.") });
      // A batch failed after others were saved: those are listed as imported, and the rest as not.
      const message = `Not imported: ${errorText(error, "the connection failed")}. Import the same file again to add these; the products already imported will show as already in your shop.`;
      while (results.length < ready.length) results.push({ status: "failed", issues: [{ path: [], message }] });
    }
    withServerIssues(ready, results);
    const created = ready.filter((_, i) => results[i]?.status === "created");
    const failed = ready.filter((_, i) => results[i]?.status !== "created");
    if (created.length) {
      await refreshShop();
      onImported();
    }
    setStage({ step: "done", created, failed });
  }

  function pick(files: FileList | null) {
    const file = files?.[0];
    if (file) void check(file);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    pick(event.dataTransfer.files);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="import-title"
      onCancel={(event) => busy && event.preventDefault()}
      onClose={onClose}
      className="m-auto max-h-[min(46rem,calc(100dvh-2rem))] w-[min(46rem,calc(100vw-2rem))] overflow-hidden rounded-md bg-background p-0 text-foreground shadow-2xl backdrop:bg-foreground/40"
    >
      <div className="flex max-h-[min(46rem,calc(100dvh-2rem))] flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id="import-title" className="text-base font-bold">
              Import products
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {stage.step === "review" || stage.step === "importing" || stage.step === "checking" ? stage.fileName : "Add many products at once from a spreadsheet."}
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={() => dialogRef.current?.close()} disabled={busy} aria-label="Close" className="-mt-2 -mr-2">
            <X />
          </Button>
        </header>

        <div className="flex-1 overflow-y-auto p-5" aria-busy={busy}>
          {stage.step === "choose" && (
            <div className="grid gap-5">
              <ol className="grid gap-2 text-sm">
                <li className="flex gap-3">
                  <Step n={1} />
                  <span>
                    Fill in the{" "}
                    <a
                      href={TEMPLATE_URL}
                      download={TEMPLATE_NAME}
                      onClick={(event) => void downloadTemplate(event, categories)}
                      className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:text-accent"
                    >
                      Excel template <Download className="size-3.5" />
                    </a>
                    : one row for each colour and size. Its “How to fill” sheet explains every column, and its Category list has this store’s categories.
                  </span>
                </li>
                <li className="flex gap-3">
                  <Step n={2} />
                  <span>In Excel, choose File › Save As › “CSV UTF-8 (Comma delimited)”.</span>
                </li>
                <li className="flex gap-3">
                  <Step n={3} />
                  <span>Choose the CSV file below. You&apos;ll see what will be imported, and any problems, before anything is saved.</span>
                </li>
              </ol>

              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={cn(
                  "grid cursor-pointer place-items-center gap-2 rounded-md border-2 border-dashed px-6 py-10 text-center transition-colors focus-within:border-accent",
                  dragging ? "border-accent bg-accent-soft" : "border-border-strong bg-surface/50 hover:border-foreground",
                )}
              >
                <FileUp className="size-6 text-muted-foreground" />
                <span className="text-sm font-semibold">Choose a CSV file or drop it here</span>
                <span className="text-xs text-muted-foreground">Up to {MAX_IMPORT_PRODUCTS} products per file. Existing products aren&apos;t changed.</span>
                <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => pick(e.target.files)} />
              </label>
              {stage.error && <Alert>{stage.error}</Alert>}
            </div>
          )}

          {(stage.step === "checking" || stage.step === "importing") && (
            <div className="grid place-items-center gap-3 py-16 text-center" role="status">
              <span className="size-8 animate-spin rounded-full border-2 border-border-strong border-t-foreground" />
              <p className="text-sm font-semibold">{stage.step === "checking"
                  ? "Checking the file…"
                  : stage.done
                    ? `Importing… ${stage.done.toLocaleString("en-IN")} of ${plural(stage.count, "product")} done`
                    : `Importing ${plural(stage.count, "product")}…`}</p>
              {stage.step === "importing" && <p className="text-xs text-muted-foreground">Keep this window open until it&apos;s done.</p>}
            </div>
          )}

          {stage.step === "review" && <Review stage={stage} />}

          {stage.step === "done" && (
            <div className="grid gap-5">
              <div className="flex items-start gap-3 rounded-sm bg-success/10 p-4 text-sm">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
                <div>
                  <p className="font-bold">{stage.created.length ? `${plural(stage.created.length, "product")} added` : "No products were added"}</p>
                  {stage.created.length > 0 && <p className="mt-0.5 text-muted-foreground">{statusSummary(stage.created)}</p>}
                </div>
              </div>
              {stage.failed.length > 0 && (
                <Section title={`Not imported (${stage.failed.length})`}>
                  <ProblemList products={stage.failed} />
                </Section>
              )}
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface/50 px-5 py-3.5">
          {stage.step === "review" && (
            <>
              <Button variant="secondary" onClick={() => setStage({ step: "choose" })}>
                Choose another file
              </Button>
              <Button onClick={() => runImport(stage)} disabled={!stage.ready.length}>
                {stage.ready.length ? `Import ${plural(stage.ready.length, "product")}` : "Nothing to import"}
              </Button>
            </>
          )}
          {stage.step === "done" && (
            <>
              <Button variant="secondary" onClick={() => setStage({ step: "choose" })}>
                Import another file
              </Button>
              <Button onClick={() => dialogRef.current?.close()}>Done</Button>
            </>
          )}
          {(stage.step === "choose" || busy) && (
            <Button variant="secondary" onClick={() => dialogRef.current?.close()} disabled={busy}>
              Cancel
            </Button>
          )}
        </footer>
      </div>
    </dialog>
  );
}

function Review({ stage }: { stage: Extract<Stage, { step: "review" }> }) {
  const { sheet, ready, failed } = stage;
  const rowCount = sheet.products.reduce((sum, p) => sum + p.rows.length, 0);
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5", ready.length ? "bg-success/10 text-success" : "bg-surface text-muted-foreground")}>
          <CheckCircle2 className="size-3.5" /> {plural(ready.length, "product")} ready
        </span>
        {failed.length > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-danger/10 px-3 py-1.5 text-danger">
            <AlertCircle className="size-3.5" /> {plural(failed.length, "product")} {failed.length === 1 ? "needs" : "need"} fixing
          </span>
        )}
        <span className="rounded-full bg-surface px-3 py-1.5 text-muted-foreground">{plural(rowCount, "row")} read</span>
      </div>

      {stage.error && <Alert>{stage.error}</Alert>}
      {sheet.issues.length > 0 && (
        <Alert>
          <ul className="grid gap-1">
            {sheet.issues.map((issue, i) => (
              <li key={i}>{issueText(issue)}</li>
            ))}
          </ul>
        </Alert>
      )}
      {sheet.ignoredColumns.length > 0 && (
        <p className="text-xs text-muted-foreground">Columns not in the template are skipped: {sheet.ignoredColumns.join(", ")}.</p>
      )}

      {failed.length > 0 && (
        <Section title={`Needs fixing (${failed.length})`} hint="These aren't imported. Fix them in your file and import it again.">
          <ProblemList products={failed} />
        </Section>
      )}

      {ready.length > 0 && (
        <Section title={`Ready to import (${ready.length})`}>
          <ul className="divide-y divide-border rounded-sm border border-border text-sm">
            {ready.map((p) => (
              <li key={p.code} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-3 py-2">
                <span className="min-w-0">
                  <span className="font-semibold">{p.name}</span> <span className="text-xs text-muted-foreground">{p.code}</span>
                </span>
                <span className="tabular text-xs text-muted-foreground">
                  {rs(p.input.sellingPrice)} · {plural(p.input.colours.length, "colour")} · {plural(p.input.sizes.length, "size")} · {PRODUCT_STATUS_LABELS[p.input.availability].label}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {!sheet.products.length && !sheet.issues.length && <p className="text-sm text-muted-foreground">No products found in this file.</p>}
    </div>
  );
}

function ProblemList({ products }: { products: ImportProduct[] }) {
  return (
    <ul className="grid gap-2">
      {products.map((p) => (
        <li key={p.code} className="rounded-sm border border-danger/30 bg-danger/5 px-3 py-2.5">
          <p className="text-sm">
            <span className="font-semibold">{p.name}</span>{" "}
            <span className="text-xs text-muted-foreground">
              {p.code} · {rowsText(p.rows)}
            </span>
          </p>
          <ul className="mt-1.5 grid gap-1 text-xs">
            {[...p.issues]
              .sort((a, b) => (a.row ?? 0) - (b.row ?? 0))
              .map((issue, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden="true" className="text-danger">•</span>
                  <span>{issueText(issue)}</span>
                </li>
              ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** "Row 6, Stock: Use a whole number, 0 or more." */
function issueText({ row, column, message }: ImportIssue) {
  const where = [row && `Row ${row}`, column].filter(Boolean).join(", ");
  return (
    <>
      {where && <span className="font-semibold">{where}: </span>}
      {message}
    </>
  );
}

function statusSummary(products: ImportProduct[]) {
  const counts = new Map<string, number>();
  for (const p of products) {
    const label = PRODUCT_STATUS_LABELS[p.input.availability].label;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const parts = [...counts].map(([label, n]) => `${n} ${label}`);
  return `${parts.join(", ")}. Active ones are in the shop now; open a product to add or change anything.`;
}

function Step({ n }: { n: number }) {
  return <span className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-2xs font-bold text-background">{n}</span>;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <div>
        <h3 className="text-sm font-bold">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex gap-2.5 rounded-sm border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
