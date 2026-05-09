import type { PlayActionContext } from "../actions";
import { revealOpeningStrip, revealSlot } from "../actions";
import {
  scratchLotteryCompleteMask,
  scratchLotteryNotifyScratchStart,
  scratchLotterySyncProgress,
} from "../actions/scratch-lottery-actions";
import { requestPhaserFeedback } from "../phaser/feedback-bridge";
import { mountScratchCard, mountScratchSurface } from "../scratch-card";

interface ScratchControllerOptions {
  appRoot: HTMLDivElement;
  getActionContext: () => PlayActionContext;
}

function hydrateScratchLotteryCanvas(options: ScratchControllerOptions): void {
  const canvas = options.appRoot.querySelector<HTMLCanvasElement>("[data-scratch-lottery-canvas]");
  if (!canvas) {
    return;
  }

  const context = options.getActionContext();
  const { play } = context.state;
  if (play.stage !== "ticket" || !play.scratchLottery) {
    return;
  }

  const { scratchLottery } = play;
  if (scratchLottery.phase !== "card_ready" && scratchLottery.phase !== "scratching") {
    return;
  }

  const stack = canvas.parentElement;
  const panelElements = stack
    ? Array.from(stack.querySelectorAll<HTMLElement>("[data-scratch-prize-panel]"))
    : [];
  const progressCount = options.appRoot.querySelector<HTMLElement>("[data-scratch-lottery-progress-count]");

  const lotteryRevealRatio = 0.25;
  const lotteryItemRatio = 0.8;

  mountScratchCard({
    canvas,
    coverImageSrc: canvas.dataset.scratchCoverSrc,
    revealRatio: lotteryRevealRatio,
    revealTargetRatio: lotteryItemRatio,
    coverImageRects:
      panelElements.length > 0
        ? () => {
            const canvasRect = canvas.getBoundingClientRect();
            if (canvasRect.width <= 0 || canvasRect.height <= 0) {
              return null;
            }
            return panelElements
              .map((panel) => {
                const panelRect = panel.getBoundingClientRect();
                if (panelRect.width <= 0 || panelRect.height <= 0) {
                  return null;
                }
                return {
                  x: panelRect.left - canvasRect.left,
                  y: panelRect.top - canvasRect.top,
                  width: panelRect.width,
                  height: panelRect.height,
                };
              })
              .filter((rect): rect is { height: number; width: number; x: number; y: number } => rect !== null);
          }
        : undefined,
    revealTargets:
      panelElements.length > 0
        ? () => {
            const canvasRect = canvas.getBoundingClientRect();
            if (canvasRect.width <= 0 || canvasRect.height <= 0) {
              return null;
            }
            const rects = [];
            for (const panel of panelElements) {
              const panelRect = panel.getBoundingClientRect();
              if (panelRect.width <= 0 || panelRect.height <= 0) {
                continue;
              }
              const padX = panelRect.width * 0.06;
              const padY = panelRect.height * 0.06;
              rects.push({
                x: panelRect.left - canvasRect.left + padX,
                y: panelRect.top - canvasRect.top + padY,
                width: panelRect.width - padX * 2,
                height: panelRect.height - padY * 2,
              });
            }
            return rects;
          }
        : undefined,
    onScratchStart: () => {
      scratchLotteryNotifyScratchStart(context);
    },
    onProgress: (ratio) => {
      scratchLotterySyncProgress(context, ratio);
      const fill = options.appRoot.querySelector<HTMLElement>("[data-scratch-lottery-progress]");
      if (fill) {
        fill.style.width = `${Math.min(100, (ratio / lotteryRevealRatio) * 100)}%`;
      }
    },
    onTargetsProgress: (revealedCount, totalCount) => {
      if (progressCount) {
        progressCount.textContent = `${revealedCount} / ${totalCount}`;
      }
    },
    onComplete: () => {
      requestPhaserFeedback("reveal");
      scratchLotteryCompleteMask(context, options.appRoot);
    },
  });
}

export function hydrateScratchController(options: ScratchControllerOptions): void {
  const scratchCanvases = options.appRoot.querySelectorAll<HTMLCanvasElement>("[data-scratch-slot-id]");

  scratchCanvases.forEach((canvas) => {
    const slotId = Number(canvas.dataset.scratchSlotId);
    if (!Number.isFinite(slotId)) {
      return;
    }

    mountScratchCard({
      canvas,
      onComplete: () => {
        requestPhaserFeedback("reveal");
        revealSlot(options.getActionContext(), slotId);
      },
    });
  });

  const scratchBoards = options.appRoot.querySelectorAll<HTMLCanvasElement>("[data-scratch-board]");

  scratchBoards.forEach((canvas) => {
    const wrapper = canvas.parentElement;
    if (!wrapper) {
      return;
    }

    const canvasRect = canvas.getBoundingClientRect();
    const liveSlots = [0, 1, 2]
      .map((slotId) => wrapper.querySelector<HTMLElement>(`[data-slot-cell-id="${slotId}"]`))
      .filter((slot): slot is HTMLElement => slot !== null);

    if (liveSlots.length < 3) {
      return;
    }

    const revealGate = new Set<number>();
    const regions = liveSlots
      .map((slot) => {
        const slotId = Number(slot.dataset.slotCellId);
        if (!Number.isFinite(slotId)) {
          return null;
        }

        const rect = slot.getBoundingClientRect();
        return {
          id: slotId,
          x: rect.left - canvasRect.left,
          y: rect.top - canvasRect.top,
          width: rect.width,
          height: rect.height,
          threshold: 0.46,
        };
      })
      .filter((region): region is NonNullable<typeof region> => region !== null);

    if (regions.length < 3) {
      return;
    }

    mountScratchSurface({
      canvas,
      regions,
      onReveal: (regionId) => {
        revealGate.add(regionId);
        requestPhaserFeedback("spark");
        if (revealGate.size === regions.length) {
          requestPhaserFeedback("reveal");
          revealOpeningStrip(options.getActionContext());
        }
      },
    });
  });

  hydrateScratchLotteryCanvas(options);
}
