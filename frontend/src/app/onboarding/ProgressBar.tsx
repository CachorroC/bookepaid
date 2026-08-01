import styles from "./ProgressBar.module.css";

export function ProgressBar({
  step,
  totalSteps = 3,
}: {
  step: number;
  totalSteps?: number;
}) {
  const percent = Math.min(100, Math.round((step / totalSteps) * 100));

  return (
    <div className={styles.wrap}>
      <div className={styles.label}>
        <span className={styles.title}>Setting up your account</span>
        <span className={styles.step}>
          Step {step} of {totalSteps}
        </span>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-valuenow={step}
        aria-valuemin={0}
        aria-valuemax={totalSteps}
      >
        <div className={styles.fill} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export default ProgressBar;
