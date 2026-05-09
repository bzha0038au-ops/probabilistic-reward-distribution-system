/**
 * Timed orchestration for the player_turns + dealer phases at
 * `#/play/blackjack/table`.
 *
 * Two flavours of table share this module:
 *
 *  - **Alley** (`blackjackDealerSeatId === null`, no NPC seats): classic
 *    1v1 vs the invisible house dealer. Player hand in `yoyoCards`,
 *    dealer hand in `rexCards`.
 *
 *  - **Multi-seat** (`middeck` / `penthouse`): you sit at the felt with
 *    NPCs (`blackjackTableSeats`). The dealer button rotates each round
 *    (`blackjackDealerSeatId`). Whoever is dealing has their hand in
 *    `rexCards`; non-dealing players hold their own cards in
 *    `seat.cards` (NPCs) or `yoyoCards` (you, when not dealing). The
 *    shoe is shared.
 *
 * The render-controller rebuilds DOM on every state change, so this
 * module mutates state in small visible steps and re-renders between
 * each, letting the entrance / flip animations land.
 */
import type { PlayActionContext } from "../actions/play-actions";
import type {
  BlackjackRoundResult,
  BlackjackSeat,
  BlackjackSeatOutcome,
  PlayState,
} from "../app-types";
import { playBlackjackHitSfx, playBlackjackOutcomeFromSfx } from "../audio/blackjack-sfx";
import { formatMoney } from "../game-utils";
import {
  analyzeHand,
  blackjackNaturalPayout,
  dealerMustHit,
  drawFromDeck,
  evenMoneyWinPayout,
  isNaturalBlackjack,
  npcShouldHit,
  playerTurnOrder,
  YOU_SEAT_ID,
} from "./logic";
import { creditPlayerBlackjackWin } from "../engagement/blackjack-credit";
import { emitBlackjackEngagement } from "../engagement/emit";

export const BJ_DEAL_STAGGER_MS = 150;
export const BJ_DEAL_FLY_MS = 380;
export const BJ_DEAL_TOTAL_MS = BJ_DEAL_FLY_MS + BJ_DEAL_STAGGER_MS * 4;
const HOLE_REVEAL_DELAY_MS = 240;
const HOLE_FLIP_MS = 520;
const DEALER_DRAW_MS = 720;
const DEALER_FINAL_PAUSE_MS = 480;
const NATURALS_REVEAL_MS = 900;
const NPC_THINK_MS = 540;
const NPC_BETWEEN_TURNS_MS = 360;

const timers: number[] = [];

function clearTimers(): void {
  while (timers.length > 0) {
    const id = timers.pop();
    if (id !== undefined) {
      window.clearTimeout(id);
    }
  }
}

function schedule(cb: () => void, ms: number): void {
  if (typeof window === "undefined") {
    cb();
    return;
  }
  const id = window.setTimeout(() => {
    cb();
  }, ms);
  timers.push(id);
}

export function cancelBlackjackTimers(): void {
  clearTimers();
}

function isStillSeated(ctx: PlayActionContext): boolean {
  const play = ctx.state.play;
  return (
    ctx.state.activeTab === "play" &&
    play.stage === "blackjack" &&
    play.blackjackVenuePhase === "seated"
  );
}

function isMultiSeat(play: PlayState): boolean {
  return play.blackjackTableSeats.length > 0;
}

function findSeat(play: PlayState, seatId: string): BlackjackSeat | undefined {
  return play.blackjackTableSeats.find((s) => s.id === seatId);
}

/**
 * Cards held by the seat with this id — used by NPC strategy + settle.
 * `"you"` returns `yoyoCards`; an NPC seat returns the seat's own cards;
 * `null` (only valid for the dealer) returns `rexCards`.
 */
function seatHandCards(play: PlayState, seatId: string): readonly { rank: string }[] {
  if (seatId === YOU_SEAT_ID) {
    return play.yoyoCards;
  }
  const seat = findSeat(play, seatId);
  return seat ? seat.cards : [];
}

function pushSeatCard(play: PlayState, seatId: string, card: ReturnType<typeof drawFromDeck>): void {
  if (!card) return;
  if (seatId === YOU_SEAT_ID) {
    play.yoyoCards.push({ ...card, faceDown: false });
    return;
  }
  const seat = findSeat(play, seatId);
  if (seat) {
    seat.cards.push({ ...card, faceDown: false });
  }
}

