"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { useJobPolling } from "#@/lib/hooks/useJobPolling";

import { LoadingStep } from "./LoadingStep";
import { ProgressBar } from "./ProgressBar";
import { ReviewStep } from "./ReviewStep";
import { SourceStep } from "./SourceStep";
import { toEditablePlates, type EditablePlate, type ProposedPlate } from "./types";

type Step = "source" | "loading" | "review";

interface JobResult {
  plates: ProposedPlate[];
}

export function OnboardingFlow() {
  const router = useRouter();

  const [step, setStep] = useState<Step>("source");
  const [restaurantTypes, setRestaurantTypes] = useState<string[]>([]);
  const [restaurantTypesError, setRestaurantTypesError] = useState<
    string | null
  >(null);

  const [submitting, setSubmitting] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);

  const [plates, setPlates] = useState<EditablePlate[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const polling = useJobPolling<JobResult>(jobId, {
    onDone: (result) => {
      setPlates(toEditablePlates(result.plates));
      setJobId(null);
      setSubmitting(false);
      setStep("review");
    },
    onFailed: (message) => {
      setSourceError(message);
      setJobId(null);
      setSubmitting(false);
      setStep("source");
    },
  });

  // If this business already has plates (e.g. the user navigated back here
  // after finishing onboarding once), skip straight to the dashboard.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/onboarding/status")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { hasPlates: boolean } | null) => {
        if (!cancelled && data?.hasPlates) {
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        // Non-fatal — worst case the user just goes through onboarding again.
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  // Load the real restaurant-type list once on mount.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/onboarding/restaurant-types")
      .then((response) => {
        if (!response.ok) throw new Error("Couldn't load restaurant types.");
        return response.json();
      })
      .then((data: { restaurantTypes: string[] }) => {
        if (!cancelled) setRestaurantTypes(data.restaurantTypes);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setRestaurantTypesError(
            error instanceof Error
              ? error.message
              : "Couldn't load restaurant types.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleGenerateFromType(restaurantType: string) {
    setSourceError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/onboarding/generate-from-type", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantType }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          body?.error ?? "Couldn't start generating your menu.",
        );
      }
      const data = (await response.json()) as { jobId: string };
      setJobId(data.jobId);
      setStep("loading");
    } catch (error) {
      setSourceError(
        error instanceof Error
          ? error.message
          : "Couldn't start generating your menu.",
      );
      setSubmitting(false);
    }
  }

  async function handleUploadFile(file: File) {
    setSourceError(null);
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/onboarding/menu-upload", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? "Couldn't upload your menu.");
      }
      const data = (await response.json()) as { jobId: string };
      setJobId(data.jobId);
      setStep("loading");
    } catch (error) {
      setSourceError(
        error instanceof Error ? error.message : "Couldn't upload your menu.",
      );
      setSubmitting(false);
    }
  }

  function handlePriceChange(uid: string, sellingPrice: number) {
    setPlates((prev) =>
      prev.map((plate) =>
        plate.uid === uid ? { ...plate, sellingPrice } : plate,
      ),
    );
  }

  function handleDeletePlate(uid: string) {
    setPlates((prev) => prev.filter((plate) => plate.uid !== uid));
  }

  function handleStartOver() {
    setPlates([]);
    setConfirmError(null);
    setStep("source");
  }

  async function handleConfirm() {
    setConfirmError(null);
    setConfirming(true);
    try {
      const response = await fetch("/api/onboarding/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plates: plates.map((plate) => ({
            name: plate.name,
            sellingPrice: plate.sellingPrice,
            ingredients: plate.ingredients,
          })),
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? "Couldn't save your menu.");
      }
      router.push("/dashboard");
    } catch (error) {
      setConfirmError(
        error instanceof Error ? error.message : "Couldn't save your menu.",
      );
      setConfirming(false);
    }
  }

  const stepNumber = step === "source" ? 1 : step === "loading" ? 2 : 3;

  return (
    <>
      <ProgressBar step={stepNumber} />

      {step === "source" ? (
        <SourceStep
          restaurantTypes={restaurantTypes}
          restaurantTypesError={restaurantTypesError}
          onGenerateFromType={handleGenerateFromType}
          onUploadFile={handleUploadFile}
          submitting={submitting}
          formError={sourceError}
        />
      ) : null}

      {step === "loading" ? (
        <LoadingStep estimatedDurationMs={polling.estimatedDurationMs} />
      ) : null}

      {step === "review" ? (
        <ReviewStep
          plates={plates}
          onPriceChange={handlePriceChange}
          onDelete={handleDeletePlate}
          onConfirm={handleConfirm}
          onStartOver={handleStartOver}
          confirming={confirming}
          formError={confirmError}
        />
      ) : null}
    </>
  );
}

export default OnboardingFlow;
