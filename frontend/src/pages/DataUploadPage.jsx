import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  File,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Info,
  RefreshCw,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  activateUploadedDataset,
  deleteUpload,
  fetchUploads,
  resetToSampleDataset,
  uploadFile,
} from '../services/api';

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function FileTypeBadge({ fileType, extension }) {
  const config = {
    csv: {
      label: 'CSV',
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      Icon: FileSpreadsheet,
    },
    excel: {
      label: extension?.toUpperCase().replace('.', '') || 'EXCEL',
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      Icon: FileSpreadsheet,
    },
    word: {
      label: extension?.toUpperCase().replace('.', '') || 'WORD',
      classes: 'bg-blue-50 text-blue-700 border-blue-200',
      Icon: FileText,
    },
    pdf: {
      label: 'PDF',
      classes: 'bg-red-50 text-red-700 border-red-200',
      Icon: FileText,
    },
    document: {
      label: extension ? extension.toUpperCase().replace('.', '') : 'FILE',
      classes: 'bg-slate-100 text-slate-700 border-slate-200',
      Icon: File,
    },
  };

  const entry = config[fileType] || config.document;
  const Icon = entry.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${entry.classes}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {entry.label}
    </span>
  );
}

export default function DataUploadPage({ datasetStatus, onDatasetChanged }) {
  const fileInputRef = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFileName, setSelectedFileName] = useState('');

  const [latestUpload, setLatestUpload] = useState(null);
  const [uploadsHistory, setUploadsHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');

  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetchUploads();
      setUploadsHistory(res.files || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Could not load uploaded files history.',
      });
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    setSelectedFileName(file.name);
    setUploadProgress(35);
    setFeedback(null);

    const progressTimer = setInterval(() => {
      setUploadProgress((prev) => (prev < 85 ? prev + 12 : prev));
    }, 140);

    try {
      const res = await uploadFile(file);
      setUploadProgress(100);
      setLatestUpload(res);
      setFeedback({
        type: 'success',
        text: res.message || `Uploaded '${res.filename}' successfully.`,
      });
      await loadHistory();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || `Failed to upload '${file.name}'.`,
      });
    } finally {
      clearInterval(progressTimer);
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleDelete = async (filename) => {
    setActionLoading(`delete:${filename}`);
    setFeedback(null);
    try {
      await deleteUpload(filename);
      if (latestUpload?.filename === filename) {
        setLatestUpload(null);
      }
      await loadHistory();
      await onDatasetChanged?.();
      setFeedback({
        type: 'success',
        text: `Removed '${filename}' from uploaded files.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || `Failed to remove '${filename}'.`,
      });
    } finally {
      setActionLoading('');
    }
  };

  const handleActivate = async (filename) => {
    setActionLoading(`activate:${filename}`);
    setFeedback(null);
    try {
      const status = await activateUploadedDataset(filename);
      await onDatasetChanged?.();
      setFeedback({
        type: 'success',
        text: `Activated '${status.active_dataset_name}' (${status.row_count} records) across dashboard views.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || `Could not activate '${filename}'.`,
      });
    } finally {
      setActionLoading('');
    }
  };

  const handleResetToSample = async () => {
    setActionLoading('reset');
    setFeedback(null);
    try {
      const status = await resetToSampleDataset();
      await onDatasetChanged?.();
      setFeedback({
        type: 'success',
        text: `Switched back to ${status.source_label}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Could not reset to Sample HR Dataset.',
      });
    } finally {
      setActionLoading('');
    }
  };

  const isSampleActive = datasetStatus?.is_sample ?? true;

  return (
    <div className="space-y-6">
      {/* Active Dataset Status Banner */}
      <div
        className={`flex flex-col justify-between gap-4 rounded-xl border p-4 shadow-xs sm:flex-row sm:items-center ${
          isSampleActive
            ? 'border-emerald-200 bg-emerald-50/60'
            : 'border-blue-200 bg-blue-50/60'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              isSampleActive
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-blue-100 text-blue-700'
            }`}
          >
            <Database className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                {datasetStatus?.source_label || 'Sample HR Dataset — active'}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isSampleActive
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-blue-100 text-blue-800'
                }`}
              >
                {isSampleActive ? 'Default Sample Active' : 'Custom Upload Active'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              {isSampleActive
                ? 'Overview, Early Warning, and Retention Simulator are powered by the built-in synthetic HR dataset (hr_attrition.csv).'
                : 'Dashboard analytics and roster predictions are currently scored from your uploaded dataset. Original sample data remains preserved.'}
            </p>
          </div>
        </div>

        {!isSampleActive && (
          <button
            type="button"
            disabled={actionLoading === 'reset'}
            onClick={handleResetToSample}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {actionLoading === 'reset' ? 'Switching...' : 'Switch Back to Sample Data'}
          </button>
        )}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Drag-and-Drop Upload Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Upload Workforce Data or HR Documents
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Import tabular datasets for instant row/column preview or upload supporting Word, PDF, and policy documents.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <span className="rounded-md bg-slate-100 px-2 py-0.5">.xlsx / .xls</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5">.csv</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5">.docx / .doc</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5">.pdf</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5">Any file</span>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
            isDragging
              ? 'border-blue-500 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <UploadCloud className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-900">
            Drag and drop a file here, or browse from your computer
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Supports Excel spreadsheets, CSV datasets, Word documents, PDFs, or any file up to 25 MB
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,.docx,.doc,.pdf,*/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60"
          >
            <FolderOpen className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Browse Files'}
          </button>

          {uploading && (
            <div className="mt-5 w-full max-w-md space-y-1.5 text-left">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="truncate font-medium">{selectedFileName}</span>
                <span className="tabular-nums">{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Preview / Summary Card after Upload */}
      {latestUpload && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Upload Summary: {latestUpload.filename}
                </h3>
                <FileTypeBadge
                  fileType={latestUpload.file_type}
                  extension={latestUpload.extension}
                />
              </div>
              <p className="text-xs text-slate-500">
                Size: {formatBytes(latestUpload.size_bytes)} · Uploaded{' '}
                {formatDateTime(latestUpload.uploaded_at)}
                {latestUpload.is_tabular && latestUpload.row_count !== null
                  ? ` · ${latestUpload.row_count.toLocaleString()} rows · ${latestUpload.columns.length} columns`
                  : ''}
              </p>
            </div>

            {latestUpload.is_tabular && latestUpload.hr_compatible && (
              <button
                type="button"
                disabled={actionLoading === `activate:${latestUpload.filename}`}
                onClick={() => handleActivate(latestUpload.filename)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                <Database className="h-3.5 w-3.5" />
                {actionLoading === `activate:${latestUpload.filename}`
                  ? 'Activating...'
                  : 'Use as Active Dataset'}
              </button>
            )}
          </div>

          {latestUpload.is_tabular ? (
            latestUpload.parse_note ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  File saved, but preview could not be parsed: {latestUpload.parse_note}
                </span>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div>
                  <span className="text-xs font-medium text-slate-600">
                    Detected Columns ({latestUpload.columns.length})
                  </span>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {latestUpload.columns.map((col) => (
                      <span
                        key={col}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                      >
                        {col}
                      </span>
                    ))}
                  </div>
                </div>

                {!latestUpload.hr_compatible && (
                  <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                    <span>
                      Preview generated! Because this file uses a custom schema rather than AttritionIQ&apos;s HR scoring columns (department, job_role, job_level, monthly_income, overtime, tenure_years), the Sample HR Dataset remains active for ML predictions.
                    </span>
                  </div>
                )}

                {latestUpload.preview_rows.length > 0 && (
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                      Preview (first {latestUpload.preview_rows.length} rows)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                        <thead className="bg-slate-50/70 font-semibold text-slate-600">
                          <tr>
                            {latestUpload.columns.map((col) => (
                              <th key={col} className="px-3 py-2 whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {latestUpload.preview_rows.map((row, rowIdx) => (
                            <tr key={rowIdx} className="hover:bg-slate-50">
                              {latestUpload.columns.map((col) => (
                                <td
                                  key={col}
                                  className="max-w-[200px] truncate px-3 py-2 whitespace-nowrap text-slate-700"
                                >
                                  {row[col] === null || row[col] === undefined
                                    ? '—'
                                    : String(row[col])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-medium text-slate-800">
                  Document stored safely in workspace uploads.
                </p>
                <p className="mt-0.5">
                  Non-tabular documents (Word, PDF, or general files) are cataloged in your Uploaded Files History below without altering the active HR prediction dataset.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Uploaded Files History */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Uploaded Files History
            </h3>
            <p className="text-xs text-slate-500">
              Manage previously uploaded spreadsheets, CSV datasets, and HR documents
            </p>
          </div>
          <button
            type="button"
            onClick={loadHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {historyLoading ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Loading uploaded files...
          </div>
        ) : uploadsHistory.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 py-10 text-center text-xs text-slate-500">
            No files uploaded yet. Upload an Excel, CSV, Word, PDF, or other file above to see it here.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5">File Name</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Size</th>
                  <th className="px-3 py-2.5">Details</th>
                  <th className="px-3 py-2.5">Uploaded</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {uploadsHistory.map((item) => {
                  const isCurrentlyActive =
                    !isSampleActive &&
                    datasetStatus?.active_dataset_name === item.filename;
                  return (
                    <tr key={item.filename} className="hover:bg-slate-50">
                      <td className="px-3 py-3 font-medium whitespace-nowrap text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{item.filename}</span>
                          {isCurrentlyActive && (
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                              Active
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <FileTypeBadge
                          fileType={item.file_type}
                          extension={item.extension}
                        />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-600 tabular-nums">
                        {formatBytes(item.size_bytes)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                        {item.is_tabular && item.row_count !== null
                          ? `${item.row_count.toLocaleString()} rows · ${item.columns.length} cols`
                          : 'Document file'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-500">
                        {formatDateTime(item.uploaded_at)}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {item.hr_compatible && !isCurrentlyActive && (
                            <button
                              type="button"
                              disabled={actionLoading === `activate:${item.filename}`}
                              onClick={() => handleActivate(item.filename)}
                              className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                            >
                              Activate
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={actionLoading === `delete:${item.filename}`}
                            onClick={() => handleDelete(item.filename)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
