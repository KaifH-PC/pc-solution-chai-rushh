/**
 * Safely-guarded Mobile Haptic Feedback helper using the standard Vibration API.
 * Never throws on desktop browsers, iOS Safari, or environments without navigator.vibrate.
 */

export class HapticsManager {
  private enabled = true;

  constructor(enabled = true) {
    this.enabled = enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private pulse(pattern: number | number[]): void {
    if (!this.enabled) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    try {
      navigator.vibrate(pattern);
    } catch {
      // Silently ignore browser permission or unsupported device errors
    }
  }

  /** Tiny crisp tap (15ms) for coin pickups */
  public coin(): void {
    this.pulse(15);
  }

  /** Subtle micro-pulse (12ms) for Jump, Slide, Fast-Drop, or Lane Swipe */
  public move(): void {
    this.pulse(12);
  }

  /** Light celebratory pulse ([22, 28, 22]) for Near-Miss or Clean 90° Turn */
  public nearMissOrTurn(): void {
    this.pulse([22, 28, 22]);
  }

  /** Strong pulse ([60, 30, 80]) for Stumble, Pothole, Tight Gali Scrape, or Shield Shatter */
  public shieldOrNearMiss(): void {
    this.pulse([60, 30, 80]);
  }

  /** Heavy rumble ([120, 40, 180]) for Heavy Crash, Assam Roadblock Impact, Tea Spill, or Wipeout */
  public crashOrSpill(): void {
    this.pulse([120, 40, 180]);
  }
}