function revealAllHands(play: PlayState): void {
  play.rexCards = play.rexCards.map((c) => ({ ...c, faceDown: false }));
  play.yoyoCards = play.yoyoCards.map((c) => ({ ...c, faceDown: false }));
  for (const seat of play.blackjackTableSeats) {
    seat.cards = seat.cards.map((c) => ({ ...c, faceDown: false }));
  }
}

/**
 * Settle ONE non-dealer NPC seat against the dealer hand. Mutates the
 * seat (sets `outcome` + `netGain`) and returns the chip flow from the
 * **dealer's** point of view: `+` = dealer collects, `−` = dealer pays.
 *
 * Honours an outcome already locked in during the naturals-on-deal
 * pass; those return the corresponding delta without re-evaluating.
 *
 * Money model used here: each NPC bet is a virtual "side pot" against
 * whoever is dealing the round. Dealer collects the full bet on a
 * loss/bust (`+bet`), pays out the bet on a regular win (`−bet`), and
 * pays 3:2 profit on a non-dealer natural (`−floor(bet × 1.5)`).
 */
function settleSeatVsDealer(seat: BlackjackSeat, dealerTotal: number, dealerBust: boolean): number {
  if (seat.outcome === "blackjack") {
    return -blackjackNaturalProfit(seat.bet);
  }
  if (seat.outcome === "bust" || seat.outcome === "lose") {
    return seat.bet;
  }
  if (seat.outcome === "win") {
    return -seat.bet;
  }
  if (seat.outcome === "push") {
    return 0;
  }

  const handAnalysis = analyzeHand(seat.cards);
  if (handAnalysis.bust) {
    seat.outcome = "bust";
    seat.netGain = -seat.bet;
    return seat.bet;
  }
  if (dealerBust || handAnalysis.total > dealerTotal) {
    seat.outcome = "win";
    seat.netGain = seat.bet;
    return -seat.bet;
  }
  if (handAnalysis.total < dealerTotal) {
    seat.outcome = "lose";
    seat.netGain = -seat.bet;
    return seat.bet;
  }
  seat.outcome = "push";
  seat.netGain = 0;
  return 0;
}

/** 3:2 profit portion of a natural blackjack payout (excludes stake refund). */
function blackjackNaturalProfit(bet: number): number {
  if (bet <= 0) {
    return 0;
  }
  return Math.floor((bet * 3) / 2);
}

function youAreDealer(play: PlayState): boolean {
  return play.blackjackDealerSeatId === YOU_SEAT_ID;
}

/**
 * Mark a multi-seat round as fully resolved + emit the player-facing
 * round result line. Updates rail chips off the round-start snapshot.
 */
function finishMultiSeatRound(play: PlayState): void {
  revealAllHands(play);
  play.blackjackPhase = "result";
  play.blackjackActiveSeatId = null;

  const result = composeMultiSeatResultLine(play);
  play.blackjackRoundResult = result;
  play.blackjackLastNetGain = play.blackjackRailChips - play.blackjackRailBeforeHand;
  play.blackjackDoubleOfferAvailable = play.blackjackLastNetGain > 0;
  playBlackjackOutcomeFromSfx(result.sfx);
}

/**
 * Build the result-line copy for a multi-seat round. We anchor the line
 * on **your** outcome (player or dealer), but include a count of NPC
 * wins/losses against the round's dealer so the felt has flavour even
 * on quiet hands.
 */
