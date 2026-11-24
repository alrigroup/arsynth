/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

(function () {
  'use strict';

  const heroTrack = document.getElementById('hero-track');
  const video = document.getElementById('hero-video');
  const phase1 = document.getElementById('phase-1');
  const phase2 = document.getElementById('phase-2');
  const phase3 = document.getElementById('phase-3');
  const phase4 = document.getElementById('phase-4');
  const progressFill = document.getElementById('scroll-progress-fill');
  const stageOverlay = document.getElementById('hero-stage-overlay');

  if (!heroTrack || !video) return;

  let videoDuration = 10;
  let targetTime = 0;
  let currentTime = 0;

  video.addEventListener('loadedmetadata', () => {
    videoDuration = video.duration || 10;
  });

  video.pause();

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(start, end, factor) {
    return start + (end - start) * factor;
  }

  function calcPhaseOpacity(progress, start, peakStart, peakEnd, end) {
    if (progress < start || progress > end) return 0;
    if (progress >= peakStart && progress <= peakEnd) return 1;
    if (progress < peakStart) {
      return (progress - start) / (peakStart - start);
    }
    return 1 - (progress - peakEnd) / (end - peakEnd);
  }

  function applyPhaseStyle(element, opacity) {
    if (!element) return;
    element.style.opacity = opacity.toFixed(3);
    const translateY = (1 - opacity) * 16;
    element.style.transform = `translateY(${translateY.toFixed(1)}px)`;
    element.style.pointerEvents = opacity > 0.45 ? 'auto' : 'none';
  }

  function updateScroll() {
    const rect = heroTrack.getBoundingClientRect();
    const trackHeight = heroTrack.offsetHeight - window.innerHeight;

    if (trackHeight <= 0) return;

    const scrolled = -rect.top;
    const progress = clamp(scrolled / trackHeight, 0, 1);

    targetTime = progress * videoDuration;

    if (progressFill) {
      progressFill.style.width = `${(progress * 100).toFixed(1)}%`;
    }

    // Fases narrativas distribuídas proporcionalmente
    const op1 = calcPhaseOpacity(progress, 0, 0, 0.18, 0.28);
    const op2 = calcPhaseOpacity(progress, 0.24, 0.34, 0.46, 0.54);
    const op3 = calcPhaseOpacity(progress, 0.50, 0.60, 0.72, 0.80);
    const op4 = calcPhaseOpacity(progress, 0.76, 0.86, 1.0, 1.0);

    applyPhaseStyle(phase1, op1);
    applyPhaseStyle(phase2, op2);
    applyPhaseStyle(phase3, op3);
    applyPhaseStyle(phase4, op4);

    if (stageOverlay) {
      const exitFade = clamp((progress - 0.85) / 0.15, 0, 0.95);
      stageOverlay.style.background = `radial-gradient(circle at center, rgba(0, 0, 0, ${0.4 + exitFade * 0.4}) 0%, rgba(0, 0, 0, ${0.92 + exitFade * 0.08}) 100%)`;
    }
  }

  function renderLoop() {
    currentTime = lerp(currentTime, targetTime, 0.14);

    if (Math.abs(currentTime - video.currentTime) > 0.03) {
      try {
        video.currentTime = currentTime;
      } catch (_) {}
    }

    requestAnimationFrame(renderLoop);
  }

  window.addEventListener('scroll', updateScroll, { passive: true });
  window.addEventListener('resize', updateScroll);

  updateScroll();
  requestAnimationFrame(renderLoop);
})();
