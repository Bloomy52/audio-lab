import { useRef } from "react";

/** A browse button plus a drop target, backed by a hidden file input. */
export function FileDropzone({
  buttonLabel,
  hint,
  inputLabel,
  multiple = false,
  disabled = false,
  onFiles,
}: {
  buttonLabel: string;
  hint: string;
  inputLabel: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      className="dropzone"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <button disabled={disabled} onClick={() => input.current?.click()}>
        {buttonLabel}
      </button>
      <p>{hint}</p>
      <input
        ref={input}
        type="file"
        multiple={multiple}
        hidden
        tabIndex={-1}
        aria-label={inputLabel}
        accept="audio/*,.aif,.aiff,.flac,.m4a,.opus"
        onChange={(e) => {
          // Copy before resetting: the FileList empties with the input.
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          onFiles(files);
        }}
      />
    </div>
  );
}
