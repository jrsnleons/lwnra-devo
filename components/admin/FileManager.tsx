"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Download,
  Eye,
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  Folder,
  FolderPlus,
  Loader2,
  Pencil,
  RefreshCw,
  ScanSearch,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { btn, EmptyState, field, hint, label as labelClass, Tag } from './ui';
import { ALLOWED_EXTENSIONS, MAX_UPLOAD_BYTES, baseName, extensionOf, validateFileKey, validateFolder } from '@/lib/services/r2Keys';

type Toast = (msg: string, type: 'success' | 'error' | 'info') => void;

interface Reference {
  kind: string;
  label: string;
}

interface Entry {
  key: string;
  sizeBytes: number;
  lastModified: string | null;
  kind: 'audio' | 'image' | 'text' | 'other';
  references: Reference[];
}

type Dialog =
  | { type: 'preview'; file: Entry }
  | { type: 'rename'; file: Entry }
  | { type: 'delete'; files: Entry[] }
  | { type: 'replace'; items: { upload: File; name: string; existing: Entry | null }[] }
  | { type: 'folder' }
  | { type: 'unused' }
  | null;

const objectUrl = (key: string, download = false) =>
  `/api/admin/storage/object?key=${encodeURIComponent(key)}${download ? '&download=1' : ''}`;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const formatWhen = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }) : '';

function KindIcon({ kind }: { kind: Entry['kind'] }) {
  const props = { size: 17, 'aria-hidden': true, className: 'flex-none text-ink-2' } as const;
  if (kind === 'audio') return <FileAudio {...props} />;
  if (kind === 'image') return <FileImage {...props} />;
  if (kind === 'text') return <FileText {...props} />;
  return <FileIcon {...props} />;
}

/** A native <dialog>: focus is trapped, Escape closes, and the page behind is inert. */
function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={e => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby="fm-dialog-title"
      className={`m-auto w-[calc(100%-32px)] rounded-lg border border-rule bg-surface p-0 text-ink shadow-[0_16px_48px_rgba(0,0,0,0.18)] backdrop:bg-black/40 ${wide ? 'max-w-2xl' : 'max-w-md'}`}
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id="fm-dialog-title" className="text-[16px] font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={btn('ghost', 'sm', '-mr-2 -mt-1 !px-2')}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function InUseWarning({ files, action }: { files: Entry[]; action: string }) {
  const used = files.filter(f => f.references.length > 0);
  if (used.length === 0) return null;
  const labels = [...new Set(used.flatMap(f => f.references.map(r => r.label)))];
  return (
    <div role="alert" className="flex gap-3 rounded-md border border-[#e6c9ad] bg-attn-wash p-3 text-[14px] text-attn">
      <AlertTriangle size={18} aria-hidden="true" className="mt-0.5 flex-none" />
      <div className="flex flex-col gap-1.5">
        <p className="font-semibold">
          {used.length === 1 ? 'A devotional or voice uses this file.' : `${used.length} of these files are in use.`}
        </p>
        <p>{action}</p>
        <ul className="m-0 list-disc pl-5">
          {labels.slice(0, 5).map(l => <li key={l}>{l}</li>)}
          {labels.length > 5 && <li>and {labels.length - 5} more</li>}
        </ul>
      </div>
    </div>
  );
}

