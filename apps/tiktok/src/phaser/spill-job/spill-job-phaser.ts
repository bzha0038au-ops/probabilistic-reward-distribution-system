import Phaser from "phaser";

import type { PlayActionContext } from "../../actions/play-actions";
import type { AppState } from "../../app-types";
import { tr } from "../../i18n/catalog";
import { settleSpillJobRound } from "../../actions/spill-job-actions";
import { clampPhaserBootSize } from "../phaser-boot-helpers";
import { SpillJobCapScene } from "./spill-job-cap-scene";
import { SpillJobCutsceneScene } from "./spill-job-cutscene-scene";
import { SpillJobPourScene, SPILL_JOB_REGISTRY_KEY } from "./spill-job-pour-scene";
import type { SpillJobPourPayload } from "./spill-job-pour-scene";

let spillJobGame: Phaser.Game | null = null;
let spillJobBootVersion = 0;

export function destroySpillJobPhaser(): void {
  spillJobBootVersion += 1;
  if (spillJobGame) {
    spillJobGame.destroy(true);
    spillJobGame = null;
  }
}

export interface SyncSpillJobPhaserOptions {
  state: AppState;
  getActionContext: () => PlayActionContext;
  render: () => void;
}

export function syncSpillJobPhaser(appRoot: HTMLElement, options: SyncSpillJobPhaserOptions): void {
  if (options.state.play.stage !== "spill-job") {
    destroySpillJobPhaser();
    return;
  }

  const host = appRoot.querySelector<HTMLElement>('[data-phaser-host="spill-job"]');
  if (!host) {
    return;
  }

  if (
    options.state.play.spillJobLastSettlement !== null ||
    options.state.play.spillJobSettlementPending ||
    options.state.play.spillJobPendingMetrics !== null
  ) {
    destroySpillJobPhaser();
    return;
  }

  destroySpillJobPhaser();

  const rect = host.getBoundingClientRect();
  const { w, h } = clampPhaserBootSize(Math.floor(rect.width), Math.floor(rect.height), 320, 280);

  const locale = options.state.locale;

  const payload: SpillJobPourPayload = {
    targetFill01: 0.82,
    capSwipesNeeded: 4,
    pourSpeed: 1,
    strings: {
      capHint: tr(locale, "spillJobCapHint"),
      capProgress: tr(locale, "spillJobCapProgress"),
      cutsceneCaption: tr(locale, "spillJobCutsceneCaption"),
      cutsceneSkip: tr(locale, "spillJobCutsceneSkip"),
      pourHint: tr(locale, "spillJobPourHint"),
      perfect: tr(locale, "spillJobResultPerfect"),
      good: tr(locale, "spillJobResultGood"),
      bad: tr(locale, "spillJobResultBad"),
      overflow: tr(locale, "spillJobResultOverflow"),
    },
    completeRound: (metrics): void => {
      void settleSpillJobRound(options.getActionContext(), metrics);
    },
  };

  const bootVersion = spillJobBootVersion;

  const boot = (): void => {
    if (bootVersion !== spillJobBootVersion) {
      return;
    }
    spillJobGame = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: host,
      width: w,
      height: h,
      transparent: true,
      banner: false,
      render: { roundPixels: true },
      scale: {
        mode: Phaser.Scale.NONE,
        width: w,
        height: h,
        autoCenter: Phaser.Scale.NO_CENTER,
      },
    });

    spillJobGame.registry.set(SPILL_JOB_REGISTRY_KEY, payload);
    spillJobGame.scene.add("SpillJobCap", SpillJobCapScene, false);
    spillJobGame.scene.add("SpillJobCutscene", SpillJobCutsceneScene, false);
    spillJobGame.scene.add("SpillJobPour", SpillJobPourScene, false);
    spillJobGame.scene.start("SpillJobCap");
  };

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(boot);
  });
}
