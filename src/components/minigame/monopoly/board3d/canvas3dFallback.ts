import {
  BOARD_TILES,
  COLOR_GROUP_PALETTES,
  formatVndK,
  TOKEN_BY_ID,
} from '@/lib/minigame/monopoly/boardData';

import { getSpotlightColors, getSpotlightDeckPos } from './board3dCardFx';
import { Board3DSimulation, DIE_HALF_SIZE } from './board3dSimulation';
import {
  type Board3DEngineCallbacks,
  type Board3DEngineHandle,
  type Board3DSyncSnapshot,
  type PickResult,
  BOARD_HALF_WORLD,
  CHANCE_DECK_POS,
  CHEST_DECK_POS,
  DICE_TRAY_RADIUS_WORLD,
  getTileBuildingSlots,
  getTileWorldRect,
  INNER_HALF_WORLD,
  PLINTH_DEPTH_WORLD,
  PLINTH_HALF_WORLD,
  TILE_WORLD_RECTS,
} from './board3dTypes';
import { getBoardAssetCache } from './webglBoardAtlas';
import {
  Board3DVfxController,
  PARTICLE_INSTANCE_STRIDE,
} from './webglBoardParticles';
import { BOARD_MEDIA, getPlayerAccentColor } from '../board/boardGeometry';

interface DrawableItem {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

const DIE_PIP_2D: Record<number, readonly [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.45, -0.45],
    [0.45, 0.45],
  ],
  3: [
    [-0.48, -0.48],
    [0, 0],
    [0.48, 0.48],
  ],
  4: [
    [-0.45, -0.45],
    [0.45, -0.45],
    [-0.45, 0.45],
    [0.45, 0.45],
  ],
  5: [
    [-0.48, -0.48],
    [0.48, -0.48],
    [0, 0],
    [-0.48, 0.48],
    [0.48, 0.48],
  ],
  6: [
    [-0.45, -0.5],
    [0.45, -0.5],
    [-0.45, 0],
    [0.45, 0],
    [-0.45, 0.5],
    [0.45, 0.5],
  ],
};