function composeMultiSeatResultLine(play: PlayState): BlackjackRoundResult {
  const dealerAnalysis = analyzeHand(play.rexCards);
  const youDealing = youAreDealer(play);

  if (youDealing) {
    // Aggregate NPC outcomes from the dealer's POV.
    let won = 0;
    let lost = 0;
    let pushes = 0;
    for (const seat of play.blackjackTableSeats) {
      if (seat.outcome === "win" || seat.outcome === "blackjack") {
        lost += 1;
      } else if (seat.outcome === "lose" || seat.outcome === "bust") {
        won += 1;
      } else if (seat.outcome === "push") {
        pushes += 1;
      }
    }
    const net = play.blackjackRailChips - play.blackjackRailBeforeHand;
    if (dealerAnalysis.bust) {
      return {
        sfx: net >= 0 ? "player_win" : "house_win",
        lineKey: "bjResultYouDealBust",
        lineVars: { dt: dealerAnalysis.total, won, lost, pushes },
      };
    }
    return {
      sfx: net > 0 ? "player_win" : net < 0 ? "house_win" : "push",
      lineKey: "bjResultYouDealSettle",
      lineVars: { dt: dealerAnalysis.total, won, lost, pushes },
    };
  }

  // You are a player against the dealer (NPC dealer or alley).
  const youSeatOutcome = analyzeHand(play.yoyoCards);
  const naturalYou = isNaturalBlackjack(play.yoyoCards);
  const naturalDealer = isNaturalBlackjack(play.rexCards);

  if (naturalYou && naturalDealer) {
    return { sfx: "push_double_natural", lineKey: "bjResultPushDoubleNat" };
  }
  if (naturalDealer) {
    return { sfx: "dealer_natural", lineKey: "bjResultDealerNat" };
  }
  if (naturalYou) {
    return { sfx: "player_natural", lineKey: "bjResultPlayerNat" };
  }
  if (youSeatOutcome.bust) {
    return {
      sfx: play.blackjackDoubled ? "double_bust" : "player_bust",
      lineKey: play.blackjackDoubled ? "bjResultDoubleBust" : "bjResultPlayerBust",
      lineVars: { pt: youSeatOutcome.total },
    };
  }
  if (dealerAnalysis.bust) {
    return {
      sfx: "dealer_bust",
      lineKey: "bjResultDealerBust",
      lineVars: { dt: dealerAnalysis.total },
    };
  }
  if (youSeatOutcome.total > dealerAnalysis.total) {
    return {
      sfx: "player_win",
      lineKey: "bjResultYouWin",
      lineVars: { pt: youSeatOutcome.total, dt: dealerAnalysis.total },
    };
  }
  if (youSeatOutcome.total < dealerAnalysis.total) {
    return {
      sfx: "house_win",
      lineKey: "bjResultHouseWins",
      lineVars: { dt: dealerAnalysis.total, pt: youSeatOutcome.total },
    };
  }
  return {
    sfx: "push",
    lineKey: "bjResultPush",
    lineVars: { t: youSeatOutcome.total },
  };
}

/**
 * Settle every non-dealer seat in a multi-seat round AND apply rail flow.
 *
 *  - When YOU are dealing: aggregate NPC outcomes flow into your rail.
 *  - When you are a player: only your seat affects your rail (NPC ↔ NPC
 *    settles are flavour-only). Your stake was debited on DEAL, so a
 *    win credits `evenMoneyWinPayout(stake)` (or `blackjackNaturalPayout`
 *    on a natural), and a push refunds the stake only.
 */
function settleMultiSeatRound(play: PlayState): void {
  const dealerHand = analyzeHand(play.rexCards);
  const dealerBust = dealerHand.bust;
  const dealerNatural = isNaturalBlackjack(play.rexCards);

  let dealerNet = 0;
  for (const seat of play.blackjackTableSeats) {
    if (seat.id === play.blackjackDealerSeatId) {
      continue;
    }
    dealerNet += settleSeatVsDealer(seat, dealerHand.total, dealerBust);
  }

  if (youAreDealer(play)) {
    play.blackjackRailChips = Math.max(0, play.blackjackRailChips + dealerNet);
    return;
  }

  // You are a non-dealer player. Apply rail flow for your seat only.
  const yourBet = play.rexStake;
  if (yourBet <= 0) {
    return;
  }
  const yourHand = analyzeHand(play.yoyoCards);
  const yourNatural = isNaturalBlackjack(play.yoyoCards);

  if (yourNatural && dealerNatural) {
    play.blackjackRailChips += yourBet;
    return;
  }
  if (yourNatural) {
    creditPlayerBlackjackWin(play, blackjackNaturalPayout(yourBet));
    return;
  }
  if (dealerNatural || yourHand.bust) {
    return;
  }
  if (dealerBust || yourHand.total > dealerHand.total) {
    creditPlayerBlackjackWin(play, evenMoneyWinPayout(yourBet));
    return;
  }
  if (yourHand.total === dealerHand.total) {
    play.blackjackRailChips += yourBet;
  }
}

function finishAlleyRound(play: PlayState, result: BlackjackRoundResult): void {
  revealAllHands(play);
  play.blackjackPhase = "result";
  play.blackjackRoundResult = result;
  play.blackjackLastNetGain = play.blackjackRailChips - play.blackjackRailBeforeHand;
  play.blackjackDoubleOfferAvailable = play.blackjackLastNetGain > 0;
  playBlackjackOutcomeFromSfx(result.sfx);
}