export default function FileManager({ onToast }: { onToast: Toast }) {
  const [prefix, setPrefix] = useState('');
  const [folders, setFolders] = useState<string[]>([]);
  const [files, setFiles] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<Dialog>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<Entry | null>(null);

  const load = useCallback(
    async (path: string) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/storage?prefix=${encodeURIComponent(path)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load the files.');
        setPrefix(path);
        setFolders(data.folders);
        setFiles(data.files);
        setSelected(new Set());
      } catch (e) {
        onToast(e instanceof Error ? e.message : 'Could not load the files.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [onToast]
  );

  useEffect(() => {
    load('');
  }, [load]);

  const crumbs = useMemo(() => {
    const parts = prefix.split('/').filter(Boolean);
    return parts.map((name, i) => ({ name, path: parts.slice(0, i + 1).join('/') + '/' }));
  }, [prefix]);

  const allSelected = files.length > 0 && selected.size === files.length;
  const toggle = (key: string) =>
    setSelected(prev => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  // ── Actions ──
  const sendUpload = async (file: File, name: string, overwrite: boolean) => {
    const body = new FormData();
    body.set('file', file);
    body.set('folder', prefix);
    body.set('name', name);
    if (overwrite) body.set('overwrite', '1');
    const res = await fetch('/api/admin/storage/upload', { method: 'POST', body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Could not upload ${name}.`);
  };

  const uploadMany = async (items: { upload: File; name: string }[], overwrite: boolean) => {
    setBusy(true);
    let done = 0;
    for (const item of items) {
      try {
        await sendUpload(item.upload, item.name, overwrite);
        done++;
      } catch (e) {
        onToast(e instanceof Error ? e.message : 'Upload failed.', 'error');
      }
    }
    setBusy(false);
    if (done > 0) onToast(done === 1 ? 'Uploaded 1 file.' : `Uploaded ${done} files.`, 'success');
    await load(prefix);
  };

  const onPick = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return;
    const items = [...picked].map(f => ({ upload: f, name: f.name, existing: files.find(x => baseName(x.key) === f.name) ?? null }));
    const problem = items
      .map(i => (i.upload.size > MAX_UPLOAD_BYTES ? `${i.name} is over ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.` : validateFileKey(`${prefix}${i.name}`)))
      .find(Boolean);
    if (problem) {
      onToast(problem, 'error');
      return;
    }
    if (items.some(i => i.existing)) setDialog({ type: 'replace', items });
    else void uploadMany(items, false);
  };

  const onPickReplacement = (picked: FileList | null) => {
    const target = replaceTarget.current;
    const upload = picked?.[0];
    if (!target || !upload) return;
    if (extensionOf(upload.name) !== extensionOf(target.key)) {
      onToast(`Choose a .${extensionOf(target.key)} file to replace ${baseName(target.key)}.`, 'error');
      return;
    }
    if (upload.size > MAX_UPLOAD_BYTES) {
      onToast(`Files can be up to ${MAX_UPLOAD_BYTES / 1024 / 1024} MB here.`, 'error');
      return;
    }
    setDialog({ type: 'replace', items: [{ upload, name: baseName(target.key), existing: target }] });
  };

  const rename = async (file: Entry, to: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/storage/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: file.key, to }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not rename the file.');
      onToast('Renamed.', 'success');
      setDialog(null);
      await load(prefix);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Could not rename the file.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (list: Entry[]) => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/storage/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keys: list.map(f => f.key), force: list.some(f => f.references.length > 0) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not delete.');
      onToast(list.length === 1 ? 'File deleted.' : `${list.length} files deleted.`, 'success');
      setDialog(null);
      await load(prefix);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Could not delete.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const iconBtn = btn('ghost', 'sm', '!h-9 !w-9 !px-0');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Folder" className="flex min-w-0 flex-wrap items-center gap-0.5 text-[14px]">
          <button type="button" onClick={() => load('')} className={btn('ghost', 'sm', prefix === '' ? '!text-ink font-semibold' : '')} aria-current={prefix === '' ? 'page' : undefined}>
            All files
          </button>
          {crumbs.map((c, i) => (
            <React.Fragment key={c.path}>
              <ChevronRight size={14} aria-hidden="true" className="text-ink-2" />
              <button type="button" onClick={() => load(c.path)} className={btn('ghost', 'sm', i === crumbs.length - 1 ? '!text-ink font-semibold' : '')} aria-current={i === crumbs.length - 1 ? 'page' : undefined}>
                {c.name}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={btn('default', 'sm')} onClick={() => load(prefix)} disabled={loading}>
            <RefreshCw size={14} aria-hidden="true" className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button type="button" className={btn('default', 'sm')} onClick={() => setDialog({ type: 'unused' })}>
            <ScanSearch size={14} aria-hidden="true" /> Find unused
          </button>
          <button type="button" className={btn('default', 'sm')} onClick={() => setDialog({ type: 'folder' })}>
            <FolderPlus size={14} aria-hidden="true" /> New folder
          </button>
          <button type="button" className={btn('primary', 'sm')} onClick={() => uploadRef.current?.click()} disabled={busy}>
            {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Upload size={14} aria-hidden="true" />} Upload
          </button>
          <input ref={uploadRef} type="file" multiple hidden accept={ALLOWED_EXTENSIONS.map(e => `.${e}`).join(',')} onChange={e => { onPick(e.target.files); e.target.value = ''; }} />
          <input ref={replaceRef} type="file" hidden onChange={e => { onPickReplacement(e.target.files); e.target.value = ''; }} />
        </div>
      </div>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rule-2 bg-neutral-wash px-3 py-2 text-[14px]" role="status">
          <span>{selected.size} selected</span>
          <div className="flex gap-2">
            <button type="button" className={btn('ghost', 'sm')} onClick={() => setSelected(new Set())}>Clear</button>
            <button type="button" className={btn('danger', 'sm')} onClick={() => setDialog({ type: 'delete', files: files.filter(f => selected.has(f.key)) })}>
              <Trash2 size={14} aria-hidden="true" /> Delete
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-rule bg-surface">
        {loading && files.length === 0 && folders.length === 0 ? (
          <p className="flex items-center gap-2 p-6 text-[14px] text-ink-2"><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Loading files…</p>
        ) : folders.length === 0 && files.length === 0 ? (
          <div className="p-4"><EmptyState title="This folder is empty">Upload a file to start filling it. Narration files are made automatically in the audio folder.</EmptyState></div>
        ) : (
          <table className="w-full min-w-[560px] border-collapse text-[14px]">
            <caption className="sr-only">Files in {prefix || 'the bucket'}</caption>
            <thead>
              <tr className="border-b border-rule text-left text-[13px] text-ink-2">
                <th scope="col" className="w-10 px-3 py-2.5">
                  <input
                    type="checkbox"
                    aria-label="Select all files"
                    checked={allSelected}
                    disabled={files.length === 0}
                    onChange={() => setSelected(allSelected ? new Set() : new Set(files.map(f => f.key)))}
                    className="h-4 w-4 accent-[#2b2620]"
                  />
                </th>
                <th scope="col" className="px-2 py-2.5 font-medium">Name</th>
                <th scope="col" className="px-2 py-2.5 text-right font-medium">Size</th>
                <th scope="col" className="hidden px-2 py-2.5 font-medium md:table-cell">Modified</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {folders.map(f => (
                <tr key={f} className="border-b border-rule last:border-0 hover:bg-neutral-wash/50">
                  <td />
                  <td colSpan={4} className="px-2 py-1">
                    <button type="button" onClick={() => load(f)} className="flex min-h-10 w-full items-center gap-2.5 text-left font-medium text-ink hover:underline hover:underline-offset-4">
                      <Folder size={17} aria-hidden="true" className="flex-none text-gold-ink" /> {f.slice(prefix.length).replace(/\/$/, '')}
                    </button>
                  </td>
                </tr>
              ))}
              {files.map(f => {
                const name = baseName(f.key);
                return (
                  <tr key={f.key} className="border-b border-rule last:border-0 hover:bg-neutral-wash/50">
                    <td className="px-3 py-2">
                      <input type="checkbox" aria-label={`Select ${name}`} checked={selected.has(f.key)} onChange={() => toggle(f.key)} className="h-4 w-4 accent-[#2b2620]" />
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                        <KindIcon kind={f.kind} />
                        <button type="button" onClick={() => setDialog({ type: 'preview', file: f })} className="max-w-[28ch] truncate text-left text-ink hover:underline hover:underline-offset-4 sm:max-w-[40ch]" title={f.key}>
                          {name}
                        </button>
                        {f.references.length > 0 && <Tag tone="gold">In use</Tag>}
                      </div>
                    </td>
                    <td className="tnum whitespace-nowrap px-2 py-2 text-right text-ink-2">{formatSize(f.sizeBytes)}</td>
                    <td className="hidden whitespace-nowrap px-2 py-2 text-ink-2 md:table-cell">{formatWhen(f.lastModified)}</td>
                    <td className="px-3 py-1">
                      <div className="flex justify-end">
                        <button type="button" className={iconBtn} aria-label={`Preview ${name}`} title="Preview" onClick={() => setDialog({ type: 'preview', file: f })}><Eye size={16} aria-hidden="true" /></button>
                        <a className={iconBtn} aria-label={`Download ${name}`} title="Download" href={objectUrl(f.key, true)}><Download size={16} aria-hidden="true" /></a>
                        <button type="button" className={iconBtn} aria-label={`Replace ${name} with a new file`} title="Replace contents" onClick={() => { replaceTarget.current = f; replaceRef.current?.click(); }}><Upload size={16} aria-hidden="true" /></button>
                        <button type="button" className={iconBtn} aria-label={`Rename ${name}`} title="Rename or move" onClick={() => setDialog({ type: 'rename', file: f })}><Pencil size={16} aria-hidden="true" /></button>
                        <button type="button" className={iconBtn} aria-label={`Delete ${name}`} title="Delete" onClick={() => setDialog({ type: 'delete', files: [f] })}><Trash2 size={16} aria-hidden="true" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className={hint}>Files up to {MAX_UPLOAD_BYTES / 1024 / 1024} MB. Allowed types: {ALLOWED_EXTENSIONS.map(e => `.${e}`).join(' ')}. Narration is stored under audio/, one folder per devotional.</p>

      {dialog?.type === 'preview' && <PreviewDialog file={dialog.file} onClose={() => setDialog(null)} />}

      {dialog?.type === 'rename' && (
        <RenameDialog file={dialog.file} busy={busy} onClose={() => setDialog(null)} onSubmit={to => rename(dialog.file, to)} />
      )}

      {dialog?.type === 'folder' && (
        <FolderDialog
          prefix={prefix}
          onClose={() => setDialog(null)}
          onSubmit={path => {
            setDialog(null);
            setPrefix(path);
            setFolders([]);
            setFiles([]);
            setSelected(new Set());
            onToast('Folder ready. It appears in the list once you upload a file into it.', 'info');
          }}
        />
      )}

      {dialog?.type === 'unused' && (
        <UnusedDialog
          onClose={() => setDialog(null)}
          onDeleted={async n => {
            onToast(n === 1 ? 'Deleted 1 unused file.' : `Deleted ${n} unused files.`, 'success');
            await load(prefix);
          }}
          onError={msg => onToast(msg, 'error')}
        />
      )}

      {dialog?.type === 'delete' && (
        <Modal title={dialog.files.length === 1 ? `Delete ${baseName(dialog.files[0].key)}?` : `Delete ${dialog.files.length} files?`} onClose={() => setDialog(null)}>
          <InUseWarning
            files={dialog.files}
            action="Deleting also removes the narration that uses it, so those parts won’t play until the audio is generated again."
          />
          <ul className="m-0 max-h-40 list-none overflow-y-auto p-0 text-[14px] text-ink-2">
            {dialog.files.slice(0, 8).map(f => <li key={f.key} className="truncate">{f.key}</li>)}
            {dialog.files.length > 8 && <li>and {dialog.files.length - 8} more</li>}
          </ul>
          <p className="text-[14px] text-ink-2">This can’t be undone.</p>
          <div className="flex justify-end gap-2">
            <button type="button" className={btn('default')} onClick={() => setDialog(null)}>Cancel</button>
            <button type="button" className={btn('danger')} disabled={busy} onClick={() => remove(dialog.files)}>
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
              {dialog.files.some(f => f.references.length > 0) ? 'Delete anyway' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}

      {dialog?.type === 'replace' && (
        <Modal title={dialog.items.length === 1 ? `Replace ${dialog.items[0].name}?` : `Replace ${dialog.items.length} files?`} onClose={() => setDialog(null)}>
          <InUseWarning
            files={dialog.items.flatMap(i => (i.existing ? [i.existing] : []))}
            action="The new file takes its place, but the read-along timing stays as it was. If the audio is different, regenerate the devotional’s narration instead."
          />
          <p className="text-[14px] text-ink-2">
            {dialog.items.length === 1 ? 'A file with this name already exists here.' : 'These names already exist or are new:'} The old contents will be overwritten.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" className={btn('default')} onClick={() => setDialog(null)}>Cancel</button>
            <button
              type="button"
              className={btn('primary')}
              disabled={busy}
              onClick={async () => {
                const items = dialog.items;
                setDialog(null);
                await uploadMany(items, true);
              }}
            >
              Replace
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PreviewDialog({ file, onClose }: { file: Entry; onClose: () => void }) {
  const [text, setText] = useState<string | null>(null);
  const name = baseName(file.key);
  useEffect(() => {
    if (file.kind !== 'text') return;
    let live = true;
    fetch(objectUrl(file.key))
      .then(r => r.text())
      .then(t => live && setText(t.slice(0, 20000)))
      .catch(() => live && setText('Could not load the preview.'));
    return () => {
      live = false;
    };
  }, [file]);
  return (
    <Modal title={name} onClose={onClose} wide>
      <p className="tnum -mt-2 break-all text-[13px] text-ink-2">{file.key} · {formatSize(file.sizeBytes)}</p>
      {file.kind === 'audio' && <audio controls preload="metadata" src={objectUrl(file.key)} className="w-full" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {file.kind === 'image' && <img src={objectUrl(file.key)} alt={name} className="max-h-[60vh] w-full rounded-md border border-rule bg-neutral-wash object-contain" />}
      {file.kind === 'text' && <pre className="m-0 max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-md border border-rule bg-neutral-wash p-3 text-[13px]">{text ?? 'Loading…'}</pre>}
      {file.kind === 'other' && <p className="text-[14px] text-ink-2">No preview for this type of file.</p>}
      {file.references.length > 0 && (
        <div>
          <p className="text-[13px] font-semibold">Used by</p>
          <ul className="m-0 list-disc pl-5 text-[14px] text-ink-2">
            {file.references.slice(0, 5).map(r => <li key={r.label}>{r.label}</li>)}
            {file.references.length > 5 && <li>and {file.references.length - 5} more</li>}
          </ul>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <a className={btn('default')} href={objectUrl(file.key, true)}><Download size={15} aria-hidden="true" /> Download</a>
        <button type="button" className={btn('primary')} onClick={onClose}>Done</button>
      </div>
    </Modal>
  );
}

function RenameDialog({ file, busy, onClose, onSubmit }: { file: Entry; busy: boolean; onClose: () => void; onSubmit: (to: string) => void }) {
  const [value, setValue] = useState(file.key);
  const error = value === file.key ? null : validateFileKey(value);
  const inUse = file.references.length > 0;
  return (
    <Modal title={`Rename ${baseName(file.key)}`} onClose={onClose}>
      {inUse ? (
        <>
          <InUseWarning files={[file]} action="Renaming would break the link it’s stored under, so it can’t be renamed. Upload a replacement with the same name, or delete it." />
          <div className="flex justify-end"><button type="button" className={btn('primary')} onClick={onClose}>OK</button></div>
        </>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={e => {
            e.preventDefault();
            if (!error && value !== file.key) onSubmit(value);
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="fm-rename" className={labelClass}>Path</label>
            <input id="fm-rename" value={value} onChange={e => setValue(e.target.value)} className={field} autoFocus spellCheck={false} aria-invalid={!!error} aria-describedby="fm-rename-hint" />
            <p id="fm-rename-hint" className={error ? 'text-[13px] text-bad' : hint}>{error ?? 'Change the folder part to move the file.'}</p>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className={btn('default')} onClick={onClose}>Cancel</button>
            <button type="submit" className={btn('primary')} disabled={busy || !!error || value === file.key}>
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} Rename
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function FolderDialog({ prefix, onClose, onSubmit }: { prefix: string; onClose: () => void; onSubmit: (path: string) => void }) {
  const [name, setName] = useState('');
  const path = `${prefix}${name.trim()}/`;
  const error = name.trim() ? validateFolder(path) : null;
  return (
    <Modal title="New folder" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={e => {
          e.preventDefault();
          if (name.trim() && !error) onSubmit(path);
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fm-folder" className={labelClass}>Folder name</label>
          <input id="fm-folder" value={name} onChange={e => setName(e.target.value)} className={field} autoFocus spellCheck={false} aria-invalid={!!error} aria-describedby="fm-folder-hint" />
          <p id="fm-folder-hint" className={error ? 'text-[13px] text-bad' : hint}>{error ?? `Created inside ${prefix || 'the top level'}. Storage folders exist once they hold a file.`}</p>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className={btn('default')} onClick={onClose}>Cancel</button>
          <button type="submit" className={btn('primary')} disabled={!name.trim() || !!error}>Open folder</button>
        </div>
      </form>
    </Modal>
  );
}

const DELETE_BATCH = 200;

/** Scans the whole bucket for files no devotional or voice uses and lets the admin clear them out. */
function UnusedDialog({ onClose, onDeleted, onError }: { onClose: () => void; onDeleted: (count: number) => Promise<void>; onError: (msg: string) => void }) {
  const [state, setState] = useState<{ files: Entry[]; scanned: number } | 'loading' | 'failed'>('loading');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let live = true;
    fetch('/api/admin/storage/unused')
      .then(async res => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not scan the files.');
        if (!live) return;
        setState({ files: data.files, scanned: data.scanned });
        // Narration the app generated is safe to select; anything else was put there by hand.
        setPicked(new Set((data.files as Entry[]).filter(f => f.key.startsWith('audio/')).map(f => f.key)));
      })
      .catch(e => {
        if (!live) return;
        setState('failed');
        onError(e instanceof Error ? e.message : 'Could not scan the files.');
      });
    return () => {
      live = false;
    };
    // The scan runs once, when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const files = typeof state === 'object' ? state.files : [];
  const chosen = files.filter(f => picked.has(f.key));
  const chosenBytes = chosen.reduce((n, f) => n + f.sizeBytes, 0);
  const toggle = (key: string) =>
    setPicked(prev => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const remove = async () => {
    setDeleting(true);
    let done = 0;
    try {
      for (let i = 0; i < chosen.length; i += DELETE_BATCH) {
        const keys = chosen.slice(i, i + DELETE_BATCH).map(f => f.key);
        const res = await fetch('/api/admin/storage/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          // No force: if a file became used since the scan, the server refuses to delete it.
          body: JSON.stringify({ keys }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.code === 'IN_USE' ? 'A file was put to use since the scan. Scan again.' : data.error || 'Could not delete.');
        done += keys.length;
      }
      onClose();
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Could not delete.');
    } finally {
      setDeleting(false);
      if (done > 0) await onDeleted(done);
    }
  };

  return (
    <Modal title="Unused files" onClose={onClose} wide>
      {state === 'loading' && (
        <p className="flex items-center gap-2 text-[14px] text-ink-2"><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Checking every file against the devotionals and voices…</p>
      )}
      {state === 'failed' && <p className="text-[14px] text-ink-2">The scan didn’t finish. Close this and try again.</p>}
      {typeof state === 'object' && (
        files.length === 0 ? (
          <p className="text-[14px] text-ink-2">Every one of the {state.scanned} files is in use, or was added in the last few minutes.</p>
        ) : (
          <>
            <p className="text-[14px] text-ink-2">
              {files.length} of {state.scanned} files aren’t used by any devotional or voice ({formatSize(files.reduce((n, f) => n + f.sizeBytes, 0))}). Narration is ticked; files added by hand are left for you to choose.
            </p>
            <ul className="m-0 max-h-[40vh] list-none divide-y divide-rule overflow-y-auto rounded-md border border-rule p-0 text-[14px]">
              {files.map(f => (
                <li key={f.key}>
                  <label className="flex min-h-10 cursor-pointer items-center gap-3 px-3 py-1.5 hover:bg-neutral-wash/50">
                    <input type="checkbox" checked={picked.has(f.key)} onChange={() => toggle(f.key)} className="h-4 w-4 flex-none accent-[#2b2620]" />
                    <KindIcon kind={f.kind} />
                    <span className="min-w-0 flex-1 break-all">{f.key}</span>
                    <span className="tnum flex-none text-ink-2">{formatSize(f.sizeBytes)}</span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="text-[14px] text-ink-2">Deleting can’t be undone.</p>
          </>
        )
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className={btn('default')} onClick={onClose}>{files.length > 0 ? 'Cancel' : 'Done'}</button>
        {files.length > 0 && (
          <button type="button" className={btn('danger')} disabled={deleting || chosen.length === 0} onClick={remove}>
            {deleting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {chosen.length === 0 ? 'Delete' : `Delete ${chosen.length} (${formatSize(chosenBytes)})`}
          </button>
        )}
      </div>
    </Modal>
  );
}
