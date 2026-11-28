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

  /** Subtle micro-pulse (10ms) for Jump, Slide, Fast-Drop, or Lane Swipe */
  public move(): void {
    this.pulse(10);
  }

  /** Medium double-tap ([30, 40, 30]) for Shield shatter or Near-miss */
  public shieldOrNearMiss(): void {
    this.pulse([30, 40, 30]);
  }

  /** Heavy thud ([80, 40, 120]) for Crash, Wipeout, or Tea Spill */
  public crashOrSpill(): void {
    this.pulse([80, 40, 120]);
  }
}