/**
 * Settle a natural-blackjack-on-deal hand on a small delay so the deal
 * animation has time to land before the result line appears.
 *
 * Multi-seat extension: pre-mark any non-dealer seat with a natural as
 * `outcome === "blackjack"` so `settleSeatVsDealer` skips them. If the
 * dealer also has a natural the round resolves immediately; otherwise
 * we still need NPC turns + dealer turn for the remaining seats.
 *
 * Returns true when the entire round was settled on the deal (caller
 * should not transition to player turns).
 */
export function scheduleNaturalResolution(ctx: PlayActionContext): boolean {
  const play = ctx.state.play;

  if (!isMultiSeat(play)) {
    // Alley fast-path (legacy 1v1 behaviour, used by existing tests).
    const pNat = isNaturalBlackjack(play.yoyoCards);
    const dNat = isNaturalBlackjack(play.rexCards);
    if (!pNat && !dNat) {
      return false;
    }
    play.blackjackPhase = "dealer";
    clearTimers();
    schedule(() => {
      if (!isStillSeated(ctx)) {
        return;
      }
      const cur = ctx.state.play;
      if (pNat && dNat) {
        cur.blackjackRailChips += cur.rexStake;
        finishAlleyRound(cur, { sfx: "push_double_natural", lineKey: "bjResultPushDoubleNat" });
      } else if (dNat) {
        finishAlleyRound(cur, { sfx: "dealer_natural", lineKey: "bjResultDealerNat" });
      } else {
        creditPlayerBlackjackWin(cur, blackjackNaturalPayout(cur.rexStake));
        finishAlleyRound(cur, { sfx: "player_natural", lineKey: "bjResultPlayerNat" });
      }
      emitBlackjackEngagement(ctx.state, cur);
      ctx.recordBeat(`Round settled on the open: ${cur.blackjackRoundResult?.lineKey ?? "natural"}`);
      ctx.persistProgress();
      ctx.navigateToCurrentState();
    }, NATURALS_REVEAL_MS);
    return true;
  }

  // Multi-seat: detect dealer + per-seat naturals.
  const dealerNatural = isNaturalBlackjack(play.rexCards);

  // Per-seat detection (don't mutate done flag yet so render still shows
  // them as "active" until naturals reveal pause completes).
  const youNatural = !youAreDealer(play) && isNaturalBlackjack(play.yoyoCards);
  const npcNaturals = play.blackjackTableSeats.filter(
    (s) => s.id !== play.blackjackDealerSeatId && isNaturalBlackjack(s.cards),
  );

  const someoneNatural = dealerNatural || youNatural || npcNaturals.length > 0;
  if (!someoneNatural) {
    return false;
  }

  // Lock the felt to a non-actionable phase while reveal pauses.
  play.blackjackPhase = "dealer";
  play.blackjackActiveSeatId = null;

  clearTimers();
  schedule(() => {
    if (!isStillSeated(ctx)) {
      return;
    }
    const cur = ctx.state.play;

    // Mark naturals on each affected seat first.
    if (youNatural && !youAreDealer(cur)) {
      // We track your natural outcome on `blackjackRoundResult` later;
      // your status doesn't sit on a seat object.
    }
    for (const seat of cur.blackjackTableSeats) {
      if (seat.id === cur.blackjackDealerSeatId) continue;
      if (isNaturalBlackjack(seat.cards)) {
        seat.outcome = "blackjack";
        seat.done = true;
        seat.netGain = blackjackNaturalProfit(seat.bet);
      }
    }

    if (dealerNatural) {
      // Round ends now: every non-dealer who isn't ALSO natural loses.
      for (const seat of cur.blackjackTableSeats) {
        if (seat.id === cur.blackjackDealerSeatId) continue;
        if (seat.outcome === "blackjack") {
          // Push — refund stake, no profit.
          seat.outcome = "push";
          seat.netGain = 0;
        } else {
          seat.outcome = "lose";
          seat.netGain = -seat.bet;
          seat.done = true;
        }
      }
      settleMultiSeatRound(cur);
      finishMultiSeatRound(cur);
      emitBlackjackEngagement(ctx.state, cur);
      ctx.recordBeat("Dealer's natural ends the round on the deal.");
      ctx.persistProgress();
      ctx.navigateToCurrentState();
      return;
    }

    // Dealer doesn't have a natural — naturals-only seats are paid 3:2
    // and remaining seats continue into player_turns.
    cur.blackjackPhase = "dealing";
    ctx.persistProgress();
    ctx.navigateToCurrentState();
    schedule(() => beginPlayerTurns(ctx), 220);
  }, NATURALS_REVEAL_MS);

  return true;
}

