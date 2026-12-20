// HUD and screens, all drawn on the same canvas: the instrument cluster
// (airspeed, altitude, heading, throttle, fuel, artificial horizon), the
// minimap, the next-target arrow, and the title / brief / pause / crash /
// landed / win screens.

import { COLORS, HOME_RUNWAY, MISSIONS, RUNWAY, VIEW } from './config.js';
import { clamp } from './random.js';
import { objectivePoint } from './world.js';

const FONT = '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10, 24, 40, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 220, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function knots(speed) {
  return Math.round(speed * 1.944);
}

function compassLabel(headingDeg) {
  const dirs = ['N 北', 'NE', 'E 东', 'SE', 'S 南', 'SW', 'W 西', 'NW'];
  return dirs[Math.round(headingDeg / 45) % 8];
}

function drawCompass(ctx, headingDeg, x, y, w) {
  panel(ctx, x, y, w, 44);
  text(ctx, 'HDG 航向', x + 12, y + 17, 12, '#9fc4e0', 'left', 600);
  const deg = ((headingDeg % 360) + 360) % 360;
  text(ctx, `${String(Math.round(deg)).padStart(3, '0')}° ${compassLabel(deg)}`, x + 12, y + 36, 17, COLORS.hudText);
  // Tick strip: the heading tape scrolls with the nose.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y + 44, w, 0);
  ctx.clip();
  ctx.restore();
}

function drawArtificialHorizon(ctx, plane, x, y, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch, -0.6, 0.6) * r * 1.4;
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-r - 2, -r - 2 - pitchPx, r * 2 + 4, r + 2 + pitchPx);
  ctx.fillStyle = '#8a6b46';
  ctx.fillRect(-r - 2, pitchPx, r * 2 + 4, r + 2);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(-r - 2, pitchPx - 1, r * 2 + 4, 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(230, 245, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings marker.
  ctx.fillStyle = COLORS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y);
  ctx.lineTo(x - r * 0.12, y);
  ctx.lineTo(x - r * 0.12, y + 4);
  ctx.lineTo(x - r * 0.55, y + 4);
  ctx.closePath();
  ctx.moveTo(x + r * 0.55, y);
  ctx.lineTo(x + r * 0.12, y);
  ctx.lineTo(x + r * 0.12, y + 4);
  ctx.lineTo(x + r * 0.55, y + 4);
  ctx.closePath();
  ctx.fill();
  text(ctx, '姿态', x, y + r + 16, 11, '#9fc4e0', 'center', 600);
}

