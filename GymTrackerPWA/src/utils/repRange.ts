// "6–10" for a range, "8" for a fixed target
export function formatRepTarget(reps: number, max?: number): string {
  return max && max > reps ? `${reps}–${max}` : String(reps);
}