/**
 * Public entry from the action layer. Decides whether the next turn is
 * yours, an NPC's, or the dealer's, and either parks waiting for input
 * or schedules an NPC tick.
 */
export function beginPlayerTurns(ctx: PlayActionContext): void {
  if (!isStillSeated(ctx)) {
    return;
  }
  const play = ctx.state.play;
  if (!isMultiSeat(play)) {
    // Alley: you are always the only player. Just enter the player phase.
    play.blackjackPhase = "player";
    play.blackjackActiveSeatId = null;
    ctx.navigateToCurrentState();
    return;
  }

  const order = playerTurnOrder(play.blackjackTableSeats, play.blackjackDealerSeatId);
  for (const seatId of order) {
    if (seatId === YOU_SEAT_ID) {
      const youDone = analyzeHand(play.yoyoCards).bust || play.yoyoCards.length === 0;
      if (!youDone) {
        play.blackjackActiveSeatId = YOU_SEAT_ID;
        play.blackjackPhase = "player";
        ctx.navigateToCurrentState();
        return;
      }
      continue;
    }
    const seat = findSeat(play, seatId);
    if (!seat || seat.done) {
      continue;
    }
    play.blackjackActiveSeatId = seatId;
    play.blackjackPhase = "player_turns";
    ctx.navigateToCurrentState();
    schedule(() => stepNpcTurn(ctx, seatId), NPC_THINK_MS);
    return;
  }

  // No seats left — dealer reveal.
  play.blackjackActiveSeatId = null;
  play.blackjackPhase = "dealer";
  ctx.navigateToCurrentState();
  startDealerTurn(ctx);
}

/**
 * Step one NPC seat by either drawing a card (if `npcShouldHit`) or
 * standing. Re-schedules itself between draws so the felt animates one
 * card at a time.
 */
function stepNpcTurn(ctx: PlayActionContext, seatId: string): void {
  if (!isStillSeated(ctx)) return;
  const play = ctx.state.play;
  if (play.blackjackPhase !== "player_turns" || play.blackjackActiveSeatId !== seatId) {
    return;
  }
  const seat = findSeat(play, seatId);
  if (!seat) {
    schedule(() => beginPlayerTurns(ctx), NPC_BETWEEN_TURNS_MS);
    return;
  }

  const analysis = analyzeHand(seat.cards);
  if (npcShouldHit(analysis)) {
    const card = drawFromDeck(play);
    if (card) {
      pushSeatCard(play, seatId, card);
      playBlackjackHitSfx();
      ctx.navigateToCurrentState();
      const next = analyzeHand(seat.cards);
      if (next.bust) {
        seat.done = true;
        seat.outcome = "bust";
        seat.netGain = -seat.bet;
        ctx.navigateToCurrentState();
        schedule(() => beginPlayerTurns(ctx), NPC_BETWEEN_TURNS_MS);
        return;
      }
      schedule(() => stepNpcTurn(ctx, seatId), NPC_THINK_MS);
      return;
    }
  }

  // NPC stands.
  seat.done = true;
  ctx.navigateToCurrentState();
  schedule(() => beginPlayerTurns(ctx), NPC_BETWEEN_TURNS_MS);
}

/** Called once all non-dealer seats have stood/busted (or it's a 1v1 stand). */
export function startDealerTurn(ctx: PlayActionContext): void {
  clearTimers();
  schedule(() => {
    if (!isStillSeated(ctx)) {
      return;
    }
    const play = ctx.state.play;
    if (play.blackjackPhase !== "dealer") {
      return;
    }
    play.rexCards = play.rexCards.map((c) => ({ ...c, faceDown: false }));
    ctx.navigateToCurrentState();
    schedule(() => drawDealerStep(ctx), HOLE_FLIP_MS);
  }, HOLE_REVEAL_DELAY_MS);
}