function drawProjectedPoly(
  ctx: CanvasRenderingContext2D,
  pts: readonly { x: number; y: number }[],
  fillStyle?: string | CanvasGradient,
  strokeStyle?: string,
  lineWidth = 1,
): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function createCanvas3DFallbackEngine(
  canvas: HTMLCanvasElement,
  initialDark: boolean,
  callbacks: Board3DEngineCallbacks,
): Board3DEngineHandle {
  const ctx = canvas.getContext('2d');
  const sim = new Board3DSimulation();
  const vfx = new Board3DVfxController(true);
  const assets = getBoardAssetCache();

  let isDark = initialDark;
  let dprScale = 1;
  let widthCss = 800;
  let heightCss = 800;
  let snapshot: Board3DSyncSnapshot | null = null;
  let hoveredPick: PickResult = null;
  let lastFrameMs = 0;
  let dirty = true;
  let disposed = false;

  const unsubscribeAssets = assets.subscribe(() => {
    if (!disposed) dirty = true;
  });

  const proj = (x: number, y: number, z: number) =>
    sim.projectToScreen([x, y, z]);

  const drawProjectedBox = (
    c: CanvasRenderingContext2D,
    cx: number,
    y0: number,
    cz: number,
    wx: number,
    wy: number,
    wz: number,
    topCol: string,
    sideACol: string,
    sideBCol: string,
    strokeCol?: string,
  ) => {
    const hx = wx * 0.5;
    const hz = wz * 0.5;
    const y1 = y0 + wy;
    const b0 = proj(cx - hx, y0, cz + hz);
    const b1 = proj(cx + hx, y0, cz + hz);
    const b2 = proj(cx + hx, y0, cz - hz);
    const b3 = proj(cx - hx, y0, cz - hz);
    const t0 = proj(cx - hx, y1, cz + hz);
    const t1 = proj(cx + hx, y1, cz + hz);
    const t2 = proj(cx + hx, y1, cz - hz);
    const t3 = proj(cx - hx, y1, cz - hz);

    const sides: Array<{
      pts: [
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number },
      ];
      depth: number;
      col: string;
    }> = [
      {
        pts: [b0, b1, t1, t0],
        depth: (b0.ndcZ + b1.ndcZ + t1.ndcZ + t0.ndcZ) * 0.25,
        col: sideACol,
      },
      {
        pts: [b1, b2, t2, t1],
        depth: (b1.ndcZ + b2.ndcZ + t2.ndcZ + t1.ndcZ) * 0.25,
        col: sideBCol,
      },
      {
        pts: [b2, b3, t3, t2],
        depth: (b2.ndcZ + b3.ndcZ + t3.ndcZ + t2.ndcZ) * 0.25,
        col: sideACol,
      },
      {
        pts: [b3, b0, t0, t3],
        depth: (b3.ndcZ + b0.ndcZ + t0.ndcZ + t3.ndcZ) * 0.25,
        col: sideBCol,
      },
    ];
    sides.sort((a, b) => b.depth - a.depth);
    // Draw the two closer vertical faces
    for (let i = 2; i < 4; i += 1) {
      drawProjectedPoly(c, sides[i].pts, sides[i].col, strokeCol, 0.8);
    }
    drawProjectedPoly(c, [t0, t1, t2, t3], topCol, strokeCol, 0.8);
  };

  const renderFrame = (snap: Board3DSyncSnapshot) => {
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
    ctx.clearRect(0, 0, widthCss, heightCss);

    // 1. Sculpted 3D Mahogany Plinth + Gold Outer Rim
    drawProjectedBox(
      ctx,
      0,
      -PLINTH_DEPTH_WORLD,
      0,
      PLINTH_HALF_WORLD * 2,
      PLINTH_DEPTH_WORLD,
      PLINTH_HALF_WORLD * 2,
      '#4E2311',
      '#341408',
      '#240C04',
      'rgba(212, 175, 55, 0.65)',
    );

    // Outer antique gold bezel border
    const bh = BOARD_HALF_WORLD + 0.14;
    const goldPts = [
      proj(-bh, 0.02, bh),
      proj(bh, 0.02, bh),
      proj(bh, 0.02, -bh),
      proj(-bh, 0.02, -bh),
    ];
    drawProjectedPoly(ctx, goldPts, '#D4AF37', '#F5DF94', 1.6);

    // 2. Inner Emerald-Jade Arena
    const ih = INNER_HALF_WORLD;
    const innerPts = [
      proj(-ih, 0.005, ih),
      proj(ih, 0.005, ih),
      proj(ih, 0.005, -ih),
      proj(-ih, 0.005, -ih),
    ];
    drawProjectedPoly(
      ctx,
      innerPts,
      isDark ? '#0D3B2C' : '#134D3A',
      '#D4AF37',
      1.6,
    );

    // Center title emblem + felt circle
    const cCenter = proj(0, 0.01, 0);
    const cEdge = proj(DICE_TRAY_RADIUS_WORLD, 0.01, 0);
    const trayScreenR = Math.max(
      18,
      Math.hypot(cEdge.x - cCenter.x, cEdge.y - cCenter.y),
    );
    ctx.beginPath();
    ctx.ellipse(
      cCenter.x,
      cCenter.y,
      trayScreenR,
      trayScreenR * Math.max(0.42, Math.sin(sim.pitch)),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = '#0B3326';
    ctx.fill();
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const titlePt = proj(0, 0.02, -2.65);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#F7E39C';
    ctx.font = `900 ${Math.max(11, Math.round(widthCss * 0.024))}px Inter, system-ui, sans-serif`;
    ctx.fillText('AI LÀ TỶ PHÚ?', titlePt.x, titlePt.y);

    // 3. All 40 Perimeter Tiles in true perspective
    const ownerColorById: Record<string, string> = {};
    snap.gameState.players.forEach((p, idx) => {
      ownerColorById[p.id] = getPlayerAccentColor(p, idx);
    });

    for (let i = 0; i < 40; i += 1) {
      const tile = BOARD_TILES[i];
      const r = TILE_WORLD_RECTS[i];
      const prop = snap.gameState.properties[i];
      const ownerColor = prop?.ownerId ? ownerColorById[prop.ownerId] : null;
      const isSelected = snap.selectedTileId === i;
      const isHovered =
        hoveredPick?.kind === 'tile' && hoveredPick.tileId === i;

      const pts = [
        proj(r.minX, 0.008, r.maxZ),
        proj(r.maxX, 0.008, r.maxZ),
        proj(r.maxX, 0.008, r.minZ),
        proj(r.minX, 0.008, r.minZ),
      ];

      const tileFill =
        tile.type === 'jail'
          ? '#F6E7CF'
          : prop?.mortgaged
            ? '#D8C7A8'
            : '#FAF4E4';
      drawProjectedPoly(
        ctx,
        pts,
        tileFill,
        isSelected || isHovered ? '#F5DF94' : 'rgba(110, 74, 28, 0.65)',
        isSelected || isHovered ? 2.4 : 0.9,
      );

      // Color group band facing inner arena
      if (tile.colorGroup && !r.isCorner) {
        const pal = COLOR_GROUP_PALETTES[tile.colorGroup];
        const frac = 0.25;
        let bx0 = r.minX;
        let bx1 = r.maxX;
        let bz0 = r.minZ;
        let bz1 = r.maxZ;
        if (r.edge === 'bottom') bz1 = r.minZ + r.depth * frac;
        else if (r.edge === 'top') bz0 = r.maxZ - r.depth * frac;
        else if (r.edge === 'left') bx0 = r.maxX - r.width * frac;
        else if (r.edge === 'right') bx1 = r.minX + r.width * frac;

        const bandPts = [
          proj(bx0, 0.01, bz1),
          proj(bx1, 0.01, bz1),
          proj(bx1, 0.01, bz0),
          proj(bx0, 0.01, bz0),
        ];
        drawProjectedPoly(ctx, bandPts, pal.hex);
      }

      // Owner stripe
      if (ownerColor) {
        const midPt = proj(r.centerX, 0.012, r.centerZ);
        ctx.fillStyle = ownerColor;
        ctx.beginPath();
        ctx.arc(midPt.x, midPt.y + 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Compact crisp tile title
      const labelPt = proj(r.centerX, 0.012, r.centerZ);
      ctx.fillStyle = prop?.mortgaged ? '#991B1B' : '#1C1917';
      ctx.font = `700 ${Math.max(8, Math.round(widthCss * 0.0115))}px Inter, system-ui, sans-serif`;
      ctx.fillText(tile.shortNameVi.slice(0, 11), labelPt.x, labelPt.y - 2, 44);
      if (typeof tile.price === 'number') {
        ctx.fillStyle = '#57534E';
        ctx.font = `700 ${Math.max(7, Math.round(widthCss * 0.01))}px Inter, system-ui, sans-serif`;
        ctx.fillText(formatVndK(tile.price), labelPt.x, labelPt.y + 8, 40);
      }
    }

    // 4. Stacked 3D Co Hoi & Khi Van Card Decks (with spotlight glow lift)
    const spotDeck = snap.cardSpotlight?.deck ?? null;
    const deckPulse = snap.reducedMotion
      ? 0.9
      : 0.72 + 0.28 * Math.sin(sim.elapsed * 5.8);
    drawProjectedBox(
      ctx,
      CHANCE_DECK_POS[0],
      0.01 + (spotDeck === 'chance' ? 0.06 : 0),
      CHANCE_DECK_POS[2],
      1.35,
      0.18,
      0.92,
      spotDeck === 'chance' ? '#EA580C' : '#9A3412',
      '#E5D7B8',
      '#C9B68C',
      spotDeck === 'chance' ? '#FEF08A' : '#F5DF94',
    );
    drawProjectedBox(
      ctx,
      CHEST_DECK_POS[0],
      0.01 + (spotDeck === 'community_chest' ? 0.06 : 0),
      CHEST_DECK_POS[2],
      1.35,
      0.18,
      0.92,
      spotDeck === 'community_chest' ? '#0284C7' : '#075985',
      '#E5D7B8',
      '#C9B68C',
      spotDeck === 'community_chest' ? '#7DD3FC' : '#F5DF94',
    );

    // 4b. Co Hoi / Khi Van Spotlight Beacon Ring over landed tile + pulsing deck halo
    if (snap.cardSpotlight) {
      const spot = snap.cardSpotlight;
      const r = getTileWorldRect(spot.tileIndex);
      const deckPos = getSpotlightDeckPos(spot.deck);
      const { tileRgb, deckRgb } = getSpotlightColors(spot);
      const tileCss = `rgb(${Math.round(tileRgb[0] * 255)}, ${Math.round(tileRgb[1] * 255)}, ${Math.round(tileRgb[2] * 255)})`;
      const deckCss = `rgb(${Math.round(deckRgb[0] * 255)}, ${Math.round(deckRgb[1] * 255)}, ${Math.round(deckRgb[2] * 255)})`;
      const pitchRatio = Math.max(0.38, Math.sin(sim.pitch));

      const tilePts = [
        proj(r.minX, 0.018, r.maxZ),
        proj(r.maxX, 0.018, r.maxZ),
        proj(r.maxX, 0.018, r.minZ),
        proj(r.minX, 0.018, r.minZ),
      ];
      ctx.save();
      ctx.globalAlpha = 0.34 * deckPulse;
      drawProjectedPoly(ctx, tilePts, tileCss);
      ctx.globalAlpha = 0.95 * deckPulse;
      drawProjectedPoly(ctx, tilePts, undefined, tileCss, 3.2);

      const tileCenter = proj(r.centerX, 0.02, r.centerZ);
      const tileEdge = proj(r.centerX + 0.95, 0.02, r.centerZ);
      const tileRad = Math.max(
        14,
        Math.hypot(tileEdge.x - tileCenter.x, tileEdge.y - tileCenter.y),
      );
      ctx.strokeStyle = tileCss;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(
        tileCenter.x,
        tileCenter.y,
        tileRad,
        tileRad * pitchRatio,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();

      const deckCenter = proj(deckPos[0], 0.02, deckPos[2]);
      const deckEdge = proj(deckPos[0] + 1.15, 0.02, deckPos[2]);
      const deckRad = Math.max(
        18,
        Math.hypot(deckEdge.x - deckCenter.x, deckEdge.y - deckCenter.y),
      );
      ctx.strokeStyle = deckCss;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(
        deckCenter.x,
        deckCenter.y,
        deckRad,
        deckRad * pitchRatio,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }

    // 5. Expanding Ground Shockwave Rings
    for (const ring of vfx.rings) {
      if (!ring.active) continue;
      const t = ring.age / ring.life;
      const pt = proj(ring.x, 0.02, ring.z);
      const edgePt = proj(ring.x + 0.3 + t * ring.maxRadius, 0.02, ring.z);
      const radPx = Math.max(4, Math.hypot(edgePt.x - pt.x, edgePt.y - pt.y));
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
      ctx.strokeStyle = `rgb(${Math.round(ring.r * 255)}, ${Math.round(ring.g * 255)}, ${Math.round(ring.b * 255)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(
        pt.x,
        pt.y,
        radPx,
        radPx * Math.max(0.38, Math.sin(sim.pitch)),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }

    // 6. Painter-Sorted 3D Dynamic Entities (Buildings, Dice, Tokens, Jail Bars, Particles)
    const drawList: DrawableItem[] = [];

    // Houses & Hotels
    for (let i = 0; i < 40; i += 1) {
      const prop = snap.gameState.properties[i];
      if (!prop || (!prop.hotel && prop.houses <= 0)) continue;
      if (prop.hotel) {
        const slots = getTileBuildingSlots(i, 1, true);
        if (slots[0]) {
          const drop = vfx.evaluateBuildingDrop(`${i}:hotel`);
          const p = proj(slots[0].x, 0.2 + drop.yOffset, slots[0].z);
          drawList.push({
            depth: p.ndcZ,
            draw: (c) =>
              drawProjectedBox(
                c,
                slots[0].x,
                0.01 + drop.yOffset,
                slots[0].z,
                0.34 * drop.scaleXZ,
                0.38 * drop.scaleY,
                0.22 * drop.scaleXZ,
                '#DC2626',
                '#991B1B',
                '#7F1D1D',
                '#F5DF94',
              ),
          });
        }
      } else {
        const slots = getTileBuildingSlots(i, prop.houses, false);
        slots.forEach((s, hIdx) => {
          const drop = vfx.evaluateBuildingDrop(`${i}:h${hIdx}`);
          const p = proj(s.x, 0.12 + drop.yOffset, s.z);
          drawList.push({
            depth: p.ndcZ,
            draw: (c) =>
              drawProjectedBox(
                c,
                s.x,
                0.01 + drop.yOffset,
                s.z,
                0.18 * drop.scaleXZ,
                0.22 * drop.scaleY,
                0.18 * drop.scaleXZ,
                '#16A34A',
                '#15803D',
                '#14532D',
                '#FEF3C7',
              ),
          });
        });
      }
    }

    // 3D Tumbling Dice
    for (let i = 0; i < 2; i += 1) {
      const die = sim.dice[i];
      const p = proj(die.x, die.y, die.z);
      drawList.push({
        depth: p.ndcZ,
        draw: (c) => {
          const size = DIE_HALF_SIZE * 2;
          drawProjectedBox(
            c,
            die.x,
            Math.max(0.01, die.y - DIE_HALF_SIZE),
            die.z,
            size,
            size,
            size,
            '#FFFBEB',
            '#EFE2C4',
            '#DCC89D',
            '#C9A234',
          );
          const topPt = proj(die.x, die.y + DIE_HALF_SIZE, die.z);
          const pips = DIE_PIP_2D[die.value] ?? DIE_PIP_2D[1];
          const isCrimson = die.value === 1 || die.value === 4;
          c.fillStyle = isCrimson ? '#B91C1C' : '#1C1917';
          for (const [u, v] of pips) {
            c.beginPath();
            c.arc(
              topPt.x + u * 8.5,
              topPt.y + v * 6.2,
              die.value === 1 ? 3.2 : 2.1,
              0,
              Math.PI * 2,
            );
            c.fill();
          }
        },
      });
    }

    // Player Token Figurines
    snap.gameState.players.forEach((player, idx) => {
      if (player.bankrupt) return;
      const tok = sim.tokens.get(player.id);
      if (!tok) return;
      const accent = getPlayerAccentColor(player, idx);
      const isActive = player.id === snap.activePlayerId;
      const spec = TOKEN_BY_ID[player.tokenId] ?? TOKEN_BY_ID.nonla;
      const img = assets.get(BOARD_MEDIA.tokens[player.tokenId]);
      const basePt = proj(tok.x, tok.y + 0.02, tok.z);
      const headPt = proj(tok.x, tok.y + 0.56, tok.z);

      drawList.push({
        depth: basePt.ndcZ,
        draw: (c) => {
          if (isActive) {
            c.beginPath();
            c.ellipse(basePt.x, basePt.y, 18, 10, 0, 0, Math.PI * 2);
            c.strokeStyle = 'rgba(245, 223, 148, 0.9)';
            c.lineWidth = 2.4;
            c.stroke();
          }
          // Brass pedestal
          c.beginPath();
          c.ellipse(
            basePt.x,
            basePt.y,
            11 * tok.scaleXZ,
            6.5,
            0,
            0,
            Math.PI * 2,
          );
          c.fillStyle = accent;
          c.fill();
          c.strokeStyle = '#F5DF94';
          c.lineWidth = 1.6;
          c.stroke();

          // Upright circular figurine medallion
          const rad = isActive ? 16 : 13.5;
          c.save();
          c.beginPath();
          c.arc(headPt.x, headPt.y, rad, 0, Math.PI * 2);
          c.fillStyle = '#FFFBEB';
          c.fill();
          c.clip();
          if (img) {
            c.drawImage(img, headPt.x - rad, headPt.y - rad, rad * 2, rad * 2);
          } else {
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.font = `${Math.round(rad * 1.25)}px sans-serif`;
            c.fillText(spec.emojiFallback, headPt.x, headPt.y + 1);
          }
          c.restore();

          c.beginPath();
          c.arc(headPt.x, headPt.y, rad, 0, Math.PI * 2);
          c.strokeStyle = isActive ? '#F5DF94' : accent;
          c.lineWidth = isActive ? 2.8 : 2.1;
          c.stroke();
        },
      });
    });

    // Slamming Iron Jail Bars on Tile 10
    if (vfx.jailBars.visibility > 0.05) {
      const jr = getTileWorldRect(10);
      const cx = jr.centerX + 0.22;
      const cz = jr.centerZ - 0.22;
      const p = proj(cx, vfx.jailBars.dropY + 0.4, cz);
      drawList.push({
        depth: p.ndcZ,
        draw: (c) => {
          c.strokeStyle = 'rgba(30, 34, 40, 0.92)';
          c.lineWidth = 2.4;
          for (const ox of [-0.32, -0.1, 0.12, 0.32]) {
            const bot = proj(cx + ox, vfx.jailBars.dropY + 0.02, cz + 0.32);
            const top = proj(
              cx + ox,
              vfx.jailBars.dropY + 0.88 * vfx.jailBars.visibility,
              cz + 0.32,
            );
            c.beginPath();
            c.moveTo(bot.x, bot.y);
            c.lineTo(top.x, top.y);
            c.stroke();
          }
        },
      });
    }

    // Active VFX Particles (Coins, Bezier Beams, Sparks, Confetti)
    for (let i = 0; i < vfx.activeParticleCount; i += 1) {
      const base = i * PARTICLE_INSTANCE_STRIDE;
      const px = vfx.instanceData[base];
      const py = vfx.instanceData[base + 1];
      const pz = vfx.instanceData[base + 2];
      const scale = vfx.instanceData[base + 3];
      const alpha = vfx.instanceData[base + 5];
      const r = Math.round(vfx.instanceData[base + 7] * 255);
      const g = Math.round(vfx.instanceData[base + 8] * 255);
      const b = Math.round(vfx.instanceData[base + 9] * 255);
      const p = proj(px, py, pz);
      if (!p.visible) continue;
      drawList.push({
        depth: p.ndcZ,
        draw: (c) => {
          c.save();
          c.globalAlpha = alpha;
          c.fillStyle = `rgb(${r}, ${g}, ${b})`;
          c.beginPath();
          c.arc(p.x, p.y, Math.max(2.2, scale * 28), 0, Math.PI * 2);
          c.fill();
          c.restore();
        },
      });
    }

    drawList.sort((a, b) => b.depth - a.depth);
    for (const item of drawList) {
      item.draw(ctx);
    }

    ctx.restore();
  };

  return {
    backend: 'canvas2d',

    resize(width, height, dpr) {
      widthCss = Math.max(1, width);
      heightCss = Math.max(1, height);
      dprScale = dpr;
      const nextW = Math.max(1, Math.round(widthCss * dprScale));
      const nextH = Math.max(1, Math.round(heightCss * dprScale));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      sim.resize(widthCss, heightCss);
      dirty = true;
    },

    syncState(nextSnap) {
      snapshot = nextSnap;
      isDark = nextSnap.isDark;
      sim.syncState(nextSnap);
      vfx.syncStateAndEvents(
        nextSnap.gameState,
        nextSnap.recentEvents,
        nextSnap.reducedMotion,
        nextSnap.gameSpeed,
        nextSnap.cardSpotlight !== undefined,
      );
      vfx.syncCardSpotlight(
        nextSnap.cardSpotlight,
        nextSnap.gameState,
        nextSnap.reducedMotion,
      );
      dirty = true;
    },

    stepAndRender(nowMs, isIdleFrame) {
      if (disposed || !snapshot) return false;
      const dt =
        lastFrameMs > 0
          ? Math.min(0.05, Math.max(0.004, (nowMs - lastFrameMs) / 1000))
          : 0.016;
      lastFrameMs = nowMs;

      const simActive = sim.step(dt, snapshot, vfx);
      const vfxActive = vfx.step(
        dt,
        snapshot.gameState.phase === 'game_over',
        snapshot.reducedMotion,
      );
      const spotlightActive = Boolean(
        snapshot.cardSpotlight && !snapshot.reducedMotion,
      );
      const activelyMoving = simActive || vfxActive || spotlightActive;

      if (callbacks.onCalloutChange) {
        const call = vfx.activeCallout;
        if (call) {
          const prog = call.age / call.life;
          const p = sim.projectToScreen([
            call.worldPos[0],
            call.worldPos[1] + prog * 0.9,
            call.worldPos[2],
          ]);
          const op =
            prog < 0.14 ? prog / 0.14 : prog > 0.72 ? (1 - prog) / 0.28 : 1;
          callbacks.onCalloutChange({
            visible: p.visible && op > 0.02,
            text: call.text,
            subText: call.subText,
            variant: call.variant,
            screenX: p.x,
            screenY: p.y,
            opacity: op,
          });
        } else {
          callbacks.onCalloutChange({
            visible: false,
            text: '',
            subText: '',
            variant: 'gold',
            screenX: 0,
            screenY: 0,
            opacity: 0,
          });
        }
      }

      if (activelyMoving || dirty || !isIdleFrame) {
        renderFrame(snapshot);
        dirty = false;
      }

      return activelyMoving;
    },

    orbitBy(deltaYaw, deltaPitch) {
      sim.orbitBy(deltaYaw, deltaPitch);
      callbacks.onManualOrbitStart?.();
      dirty = true;
    },

    zoomBy(deltaDistance) {
      sim.zoomBy(deltaDistance);
      dirty = true;
    },

    rotateQuarterTurn() {
      sim.rotateQuarterTurn();
      dirty = true;
    },

    resetView() {
      sim.resetView();
      dirty = true;
    },

    setTheme(nextDark) {
      isDark = nextDark;
      dirty = true;
    },

    pickAt(localX, localY) {
      return sim.pickAt(localX, localY);
    },

    setHoveredPick(pick, screenX, screenY) {
      const changed =
        pick?.kind !== hoveredPick?.kind ||
        (pick?.kind === 'tile' &&
          hoveredPick?.kind === 'tile' &&
          pick.tileId !== hoveredPick.tileId);
      hoveredPick = pick;
      if (changed) dirty = true;
      callbacks.onHoverChange?.({
        visible: Boolean(pick),
        tileId: pick?.kind === 'tile' ? pick.tileId : null,
        isDiceTray: pick?.kind === 'dice_tray',
        screenX,
        screenY,
      });
    },

    markDirty() {
      dirty = true;
    },

    dispose() {
      disposed = true;
      unsubscribeAssets();
    },
  };
}
