"use client";

import Link from "next/link";
import { useState } from "react";

interface PreviewResult {
  fileName: string;
  headers: string[];
  expectedFields: string[];
  totalRows: number;
  validCount: number;
  errorCount: number;
  errors: Array<{ rowNumber: number; message: string }>;
}

interface JobStatus {
  id: string;
  status: string;
  totalRows: number;
  importedRows: number;
  failedRows: number;
}

export function ImportCustomersClient() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [skipInvalidRows, setSkipInvalidRows] = useState(false);
  const [job, setJob] = useState<JobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    setJob(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("action", "preview");

      const res = await fetch("/api/customers/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Preview failed");
        return;
      }
      setPreview(data);
    } catch {
      setError("Network error while previewing file.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCommit() {
    if (!file) return;
    setBusy(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("action", "commit");
      fd.append("skipInvalidRows", String(skipInvalidRows));

      const res = await fetch("/api/customers/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Import failed");
        return;
      }
      setJob(data.job);
    } catch {
      setError("Network error while queueing import.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Import customers
          </h2>
          <p className="text-sm text-slate-600">
            Upload a CSV or XLSX file (max 5 MB). Download a template to match
            the expected columns.
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <a
            href="/api/customers/import/template?format=csv"
            download="customers-template.csv"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
          >
            CSV template
          </a>
          <a
            href="/api/customers/import/template?format=xlsx"
            download="customers-template.xlsx"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
          >
            XLSX template
          </a>
          <Link
            href="/customers"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
          >
            Back to customers
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handlePreview}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <input
          type="file"
          accept=".csv,.xlsx"
          required
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setPreview(null);
            setJob(null);
          }}
          className="block text-sm text-slate-700"
        />
        <button
          type="submit"
          disabled={!file || busy}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {busy ? "Validating..." : "Preview & validate"}
        </button>
      </form>

      {preview && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm">
              <p className="font-semibold text-slate-900">
                Validation summary for {preview.fileName}
              </p>
              <p className="text-slate-600">
                Total rows: {preview.totalRows} · Valid: {preview.validCount} ·
                Errors: {preview.errorCount}
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={skipInvalidRows}
                onChange={(e) => setSkipInvalidRows(e.target.checked)}
              />
              Skip invalid rows and import valid ones
            </label>
          </div>

          {preview.errors.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {preview.errors.map((err, i) => (
                <div key={i}>
                  Row {err.rowNumber}: {err.message}
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={busy || (preview.errorCount > 0 && !skipInvalidRows)}
            onClick={handleCommit}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Queue import job
          </button>
        </div>
      )}

      {job && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <p className="font-semibold">Import job queued: {job.id}</p>
          <p className="mt-1 text-xs">
            Status: {job.status} · Total rows: {job.totalRows}
          </p>
          <a
            href={`/api/customers/import/${job.id}/errors`}
            className="mt-2 inline-block text-xs font-medium underline"
          >
            Download error report CSV
          </a>
        </div>
      )}
    </div>
  );
}
