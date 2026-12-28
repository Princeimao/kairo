// Paint only when scroll position, the source image or the viewport changes.
// The near railway infrastructure passes faster than the mountains behind it.
export function trainWindow(
  canvas: HTMLCanvasElement,
  panorama: HTMLImageElement,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let progress = 0;
  function paint() {
    if (!ctx || !panorama.naturalWidth) return;
    const w = canvas.width,
      h = canvas.height;
    const width = Math.max(h * 3, w * 1.85),
      height = width / 3;
    ctx.drawImage(
      panorama,
      (w - width) * progress,
      (h - height) * 0.5,
      width,
      height,
    );
    ctx.save();
    // Work in a fixed-height coordinate system for the foreground artwork.
    ctx.scale(h / 800, h / 800);
    const view = (w * 800) / h;
    ctx.fillStyle = "#061942";
    ctx.strokeStyle = "#061942";
    ctx.lineWidth = 2;
    const span = 1320;
    const pan = progress * span * 4.25;
    for (
      let x = span * 0.87 - (pan % span) - span;
      x < view + span;
      x += span
    ) {
      ctx.globalAlpha = 0.76;
      ctx.beginPath();
      ctx.moveTo(x, 65);
      ctx.quadraticCurveTo(x + span / 2, 112, x + span, 65);
      ctx.moveTo(x, 73);
      ctx.quadraticCurveTo(x + span / 2, 120, x + span, 73);
      ctx.stroke();
      ctx.fillRect(x - 8, 0, 16, 800);
      ctx.fillRect(x - 31, 60, 116, 7);
      ctx.fillRect(x + 57, 42, 12, 19);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, 135);
      ctx.lineTo(x + 66, 65);
      ctx.stroke();
      ctx.lineWidth = 2;
      for (let j = 0; j < 3; j++) ctx.fillRect(x + 52, 41 + j * 6, 22, 3);
      ctx.fillStyle = "#f6ded0";
      ctx.fillRect(x - 8, 500, 16, 68);
      ctx.fillStyle = "#f34427";
      ctx.fillRect(x - 8, 522, 16, 24);
      ctx.fillStyle = "#061942";
    }
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, 727, view, 9);
    ctx.fillRect(0, 771, view, 4);
    for (let x = -(progress * 7900) % 215; x < view; x += 215)
      ctx.fillRect(x, 729, 8, 71);
    ctx.restore();
  }
  const observer = new ResizeObserver(() => {
    const scale = Math.min(window.devicePixelRatio, 1.75);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    paint();
  });
  observer.observe(canvas);
  panorama.addEventListener("load", paint);
  return {
    seek(p: number) {
      progress = p;
      paint();
    },
    destroy() {
      observer.disconnect();
      panorama.removeEventListener("load", paint);
    },
  };
}
