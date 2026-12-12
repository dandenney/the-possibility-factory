import { channelMeta, type ChannelId, type ScanReport } from "./detect.ts";

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1]!.replace(/[.,;:!?]?$/, "")}…`;
  }
  return lines;
}

export function drawScoreCard(canvas: HTMLCanvasElement, report: ScanReport): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = 1200;
  const H = 630;
  canvas.width = W;
  canvas.height = H;

  // Light warm paper background
  ctx.fillStyle = "#f6f5f2";
  ctx.fillRect(0, 0, W, H);

  // Inner card
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#e2e0da";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(44, 40, W - 88, H - 80, 18);
  ctx.fill();
  ctx.stroke();

  // Top accent rule
  ctx.fillStyle = report.score >= 35 ? "#c83e2b" : "#1d1f23";
  ctx.fillRect(44, 40, W - 88, 6);

  // Header brand + source
  ctx.fillStyle = "#1d1f23";
  ctx.font = "700 22px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText("Hidden Prompt Hunter", 92, 102);

  if (report.sourceLabel) {
    ctx.fillStyle = "#646873";
    ctx.font = "500 18px ui-monospace, SFMono-Regular, Menlo, monospace";
    const src = report.sourceLabel.length > 52 ? `${report.sourceLabel.slice(0, 51)}…` : report.sourceLabel;
    const w = ctx.measureText(src).width;
    ctx.fillText(src, W - 92 - w, 102);
  }

  // Divider
  ctx.strokeStyle = "#eceae4";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(92, 128);
  ctx.lineTo(W - 92, 128);
  ctx.stroke();

  // Big score block (left)
  ctx.fillStyle = report.score >= 35 ? "#c83e2b" : "#1d1f23";
  ctx.font = "700 132px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(String(report.score), 90, 272);

  const scoreW = ctx.measureText(String(report.score)).width;
  ctx.fillStyle = "#646873";
  ctx.font = "500 24px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText("/ 100", 98 + scoreW, 232);
  ctx.fillText("manipulation", 98 + scoreW, 264);

  // Tier label
  ctx.fillStyle = "#1d1f23";
  ctx.font = "700 28px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(report.tier.label, 92, 326);

  ctx.fillStyle = "#646873";
  ctx.font = "400 20px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  const blurbLines = wrapLines(ctx, report.tier.blurb, 430, 2);
  blurbLines.forEach((l, i) => ctx.fillText(l, 92, 360 + i * 28));

  // Channel summary chips (bottom-left)
  const channels = Object.entries(report.channelCounts) as Array<[ChannelId, number]>;
  let cx = 92;
  const cy = 446;
  ctx.font = "500 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  for (const [id, count] of channels.slice(0, 4)) {
    const label = `${channelMeta(id).label} ×${count}`;
    const tw = ctx.measureText(label).width;
    const pw = tw + 24;
    if (cx + pw > 550) break;
    ctx.fillStyle = "#f6f5f2";
    ctx.strokeStyle = "#e2e0da";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cx, cy - 22, pw, 32, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1d1f23";
    ctx.fillText(label, cx + 12, cy);
    cx += pw + 10;
  }

  // Right column: top finding quote
  ctx.fillStyle = "#faf9f7";
  ctx.strokeStyle = "#e2e0da";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(584, 158, 524, 324, 12);
  ctx.fill();
  ctx.stroke();

  const top = report.findings[0];
  if (top) {
    ctx.fillStyle = "#c83e2b";
    ctx.font = "700 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    ctx.fillText(`TOP FINDING · ${channelMeta(top.channel).label.toUpperCase()}`, 616, 198);

    ctx.fillStyle = "#646873";
    ctx.font = "500 15px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(top.context, 616, 224);

    ctx.fillStyle = "#1d1f23";
    ctx.font = "400 20px ui-monospace, SFMono-Regular, Menlo, monospace";
    const quoteLines = wrapLines(ctx, `"${top.snippet}"`, 460, 6);
    quoteLines.forEach((l, i) => ctx.fillText(l, 616, 268 + i * 30));

    ctx.fillStyle = "#646873";
    ctx.font = "500 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    const extra = report.findings.length > 1 ? ` + ${report.findings.length - 1} more hidden finding${report.findings.length === 2 ? "" : "s"}` : "";
    ctx.fillText(`${report.findings.length} finding${report.findings.length === 1 ? "" : "s"} total${extra}`, 616, 456);
  } else {
    ctx.fillStyle = "#1d1f23";
    ctx.font = "600 24px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    ctx.fillText("No hidden prompts found", 616, 290);
    ctx.fillStyle = "#646873";
    ctx.font = "400 18px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    ctx.fillText("Comments, hidden elements, ARIA attributes,", 616, 330);
    ctx.fillText("meta tags, and invisible Unicode all looked clean.", 616, 358);
  }

  // Footer
  ctx.fillStyle = "#646873";
  ctx.font = "500 16px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("hidden-prompt-hunter.netlify.app", 92, 554);
  const tag = "Runs locally in your browser · The Possibility Factory";
  const tagW = ctx.measureText(tag).width;
  ctx.fillText(tag, W - 92 - tagW, 554);
}
