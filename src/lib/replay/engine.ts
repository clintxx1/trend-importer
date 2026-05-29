/**
 * Replay engine: animates a moving time window across the chart by advancing
 * the X-axis dataZoom on each animation frame, mimicking a live feed (the WebIQ
 * trend widget's scrolling playback). Frame advance is derived from real
 * elapsed time × speed so motion is smooth regardless of frame rate.
 */

import type { EChartsType } from "echarts/core";

export interface ReplayConfig {
  /** Full data extents (epoch ms). */
  start: number;
  end: number;
  /** Width of the visible window (ms of data). */
  windowMs: number;
  /** Data-ms advanced per real-ms (playback speed). */
  speed: number;
  /** Called (already rAF-paced) with the window's trailing edge time. */
  onTick?: (cursorMs: number) => void;
  /** Called when play/pause state changes. */
  onPlayState?: (playing: boolean) => void;
}

export class ReplayController {
  private chart: EChartsType;
  private cfg: ReplayConfig;
  private rafId: number | null = null;
  private lastFrame = 0;
  /** Trailing edge of the current window (epoch ms). */
  private cursor: number;
  private playing = false;
  /** True while we're applying our own dataZoom, so the user-zoom listener ignores it. */
  private applying = false;
  private onUserZoom: () => void;

  constructor(chart: EChartsType, cfg: ReplayConfig) {
    this.chart = chart;
    this.cfg = cfg;
    this.cursor = cfg.start + cfg.windowMs;

    // When the user zooms/pans, adopt their window width + position so replay
    // continues from (and preserves) the manually-set view instead of resetting.
    this.onUserZoom = () => {
      if (this.applying) return;
      this.syncFromChart();
    };
    chart.on("dataZoom", this.onUserZoom);

    this.applyWindow();
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  play(): void {
    if (this.playing) return;
    // Adopt whatever window the user is currently viewing so playback keeps
    // their zoom level rather than snapping back to the default window.
    this.syncFromChart();
    this.playing = true;
    this.cfg.onPlayState?.(true);
    this.lastFrame = performance.now();
    const step = (now: number) => {
      if (!this.playing) return;
      const dt = now - this.lastFrame;
      this.lastFrame = now;
      this.advance(dt * this.cfg.speed);
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.cfg.onPlayState?.(false);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  setSpeed(speed: number): void {
    this.cfg.speed = speed;
  }

  setWindow(windowMs: number): void {
    this.cfg.windowMs = windowMs;
    this.applyWindow();
  }

  /** Jump the trailing edge to an absolute time. */
  seek(cursorMs: number): void {
    this.cursor = clamp(cursorMs, this.cfg.start + this.cfg.windowMs, this.cfg.end);
    this.applyWindow();
  }

  /** Move to fraction [0,1] of the scrollable span. */
  seekFraction(frac: number): void {
    const minCur = this.cfg.start + this.cfg.windowMs;
    this.cursor = minCur + clamp(frac, 0, 1) * (this.cfg.end - minCur);
    this.applyWindow();
  }

  destroy(): void {
    this.pause();
    this.chart.off("dataZoom", this.onUserZoom);
  }

  private advance(deltaMs: number): void {
    this.cursor += deltaMs;
    if (this.cursor >= this.cfg.end) {
      // Loop back to the start for a continuous "live feed" feel.
      this.cursor = this.cfg.start + this.cfg.windowMs;
    }
    this.applyWindow();
  }

  private applyWindow(): void {
    const startValue = Math.max(this.cfg.start, this.cursor - this.cfg.windowMs);
    const endValue = Math.min(this.cfg.end, this.cursor);
    this.applying = true;
    this.chart.dispatchAction({
      type: "dataZoom",
      dataZoomIndex: 0,
      startValue,
      endValue,
    });
    this.applying = false;
    this.cfg.onTick?.(endValue);
  }

  /** Read the chart's current visible window into windowMs + cursor. */
  private syncFromChart(): void {
    const win = this.readChartWindow();
    if (!win) return;
    // Clamp to a sane minimum so a fully zoomed-in view still scrolls.
    this.cfg.windowMs = Math.max(1, win.end - win.start);
    this.cursor = win.end;
  }

  private readChartWindow(): { start: number; end: number } | null {
    const opt = this.chart.getOption() as {
      dataZoom?: Array<{
        start?: number;
        end?: number;
        startValue?: number;
        endValue?: number;
      }>;
    };
    const dz = opt.dataZoom?.[0];
    if (!dz) return null;
    if (typeof dz.startValue === "number" && typeof dz.endValue === "number") {
      return { start: dz.startValue, end: dz.endValue };
    }
    if (typeof dz.start === "number" && typeof dz.end === "number") {
      const range = this.cfg.end - this.cfg.start;
      return {
        start: this.cfg.start + (dz.start / 100) * range,
        end: this.cfg.start + (dz.end / 100) * range,
      };
    }
    return null;
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
