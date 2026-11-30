export interface PlatformAdapter {
  readonly isDesktop: boolean;
  unlockAchievement(id: string): void;
  submitScore(wave: number, score: number): void;
  toggleFullscreen(): void;
}

class WebPlatformAdapter implements PlatformAdapter {
  readonly isDesktop = false;

  unlockAchievement(_id: string): void {
    // Web no-op; Electron/Steamworks adapter hooks here later.
  }

  submitScore(_wave: number, _score: number): void {
    // Web no-op; future online or Steam leaderboard hook.
  }

  toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }
}

export const platformAdapter: PlatformAdapter = new WebPlatformAdapter();
