"use client";

/** Drag-and-drop / click-to-select file picker for .csv / .json / .sqlite. */

import { useRef, useState } from "react";

export interface FileDropzoneProps {
  onFile: (file: File) => void;
  disabled?: boolean;
}

const ACCEPT = ".csv,.tsv,.json,.sqlite,.sqlite3,.db,.db3";

export default function FileDropzone({ onFile, disabled }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const pick = (files: FileList | null) => {
    if (disabled) return;
    const f = files?.[0];
    if (f) onFile(f);
  };

  return (
    <div
      onClick={() => !disabled && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        pick(e.dataTransfer.files);
      }}
      style={{
        border: `2px dashed ${dragging ? "var(--accent)" : "var(--panel-border)"}`,
        borderRadius: 12,
        background: dragging ? "rgba(0,166,214,0.05)" : "var(--panel)",
        padding: "48px 24px",
        textAlign: "center",
        cursor: disabled ? "default" : "pointer",
        transition: "border-color .15s, background .15s",
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => pick(e.target.files)}
      />
      <div style={{ fontSize: 16, fontWeight: 600, color: "var(--text)" }}>
        {disabled ? "Parsing…" : "Drop a data file here, or click to browse"}
      </div>
      <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 8 }}>
        Supports CSV, JSON, and SQLite — including WebIQ recorder databases.
      </div>
    </div>
  );
}
