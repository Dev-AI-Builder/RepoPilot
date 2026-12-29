import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { TemplateItem } from '../../types/analysis';
import { triggerFileDownload } from '../../features/export/exporters';

interface TemplateModalProps {
  template: TemplateItem | null;
  onClose: () => void;
}

export function TemplateModal({ template, onClose }: TemplateModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (template && !dialog.open) {
      setCopied(false);
      dialog.showModal();
    } else if (!template && dialog.open) {
      dialog.close();
    }
  }, [template]);

  // Light-dismiss fallback for browsers without native closedby support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleCopy = async () => {
    if (!template) return;
    try {
      await navigator.clipboard.writeText(template.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: ignore if clipboard API denied
    }
  };

  const handleDownload = () => {
    if (!template) return;
    const basename = template.filename.split('/').pop() ?? template.filename;
    const mime = basename.endsWith('.yml')
      ? 'text/yaml;charset=utf-8'
      : 'text/markdown;charset=utf-8';
    triggerFileDownload(template.content, basename, mime);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="rp-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      {template ? (
        <div className="flex max-h-[calc(100vh-3rem)] flex-col">
          <div
            className="flex items-start justify-between gap-4 border-b px-6 py-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <h1
                id={titleId}
                className="text-lg font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {template.title}
              </h1>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                {template.description}{' '}
                <code
                  className="rounded px-1.5 py-0.5 text-xs"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--accent)' }}
                >
                  {template.filename}
                </code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-lg p-2 transition hover:opacity-80"
              style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-elevated)' }}
              aria-label="Close template preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-auto p-6">
            <pre
              className="overflow-x-auto rounded-lg border p-4 text-xs leading-relaxed sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-code)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <code>{template.content}</code>
            </pre>
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              RepoPilot never edits your repository automatically. Copy and review before
              committing.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="rounded-lg border px-3.5 py-2 text-sm font-medium transition hover:opacity-80"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-secondary)',
                }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition hover:opacity-80"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download
              </button>
              <button
                type="button"
                autoFocus
                onClick={handleCopy}
                className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy template'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
