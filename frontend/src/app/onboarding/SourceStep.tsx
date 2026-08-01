"use client";

import { useRef, useState } from "react";

import { Alert } from "#@/components/ui/Alert/Alert";
import { Button } from "#@/components/ui/Button/Button";
import { FormField } from "#@/components/ui/FormField/FormField";
import { Select } from "#@/components/ui/Select/Select";

import styles from "./SourceStep.module.css";

type Mode = "template" | "upload";

const ACCEPTED_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

export interface SourceStepProps {
  restaurantTypes: string[];
  restaurantTypesError: string | null;
  onGenerateFromType: (restaurantType: string) => void;
  onUploadFile: (file: File) => void;
  submitting: boolean;
  formError: string | null;
}

export function SourceStep({
  restaurantTypes,
  restaurantTypesError,
  onGenerateFromType,
  onUploadFile,
  submitting,
  formError,
}: SourceStepProps) {
  const [mode, setMode] = useState<Mode>("template");
  // Empty string means "no explicit user choice yet" — restaurantTypes
  // arrives asynchronously (fetched by the parent), so a plain
  // `useState(restaurantTypes[0])` initializer would freeze on "" forever
  // since it only runs on first mount, before the fetch resolves. Falling
  // back to `restaurantTypes[0]` at render time instead keeps this in sync
  // once the list loads, while still respecting an explicit user pick.
  const [selectedType, setSelectedType] = useState<string>("");
  const effectiveType = selectedType || (restaurantTypes[0] ?? "");
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const options = restaurantTypes.map((type) => ({
    value: type,
    label: type,
  }));

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    setFile(selected ?? null);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const dropped = event.dataTransfer.files?.[0];
    if (dropped && ACCEPTED_FILE_TYPES.includes(dropped.type)) {
      setFile(dropped);
    }
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h1 className={styles.title}>Let&apos;s build your first menu</h1>
        <p className={styles.subtitle}>
          Generate a starter menu from your restaurant type, or upload an
          existing menu and we&apos;ll extract it for you.
        </p>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Menu source">
        <Button
          type="button"
          size="sm"
          variant="segment"
          active={mode === "template"}
          role="tab"
          aria-selected={mode === "template"}
          onClick={() => setMode("template")}
          disabled={submitting}
        >
          Choose template
        </Button>
        <Button
          type="button"
          size="sm"
          variant="segment"
          active={mode === "upload"}
          role="tab"
          aria-selected={mode === "upload"}
          onClick={() => setMode("upload")}
          disabled={submitting}
        >
          Upload menu
        </Button>
      </div>

      {formError ? (
        <Alert tone="negative" title="Couldn't continue">
          {formError}
        </Alert>
      ) : null}

      {mode === "template" ? (
        <>
          {restaurantTypesError ? (
            <Alert tone="negative" title="Couldn't load restaurant types">
              {restaurantTypesError}
            </Alert>
          ) : (
            <FormField label="Restaurant type" htmlFor="restaurant-type">
              <Select
                id="restaurant-type"
                options={options}
                value={effectiveType}
                onChange={(event) => setSelectedType(event.target.value)}
                disabled={submitting || options.length === 0}
              />
            </FormField>
          )}
          <div className={styles.actions}>
            <Button
              type="button"
              size="lg"
              loading={submitting}
              disabled={!effectiveType}
              onClick={() => onGenerateFromType(effectiveType)}
            >
              Generate my menu
            </Button>
          </div>
        </>
      ) : (
        <>
          <div
            className={`${styles.dropzone} ${file ? styles.dropzoneHasFile : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                fileInputRef.current?.click();
              }
            }}
          >
            <span
              className={`bp-icon bp-icon--lg ${styles.dropzoneIcon}`}
              aria-hidden="true"
            >
              upload_file
            </span>
            {file ? (
              <span className={styles.fileName}>{file.name}</span>
            ) : (
              <>
                <span>Drop a menu photo or PDF here, or click to browse</span>
                <span className="bp-caption">PDF, JPEG, PNG, WebP, GIF</span>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_FILE_TYPES.join(",")}
              className={styles.hiddenInput}
              onChange={handleFileChange}
              disabled={submitting}
            />
          </div>
          <div className={styles.actions}>
            <Button
              type="button"
              size="lg"
              loading={submitting}
              disabled={!file}
              onClick={() => file && onUploadFile(file)}
            >
              Extract menu
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export default SourceStep;