function drawDealerStep(ctx: PlayActionContext): void {
  if (!isStillSeated(ctx)) {
    return;
  }
  const play = ctx.state.play;
  if (play.blackjackPhase !== "dealer") {
    return;
  }

  if (!dealerMustHit(analyzeHand(play.rexCards))) {
    schedule(() => settleDealerTurn(ctx), DEALER_FINAL_PAUSE_MS);
    return;
  }

  schedule(() => {
    if (!isStillSeated(ctx)) {
      return;
    }
    const cur = ctx.state.play;
    if (cur.blackjackPhase !== "dealer") {
      return;
    }

    const next = drawFromDeck(cur);
    if (!next) {
      settleDealerTurn(ctx);
      return;
    }
    cur.rexCards.push({ ...next, faceDown: false });
    playBlackjackHitSfx();
    ctx.navigateToCurrentState();
    drawDealerStep(ctx);
  }, DEALER_DRAW_MS);
}

function settleDealerTurn(ctx: PlayActionContext): void {
  if (!isStillSeated(ctx)) {
    return;
  }
  const play = ctx.state.play;

  if (!isMultiSeat(play)) {
    // Alley fast path (legacy 1v1).
    const pa = analyzeHand(play.yoyoCards);
    const da = analyzeHand(play.rexCards);
    const bet = play.rexStake;

    if (da.bust) {
      creditPlayerBlackjackWin(play, evenMoneyWinPayout(bet));
      finishAlleyRound(play, {
        sfx: "dealer_bust",
        lineKey: "bjResultDealerBust",
        lineVars: { dt: da.total },
      });
    } else if (pa.total > da.total) {
      creditPlayerBlackjackWin(play, evenMoneyWinPayout(bet));
      finishAlleyRound(play, {
        sfx: "player_win",
        lineKey: "bjResultYouWin",
        lineVars: { pt: pa.total, dt: da.total },
      });
    } else if (pa.total < da.total) {
      finishAlleyRound(play, {
        sfx: "house_win",
        lineKey: "bjResultHouseWins",
        lineVars: { dt: da.total, pt: pa.total },
      });
    } else {
      play.blackjackRailChips += bet;
      finishAlleyRound(play, { sfx: "push", lineKey: "bjResultPush", lineVars: { t: pa.total } });
    }

    emitBlackjackEngagement(ctx.state, play);
    ctx.recordBeat(
      `Dealer settles at ${da.total}. ${play.blackjackLastNetGain >= 0 ? "+" : "-"}${formatMoney(
        Math.abs(play.blackjackLastNetGain),
      )}.`,
    );
    ctx.persistProgress();
    ctx.navigateToCurrentState();
    return;
  }

  // Multi-seat settle.
  settleMultiSeatRound(play);
  finishMultiSeatRound(play);
  emitBlackjackEngagement(ctx.state, play);
  ctx.recordBeat(
    `Round settles. ${play.blackjackLastNetGain >= 0 ? "+" : "-"}${formatMoney(
      Math.abs(play.blackjackLastNetGain),
    )}.`,
  );
  ctx.persistProgress();
  ctx.navigateToCurrentState();
}

/**
 * Mark a seat / your seat as `done`, then continue the player_turns
 * queue. Used when a player seat busts or stands. Exposed so the
 * action layer can call it from blackjackHit / blackjackStand /
 * blackjackDouble for multi-seat flows.
 */
export function finishPlayerSeatTurn(
  ctx: PlayActionContext,
  outcome?: BlackjackSeatOutcome,
): void {
  const play = ctx.state.play;
  if (!isMultiSeat(play)) {
    return;
  }
  const active = play.blackjackActiveSeatId;
  if (!active) return;
  if (active === YOU_SEAT_ID) {
    if (outcome === "bust") {
      // Settlement happens centrally in `settleMultiSeatRound` after the
      // dealer plays. Marking only locks UI state during the visual
      // hand-off to the next seat / dealer.
    }
    play.blackjackActiveSeatId = null;
  } else {
    const seat = findSeat(play, active);
    if (seat) {
      seat.done = true;
      if (outcome) {
        seat.outcome = outcome;
      }
    }
  }
  schedule(() => beginPlayerTurns(ctx), NPC_BETWEEN_TURNS_MS);
}

/**
 * Used by `blackjackHit` to inspect whether the post-hit hand busts in a
 * multi-seat context (so the action layer doesn't need to re-implement
 * settlement).
 */
export { isMultiSeat, settleMultiSeatRound };
