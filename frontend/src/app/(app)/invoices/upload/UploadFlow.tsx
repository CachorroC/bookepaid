'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { JobProgressStepper } from '#@/components/JobProgressStepper/JobProgressStepper';
import { useJobPolling } from '#@/lib/hooks/useJobPolling';

import { ErrorCard } from './ErrorCard';
import { RecentUploads } from './RecentUploads';
import { ReviewCard } from './ReviewCard';
import { UploadCard } from './UploadCard';
import { toEditableLineItems,
  type EditableLineItem,
  type ExtractedLineItem, } from './types';

type Step = 'idle' | 'extracting' | 'review' | 'error';

interface JobResult {
  lineItems: ExtractedLineItem[];
}

export function UploadFlow() {
  const router = useRouter();

  const [
    step,
    setStep
  ] = useState<Step>( 'idle' );
  const [
    submitting,
    setSubmitting
  ] = useState( false );
  const [
    sourceError,
    setSourceError
  ] = useState<string | null>( null );
  const [
    jobId,
    setJobId
  ] = useState<string | null>( null );
  // The confirm endpoint is scoped to a jobId — keep the last one used for
  // extraction around even after `jobId` itself resets to null on DONE.
  const [
    lastJobId,
    setLastJobId
  ] = useState<string | null>( null );
  const [
    recentRefreshKey,
    setRecentRefreshKey
  ] = useState( 0 );

  const [
    lineItems,
    setLineItems
  ] = useState<EditableLineItem[]>( [] );
  const [
    isDuplicate,
    setIsDuplicate
  ] = useState( false );
  const [
    confirming,
    setConfirming
  ] = useState( false );
  const [
    confirmError,
    setConfirmError
  ] = useState<string | null>( null );

  const polling = useJobPolling<JobResult>(
    jobId, {
      jobsBasePath: '/api/invoices/jobs',
      onDone      : ( result ) => {
        setJobId( null );
        setSubmitting( false );
        handleExtractionDone( result.lineItems );
      },
      onFailed: ( message ) => {
        setSourceError( message );
        setJobId( null );
        setSubmitting( false );
        setStep( 'error' );
      },
    } 
  );

  async function handleExtractionDone( items: ExtractedLineItem[] ) {
    const editable = toEditableLineItems( items );
    setLineItems( editable );

    const [
      first 
    ] = items;

    if ( first ) {
      try {
        const response = await fetch(
          '/api/invoices/check-duplicate', {
            method : 'POST',
            headers: {
              'Content-Type': 'application/json' 
            },
            body: JSON.stringify( {
              invoiceNumber: first.invoiceNumber,
              supplier     : first.supplier,
            } ),
          } 
        );

        if ( response.ok ) {
          const data = ( await response.json() ) as { isDuplicate: boolean };
          setIsDuplicate( data.isDuplicate );
        }
      } catch {
        // Non-fatal — the duplicate check is advisory, not a blocker.
      }
    }

    setStep( 'review' );
  }

  async function handleProcess( file: File ) {
    setSourceError( null );
    setSubmitting( true );

    try {
      const formData = new FormData();
      formData.append(
        'file', file 
      );
      const response = await fetch(
        '/api/invoices/jobs', {
          method: 'POST',
          body  : formData,
        } 
      );

      if ( !response.ok ) {
        const body = ( await response.json()
          .catch( () => {
            return null;
          } ) ) as {
            error?: string;
          } | null;

        throw new Error( body?.error ?? 'Couldn\'t upload the invoice.' );
      }

      const data = ( await response.json() ) as { jobId: string };
      setJobId( data.jobId );
      setLastJobId( data.jobId );
      setStep( 'extracting' );
    } catch ( error ) {
      setSourceError( error instanceof Error
        ? error.message
        : 'Couldn\'t upload the invoice.', );
      setSubmitting( false );
      setStep( 'error' );
    }
  }

  function handleLineItemChange(
    uid: string,
    patch: Partial<EditableLineItem>,
  ) {
    setLineItems( ( prev ) => {
      return prev.map( ( item ) => {
        return ( item.uid === uid
          ? {
              ...item,
              ...patch 
            }
          : item );
      } );
    }, );
  }

  function handleDeleteLineItem( uid: string ) {
    setLineItems( ( prev ) => {
      return prev.filter( ( item ) => {
        return item.uid !== uid;
      } );
    } );
  }

  function handleStartOver() {
    setLineItems( [] );
    setConfirmError( null );
    setIsDuplicate( false );
    setStep( 'idle' );
  }

  function handleRetry() {
    setSourceError( null );
    setStep( 'idle' );
  }

  async function handleConfirm() {
    setConfirmError( null );
    setConfirming( true );
    const [
      first 
    ] = lineItems;

    try {
      if ( !lastJobId || !first ) {
        throw new Error( 'Missing job context — please start over.' );
      }

      const response = await fetch(
        `/api/invoices/jobs/${ lastJobId }/confirm`,
        {
          method : 'POST',
          headers: {
            'Content-Type': 'application/json' 
          },
          body: JSON.stringify( {
            invoiceNumber: first.invoiceNumber,
            supplier     : first.supplier,
            date         : first.date,
            lineItems    : lineItems.map( ( item ) => {
              return {
                description: item.description,
                quantity   : item.quantity,
                unit       : item.unit,
                unitPrice  : item.unitPrice,
                total      : item.total,
                date       : item.date,
                category   : item.category,
              };
            } ),
          } ),
        },
      );

      if ( !response.ok ) {
        const body = ( await response.json()
          .catch( () => {
            return null;
          } ) ) as {
            error?: string;
          } | null;

        throw new Error( body?.error ?? 'Couldn\'t save this invoice.' );
      }

      setRecentRefreshKey( ( key ) => {
        return key + 1;
      } );
      router.push( '/dashboard' );
    } catch ( error ) {
      setConfirmError( error instanceof Error
        ? error.message
        : 'Couldn\'t save this invoice.', );
      setConfirming( false );
    }
  }

  return (
    <div className="bp-stack">
      {step === 'idle'
        ? (
            <>
              <UploadCard
                onProcess={handleProcess}
                submitting={submitting}
                formError={sourceError}
              />
              <RecentUploads refreshKey={recentRefreshKey} />
            </>
          )
        : null}

      {step === 'extracting'
        ? (
            <JobProgressStepper
              estimatedDurationMs={polling.estimatedDurationMs}
              startedAt={polling.startedAt}
            />
          )
        : null}

      {step === 'error'
        ? (
            <ErrorCard
              message={sourceError ?? 'Something went wrong. Please try again.'}
              onRetry={handleRetry}
              onChooseDifferentFile={handleRetry}
            />
          )
        : null}

      {step === 'review'
        ? (
            <ReviewCard
              lineItems={lineItems}
              supplier={lineItems[ 0 ]?.supplier ?? ''}
              invoiceDate={lineItems[ 0 ]?.date ?? ''}
              isDuplicate={isDuplicate}
              onChange={handleLineItemChange}
              onDelete={handleDeleteLineItem}
              onConfirm={handleConfirm}
              onStartOver={handleStartOver}
              confirming={confirming}
              formError={confirmError}
            />
          )
        : null}
    </div>
  );
}

export default UploadFlow;
