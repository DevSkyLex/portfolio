/**
 * Function mediaTime
 *
 * @description
 * Writes a time of a recording the way every player does, « 1:01 », with the hours only when there are any.
 *
 * @param {number} seconds - Time in seconds; anything but a positive finite number reads as the beginning.
 *
 * @returns {string} Minutes and seconds.
 */
export function mediaTime(seconds: number): string {
  const whole: number = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const two = (part: number): string => String(part).padStart(2, '0');
  const hours: number = Math.floor(whole / 3600);
  const minutes: number = Math.floor(whole / 60) % 60;
  return hours ? `${hours}:${two(minutes)}:${two(whole % 60)}` : `${minutes}:${two(whole % 60)}`;
}
