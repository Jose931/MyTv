/** Barra de progreso horizontal (valor 0–1). */
export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const pct = Math.max(0, Math.min(1, value || 0)) * 100;
  return (
    <div class="progress" role="progressbar" aria-valuenow={Math.round(pct)} aria-label={label}>
      <div class="progress-fill" style={{ width: pct + '%' }} />
    </div>
  );
}