function drawMinimap(ctx, state, world) {
  const mx = VIEW.width - 178;
  const my = VIEW.height - 148;
  const mw = 162;
  const mh = 132;
  panel(ctx, mx, my, mw, mh, 0.66);
  const toMapX = (x) => mx + 8 + ((x + 1800) / 3600) * (mw - 16);
  // North is up: the plane starts at the bottom of the map and flies up it.
  const toMapZ = (z) => my + 8 + (1 - z / 10000) * (mh - 16);
  // River.
  ctx.strokeStyle = '#3f8fd2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let z = 0; z <= 10000; z += 400) {
    const px = toMapX(620 + 260 * Math.sin(z * 0.00035) + 120 * Math.sin(z * 0.0011 + 1.7));
    const py = toMapZ(z);
    if (z === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Town.
  ctx.fillStyle = 'rgba(216, 201, 168, 0.8)';
  ctx.fillRect(toMapX(-720), toMapZ(2400), (460 / 3600) * (mw - 16), (750 / 10000) * (mh - 16));
  // Runways: home strip at the bottom, island runway at the top.
  ctx.fillStyle = '#f5f5e8';
  ctx.fillRect(toMapX(RUNWAY.x - 15), toMapZ(RUNWAY.z0), (30 / 3600) * (mw - 16), (600 / 10000) * (mh - 16));
  ctx.fillRect(toMapX(HOME_RUNWAY.x - 15), toMapZ(HOME_RUNWAY.z0), (30 / 3600) * (mw - 16), (600 / 10000) * (mh - 16));
  // Rings.
  for (const ring of state.rings) {
    ctx.fillStyle = ring.done ? COLORS.hudGreen : COLORS.hudAmber;
    ctx.beginPath();
    ctx.arc(toMapX(ring.x), toMapZ(ring.z), ring.done ? 2.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Plane.
  const p = state.plane;
  const px = toMapX(p.x);
  const py = toMapZ(p.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(p.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, '地图', mx + 8, my + mh - 6, 11, '#9fc4e0', 'left', 600);
}

/** The arrow at the screen edge that points at the next ring or the runway. */
function drawTargetArrow(ctx, state, cam) {
  const obj = objectivePoint(state);
  const dx = obj.x - state.plane.x;
  const dz = obj.z - state.plane.z;
  const dist = Math.hypot(dx, obj.y - state.plane.y, dz);
  const bearing = Math.atan2(dx, dz);
  const rel = bearing - state.plane.heading;
  const cx = VIEW.width / 2;
  const cy = VIEW.height * 0.46;
  const ax = cx + Math.sin(rel) * 150;
  const ay = cy - Math.cos(rel) * 110;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(rel);
  ctx.fillStyle = 'rgba(255, 210, 62, 0.95)';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(10, 8);
  ctx.lineTo(0, 3);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, `${obj.label}  ${Math.round(dist)}m`, ax, ay + 30, 14, COLORS.hudAmber, 'center', 700);
}

export function drawHUD(ctx, state, world, cam) {
  const p = state.plane;
  const mission = MISSIONS[state.missionIndex];
  const headingDeg = ((p.heading * 180) / Math.PI % 360 + 360) % 360;

  // Top-left: airspeed / altitude / heading.
  panel(ctx, 16, 14, 300, 96);
  text(ctx, '空速 AIRSPEED', 30, 34, 12, '#9fc4e0');
  text(ctx, `${knots(p.speed)} kt`, 30, 62, 26, COLORS.hudText, 'left', 700);
  text(ctx, '高度 ALT', 170, 34, 12, '#9fc4e0');
  text(ctx, `${Math.max(0, Math.round(p.y))} m`, 170, 62, 26, COLORS.hudText, 'left', 700);
  drawCompass(ctx, headingDeg, 30, 70, 150);
  text(ctx, `${mission.name} · ${state.rings.filter((r) => r.done).length}/${state.rings.length} 信环`, 196, 100, 13, COLORS.hudText, 'left', 600);

  // Top-right: score, time, fuel.
  panel(ctx, VIEW.width - 316, 14, 300, 96);
  text(ctx, '分数 SCORE', VIEW.width - 302, 34, 12, '#9fc4e0');
  text(ctx, `${state.score}`, VIEW.width - 302, 62, 26, COLORS.hudText, 'left', 700);
  text(ctx, `任务 ${fmtTime(state.missionTime)}`, VIEW.width - 150, 34, 12, '#9fc4e0', 'right');
  text(ctx, `总计 ${fmtTime(state.totalTime)}`, VIEW.width - 150, 62, 15, COLORS.hudText, 'right');
  // Fuel bar.
  const fuelW = 272;
  const fx = VIEW.width - 302;
  const fy = 76;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(fx, fy, fuelW, 12, 6);
  ctx.fill();
  const fuelColor = p.fuel > 30 ? COLORS.hudGreen : p.fuel > 15 ? COLORS.hudAmber : COLORS.hudRed;
  ctx.fillStyle = fuelColor;
  ctx.beginPath();
  ctx.roundRect(fx, fy, Math.max(4, fuelW * (p.fuel / 100)), 12, 6);
  ctx.fill();
  text(ctx, `燃油 FUEL ${Math.round(p.fuel)}%`, fx, fy + 26, 12, fuelColor, 'left', 700);

  // Bottom-left: artificial horizon + throttle.
  panel(ctx, 16, VIEW.height - 148, 208, 132);
  drawArtificialHorizon(ctx, p, 66, VIEW.height - 96, 34);
  text(ctx, '油门 THR', 122, VIEW.height - 128, 12, '#9fc4e0');
  const tx = 122;
  const ty = VIEW.height - 116;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(tx, ty, 84, 12, 6);
  ctx.fill();
  ctx.fillStyle = COLORS.hudAmber;
  ctx.beginPath();
  ctx.roundRect(tx, ty, Math.max(4, 84 * p.throttle), 12, 6);
  ctx.fill();
  text(ctx, `${Math.round(p.throttle * 100)}%`, tx, ty + 30, 15, COLORS.hudText);
  text(ctx, p.speed < 52 && p.airborne ? '失速！拉杆加速 STALL' : p.fuelOut ? '燃油耗尽 FUEL EMPTY' : `垂直速度 ${p.verticalSpeed >= 0 ? '+' : ''}${p.verticalSpeed.toFixed(1)} m/s`, 122, ty + 52, 12, p.speed < 52 && p.airborne ? COLORS.hudRed : '#9fc4e0', 'left', 600);

  // Bottom-right: minimap.
  drawMinimap(ctx, state, world);

  // Centre: target arrow + flash banner.
  if (state.screen === 'fly' || state.screen === 'brief') drawTargetArrow(ctx, state, cam);
  if (state.flash) {
    const w = 560;
    panel(ctx, (VIEW.width - w) / 2, 128, w, 44, 0.72);
    text(ctx, state.flash.text, VIEW.width / 2, 158, 20, state.flash.color, 'center', 700);
  }
  if (state.stalled && p.airborne && p.speed < 52) {
    text(ctx, '▲ 失速 — 推满油门，压低机头 ▲', VIEW.width / 2, 200, 20, COLORS.hudRed, 'center', 700);
  }
}

function overlay(ctx, title, lines, hint, accent = COLORS.hudText) {
  ctx.fillStyle = 'rgba(6, 14, 26, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = 120 + lines.length * 30 + 70;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h, 0.88);
  text(ctx, title, VIEW.width / 2, y + 52, 34, accent, 'center', 700);
  lines.forEach((line, i) => {
    text(ctx, line, VIEW.width / 2, y + 96 + i * 30, 17, COLORS.hudText, 'center', 500);
  });
  text(ctx, hint, VIEW.width / 2, y + h - 24, 15, COLORS.hudAmber, 'center', 600);
}

export function drawScreen(ctx, state, world, cam) {
  const mission = MISSIONS[state.missionIndex];
  if (state.screen === 'title') {
    ctx.fillStyle = 'rgba(6, 14, 26, 0.35)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'SKY COURIER', VIEW.width / 2, 150, 64, '#ffffff', 'center', 800);
    text(ctx, '云 霄 信 使', VIEW.width / 2, 205, 34, COLORS.hudAmber, 'center', 700);
    text(ctx, '开着小飞机，沿河谷送信：穿过信环，飞越山口，平稳落在岛屿跑道上。', VIEW.width / 2, 252, 18, COLORS.hudText, 'center', 500);
    const lines = [
      '↑ ↓ 俯仰 · ← → 压杆转弯 · Shift / Ctrl 油门 · Space 减速板',
      '鼠标也可以轻轻带杆 · P 暂停 · M 静音 · R 重开',
      '燃油会烧完，重着陆会伤机体 —— 温柔一点，信使。',
    ];
    const w = 680;
    panel(ctx, (VIEW.width - w) / 2, 290, w, 118, 0.72);
    lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, 322 + i * 32, 16, COLORS.hudText, 'center', 500));
    const pulse = 0.65 + 0.35 * Math.sin(state.now * 3);
    ctx.globalAlpha = pulse;
    text(ctx, '按 ENTER 起飞  PRESS ENTER TO FLY', VIEW.width / 2, 470, 22, COLORS.hudAmber, 'center', 700);
    ctx.globalAlpha = 1;
    text(ctx, '三段任务 · 12 个信环 · 一次降落', VIEW.width / 2, 510, 15, '#9fc4e0', 'center', 600);
    return;
  }
  if (state.screen === 'brief') {
    overlay(
      ctx,
      `任务 ${state.missionIndex + 1} · ${mission.name}`,
      [mission.brief, mission.briefEn, `限时参考 ${mission.parSeconds}s · 信环 ${mission.rings.length} 个`],
      '按 ENTER 开始  PRESS ENTER',
      COLORS.hudAmber,
    );
    return;
  }
  if (state.screen === 'pause') {
    overlay(ctx, '已暂停 PAUSED', ['飞机在空中等你，别太久。', '油门、燃油和时间都已冻结。'], '按 P 或 ENTER 继续  ·  按 R 重开', COLORS.hudText);
    return;
  }
  if (state.screen === 'landed') {
    const q = state.lastLanding ? Math.round(state.lastLanding.quality * 100) : 0;
    overlay(
      ctx,
      '平稳落地 · DELIVERED',
      [
        `着陆得分 +${state.lastLanding ? state.lastLanding.points : 0}（品质 ${q}%）`,
        '燃油已加满，机体已检查。下一段航程在等你。',
      ],
      '按 ENTER 飞下一段  PRESS ENTER',
      COLORS.hudGreen,
    );
    return;
  }
  if (state.screen === 'crash') {
    overlay(
      ctx,
      '坠毁了 · CRASHED',
      [
        '信件散了一地——但信使没事，飞机可以修好。',
        `分数停在 ${state.score}，第 ${state.missionIndex + 1} 段任务。`,
        '记住：低空别压杆太狠，速度不够别拉高。',
      ],
      '按 R 重新起飞  PRESS R TO FLY AGAIN',
      COLORS.hudRed,
    );
    return;
  }
  if (state.screen === 'win') {
    const bonus = state.lastLanding && state.lastLanding.timeBonus ? state.lastLanding.timeBonus : 0;
    overlay(
      ctx,
      '全部送达 · ALL DELIVERED',
      [
        `总分 ${state.score}（含时间奖励 +${bonus}）· 用时 ${fmtTime(state.totalTime)}`,
        '12 个信环，一个完美的降落 —— 云霄信使，任务完成。',
      ],
      '按 R 再飞一次  PRESS R TO FLY AGAIN',
      COLORS.hudGreen,
    );
  }
}
