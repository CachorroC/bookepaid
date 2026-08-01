'use client';

import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';

import { Alert } from '#@/components/ui/Alert/Alert';
import { Button } from '#@/components/ui/Button/Button';

import styles from './UploadCard.module.css';

const ACCEPTED_FILE_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

/* eslint-disable no-unused-vars -- misfires on TS function-type parameter names */
export interface UploadCardProps {
  onProcess : ( file: File ) => void;
  submitting: boolean;
  formError : string | null;
}
/* eslint-enable no-unused-vars */

/** The screen's idle state: a `FileDrop`-equivalent dropzone + camera capture. */
export function UploadCard( {
  onProcess,
  submitting,
  formError,
}: UploadCardProps ) {
  const [
    file,
    setFile
  ] = useState<File | null>( null );
  const fileInputRef = useRef<HTMLInputElement>( null );
  const cameraInputRef = useRef<HTMLInputElement>( null );

  function handleFileChange( event: ChangeEvent<HTMLInputElement> ) {
    const selected = event.target.files?.[ 0 ];
    setFile( selected ?? null );
  }

  function handleDrop( event: DragEvent<HTMLDivElement> ) {
    event.preventDefault();
    const dropped = event.dataTransfer.files?.[ 0 ];

    if ( dropped && ACCEPTED_FILE_TYPES.includes( dropped.type ) ) {
      setFile( dropped );
    }
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h1 className={styles.title}>Upload invoice</h1>
      </div>

      {formError
        ? (
            <Alert tone="negative" title="Couldn't process that invoice">
              {formError}
            </Alert>
          )
        : null}

      {file
        ? (
            <div className={styles.filePreview}>
              <span className="bp-icon" aria-hidden="true">
                description
              </span>
              <span className={styles.fileName}>{file.name}</span>
              <button
                type="button"
                className={styles.removeButton}
                onClick={() => {
                  return setFile( null );
                }}
                aria-label="Remove file"
                disabled={submitting}
              >
                <span className="bp-icon" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          )
        : (
            <>
              <div
                className={styles.dropzone}
                onClick={() => {
                  return fileInputRef.current?.click();
                }}
                onDragOver={( event ) => {
                  return event.preventDefault();
                }}
                onDrop={handleDrop}
                role="button"
                tabIndex={0}
                onKeyDown={( event ) => {
                  if ( event.key === 'Enter' || event.key === ' ' ) {
                    fileInputRef.current?.click();
                  }
                }}
              >
                <span
                  className={`bp-icon bp-icon--lg ${ styles.dropzoneIcon }`}
                  aria-hidden="true"
                >
                  upload_file
                </span>
                <span>Drop a supplier invoice here, or click to browse</span>
                <span className="bp-caption">PDF, JPEG, PNG, WebP, GIF</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_FILE_TYPES.join( ',' )}
                  className={styles.hiddenInput}
                  onChange={handleFileChange}
                  disabled={submitting}
                />
              </div>
              <Button
                type="button"
                size="lg"
                variant="ghost"
                block
                onClick={() => {
                  return cameraInputRef.current?.click();
                }}
                disabled={submitting}
              >
                <span className="bp-icon" aria-hidden="true">
                  photo_camera
                </span>{' '}
                Take a photo instead
              </Button>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className={styles.hiddenInput}
                onChange={handleFileChange}
                disabled={submitting}
              />
            </>
          )}

      <Button
        type="button"
        size="lg"
        block
        loading={submitting}
        disabled={!file}
        onClick={() => {
          return file && onProcess( file );
        }}
      >
        Process invoice
      </Button>
    </div>
  );
}

export default UploadCard;
