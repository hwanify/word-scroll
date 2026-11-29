/** "1분", "12분", "1시간 5분" (seconds rounded down to whole minutes). */
export function formatMinutes(sec: number): string {
  const total = Math.max(0, Math.floor(sec / 60));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

/** "4:05" style countdown for seconds. */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
