import type { OffBooksToolId, PlayState } from "../app-types";
import type { PlayActionContext } from "./play-actions";

function setReviewSelection(play: PlayState, gigId: string): boolean {
  if (!play.offBooksBoard) {
    return false;
  }
  const next = play.offBooksBoard.jobs.find((job) => job.id === gigId);
  if (!next) {
    return false;
  }
  play.offBooksBoard.selectedId = next.id;
  play.offBooksBoard.tool = null;
  play.offBooksJob = { ...next };
  play.offBooksLastSettlement = null;
  play.offBooksPhase = "review";
  return true;
}

export function pickGig(context: PlayActionContext, gigId: string): void {
  const { play } = context.state;
  if (play.stage !== "off-books" || play.offBooksPhase !== "board") {
    return;
  }
  if (!setReviewSelection(play, gigId)) {
    return;
  }
  context.persistProgress();
  context.navigateToCurrentState();
}

export function chooseTool(context: PlayActionContext, toolId: OffBooksToolId | null): void {
  const { play } = context.state;
  if (play.stage !== "off-books" || play.offBooksPhase !== "review" || !play.offBooksBoard) {
    return;
  }
  if (play.offBooksBoard.tool === toolId) {
    return;
  }
  if (toolId === null) {
    play.offBooksBoard.tool = null;
    context.persistProgress();
    context.navigateToCurrentState();
    return;
  }

  play.offBooksBoard.tool = toolId;
  context.persistProgress();
  context.navigateToCurrentState();
}

export function backToBoard(context: PlayActionContext): void {
  const { play } = context.state;
  if (play.stage !== "off-books" || play.offBooksPhase !== "review") {
    return;
  }

  play.offBooksPhase = "board";
  play.offBooksJob = null;
  if (play.offBooksBoard) {
    play.offBooksBoard.tool = null;
  }
  context.persistProgress();
  context.navigateToCurrentState();
}
