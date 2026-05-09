/**
 * Spin timing orchestration with backend-locked outcomes.
 */

import type { AppState, SlotMachineState } from "../app-types";
import type { PlayActionContext } from "../actions";
import { notifyGatchaReelsState } from "../phaser/gatcha-reels-phaser";
import {
  applySlotSpinSettleResponse,
  applySlotSpinStartResponse,
} from "../tiktok-backend-sync";
import {
  clampBet,
  SLOT_MIN_BET,
  SLOT_BET_STEP,
  symbolEmoji,
} from "./logic";

const REEL_GAP_MS = 320;
const SPIN_TAIL_MS = 520;

function randomId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}:${crypto.randomUUID()}`;
  }
  return `${prefix}:${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

const timerIds: number[] = [];

function clearTimers(): void {
  while (timerIds.length > 0) {
    const id = timerIds.pop();
    if (id !== undefined) {
      window.clearTimeout(id);
    }
  }
}

function schedule(cb: () => void, ms: number): void {
  const id = window.setTimeout(() => {
    cb();
  }, ms);
  timerIds.push(id);
}

export function cancelSlotTimers(): void {
  clearTimers();
}

export function canAdjustBet(s: SlotMachineState): boolean {
  return s.phase === "ready" || s.phase === "next_spin";
}

export function canSpin(s: SlotMachineState, freeSlotSpins = 0): boolean {
  const canPay = s.coins >= s.bet || freeSlotSpins > 0;
  return (s.phase === "ready" || s.phase === "next_spin") && canPay && s.bet >= SLOT_MIN_BET;
}

export function canContinueResult(s: SlotMachineState): boolean {
  return s.phase === "result";
}

export function bumpBet(slot: SlotMachineState, steps: number): void {
  if (!canAdjustBet(slot)) {
    return;
  }

  slot.bet = clampBet(slot.bet + steps * SLOT_BET_STEP, slot.coins);
}

export function applyMaxBet(slot: SlotMachineState): void {
  if (!canAdjustBet(slot)) {
    return;
  }

  slot.bet = clampBet(Number.MAX_SAFE_INTEGER, slot.coins);
}

export async function enqueueSlotSpin(ctx: {
  context: PlayActionContext;
  state: AppState;
  render: () => void;
}): Promise<void> {
  const slot = ctx.state.gatchaSlot;
  const freeSpins = ctx.state.hubEngagement.freeSlotSpins;

  if (!canSpin(slot, freeSpins)) {
    if (slot.coins < slot.bet && freeSpins <= 0) {
      slot.toastError = "Not enough coins.";
      slot.lastNpcLine = { key: "slotNpcBumpBankroll" };
      ctx.render();
      window.setTimeout(() => {
        const s = ctx.state.gatchaSlot;
        if (s.toastError === "Not enough coins.") {
          s.toastError = null;
          ctx.render();
        }
      }, 2600);
    }

    return;
  }

  clearTimers();

  slot.toastError = null;
  slot.phase = "spin_pending";
  slot.lastNpcLine = { key: "slotNpcSpinPending" };
  ctx.render();

  try {
    const response = await ctx.context.backend.startSlotSpin(slot.bet);
    applySlotSpinStartResponse(ctx.state, response);
    ctx.context.persistProgress();
    ctx.render();

    const activeSlot = ctx.state.gatchaSlot;
    const tier = response.slot.lockedTier;
    const displayPayout = response.slot.pendingPayoutCoins;

    schedule(() => {
      activeSlot.phase = "reel_stopping";
      revealReel(activeSlot, 0);
      activeSlot.lastNpcLine = { key: "slotNpcStoppingReel1" };
      notifyGatchaReelsState(activeSlot);

      schedule(() => {
        revealReel(activeSlot, 1);
        activeSlot.lastNpcLine = { key: "slotNpcStoppingReel2" };
        notifyGatchaReelsState(activeSlot);

        schedule(() => {
          revealReel(activeSlot, 2);
          activeSlot.reelsSpinning = false;
          activeSlot.phase = "result";

          activeSlot.lastNpcLine =
            tier === "lose"
              ? { key: "slotNpcResultLose" }
              : { key: "slotNpcResultWin", vars: { n: displayPayout } };

          notifyGatchaReelsState(activeSlot);
          ctx.render();
        }, REEL_GAP_MS);
      }, REEL_GAP_MS);
    }, SPIN_TAIL_MS);
  } catch (error) {
    slot.phase = "ready";
    slot.reelsSpinning = false;
    slot.toastError =
      error instanceof Error && error.message.trim()
        ? error.message
        : "Failed to start the spin.";
    ctx.context.recordBeat(slot.toastError);
    ctx.render();
  }
}

function copyMask(m: readonly [boolean, boolean, boolean]): [boolean, boolean, boolean] {
  return [m[0], m[1], m[2]];
}

function revealReel(slot: SlotMachineState, idx: 0 | 1 | 2): void {
  if (!slot.lockedSymbols) {
    return;
  }

  const m = copyMask(slot.reelsStoppedMask);
  m[idx] = true;

  const ds: [
    SlotMachineState["displaySymbols"][0],
    SlotMachineState["displaySymbols"][1],
    SlotMachineState["displaySymbols"][2],
  ] = [slot.displaySymbols[0], slot.displaySymbols[1], slot.displaySymbols[2]];
  ds[idx] = slot.lockedSymbols[idx];
  slot.displaySymbols = ds;

  slot.reelsStoppedMask = m;
}

export async function settleCurrentSpin(params: {
  context: PlayActionContext;
  state: AppState;
  slot: SlotMachineState;
  render: () => void;
}): Promise<boolean> {
  const { context, state, slot, render } = params;
  if (slot.phase !== "result") {
    return false;
  }

  const spinId = slot.spinId;
  slot.phase = "settlement";
  render();

  if (!spinId || !slot.lockedTier || !slot.lockedSymbols) {
    finalizeNextSpinQuiet(slot);
    render();
    return true;
  }

  try {
    const response = await context.backend.settleSlotSpin(
      spinId,
      randomId("slot-settle"),
    );
    applySlotSpinSettleResponse(state, response);
    slot.lastNpcLine =
      response.reward.finalPayout > 0
        ? {
            key: "slotNpcVaultedWin",
            vars: {
              payout: response.reward.finalPayout,
              sym: symbolEmoji(slot.lockedSymbols[1]),
            },
          }
        : { key: "slotNpcVaultedEven" };
    context.persistProgress();
    render();
    return true;
  } catch (error) {
    slot.phase = "result";
    slot.lastNpcLine = { key: "slotNpcSettlementReplay" };
    slot.toastError =
      error instanceof Error && error.message.trim()
        ? error.message
        : "Failed to settle the spin.";
    context.recordBeat(slot.toastError);
    render();
    return false;
  }
}

function finalizeRoundMetadata(slot: SlotMachineState): void {
  slot.pendingPayoutCoins = 0;
  slot.spinId = null;
  slot.reelsStoppedMask = [true, true, true];
  slot.bet = clampBet(slot.bet, slot.coins);
}

function finalizeNextSpinQuiet(slot: SlotMachineState): void {
  finalizeRoundMetadata(slot);
  slot.lastNpcLine = null;
  slot.phase = "next_spin";
}
