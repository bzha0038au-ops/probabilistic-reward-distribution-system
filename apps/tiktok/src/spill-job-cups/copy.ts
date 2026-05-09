import type { AppLocale, NpcPersonality, NpcSpecies, ScamIntensity } from "../app-types";
import type { NpcToleranceTier } from "./npc-roster";

interface SpillJobIntensityCopy {
  label: string;
  subtitle: string;
  heatLabel: string;
  multiplierLabel: string;
  lockLabel?: string;
}

interface SpillJobLocalePack {
  ownerWarnings: { threshold: number; line: string }[];
  personalityLabels: Record<NpcPersonality, string>;
  toleranceLabels: Record<NpcToleranceTier, string>;
  headings: {
    dirtyTitle: string;
    dirtySubtitle: string;
    shuffleTitle: string;
    shuffleSubtitle: string;
    skillTitle: string;
    skillSubtitle: string;
    suspenseTitle: string;
    suspenseBody: string;
    resultPayout: string;
    walkWith: string;
    dossierBrings: string;
    dossierTolerance: string;
    dossierDrunkLevel: string;
    dossierBet: string;
    dossierHeat: string;
    dossierRound: string;
    topStatus: string;
  };
  buttons: {
    startShuffle: string;
    letThemGuess: string;
    flipTheCups: string;
    pourAnother: string;
    runItAgain: string;
    openAgain: string;
    backToBar: string;
  };
  phaseLines: {
    shuffle: string;
    guess: string;
    walkAway: string;
    bustOut: string;
  };
  introLines: Record<NpcSpecies, string>;
  winLines: string[];
  caughtLines: string[];
  result: {
    winTitle: string;
    winBody: string;
    caughtTitle: string;
    caughtBody: string;
    walkTitle: string;
    walkBody: string;
    bustTitle: string;
    bustBody: string;
  };
  intensities: Record<ScamIntensity, SpillJobIntensityCopy>;
}

const EN_COPY: SpillJobLocalePack = {
  ownerWarnings: [
    { threshold: 95, line: "The owner's hand is already under the counter. One more slip and the bar goes dark." },
    { threshold: 75, line: "The room is getting too quiet. Smile softer and keep the cups moving." },
    { threshold: 50, line: "Eyes are sticking to your hands now. The counter is heating up." },
  ],
  personalityLabels: {
    confident: "CONFIDENT",
    teasing: "PLAYFUL",
    worn: "WEARY",
    calculating: "CALCULATING",
  },
  toleranceLabels: {
    low: "LOW",
    medium: "MEDIUM",
    high: "HIGH",
  },
  headings: {
    dirtyTitle: "HOW DIRTY DO YOU PLAY?",
    dirtySubtitle: "Higher risk, higher reward.",
    shuffleTitle: "THE SHUFFLE",
    shuffleSubtitle: "Watch closely, keep your eyes on the ball.",
    skillTitle: "RIG THE READ",
    skillSubtitle: "Hit the window if you want to bend the room.",
    suspenseTitle: "THE CALL",
    suspenseBody: "The cups stop. The crowd stops. One breath decides whether the room laughs or lunges.",
    resultPayout: "Night take",
    walkWith: "WALK WITH",
    dossierBrings: "BRINGS",
    dossierTolerance: "TOLERANCE",
    dossierDrunkLevel: "DRUNK LEVEL",
    dossierBet: "BET",
    dossierHeat: "HEAT",
    dossierRound: "ROUND",
    topStatus: "Last Pour",
  },
  buttons: {
    startShuffle: "START SHUFFLE",
    letThemGuess: "LET THEM GUESS",
    flipTheCups: "FLIP THE CUPS",
    pourAnother: "POUR ANOTHER",
    runItAgain: "RUN IT AGAIN",
    openAgain: "OPEN AGAIN",
    backToBar: "BACK TO BAR",
  },
  phaseLines: {
    shuffle: '"Slow it down, hyena. I am still tracking the ball."',
    guess: '"This one. No, that one. Quiet. Let me see it again."',
    walkAway: '"Enough for dinner. Leave before the room remembers your face."',
    bustOut: '"Out. Now."',
  },
  introLines: {
    "fox-lady": '"Three cups. Medium heat. Let us see if your hands are worth the rumor."',
    "velvet-bunny": '"Be nice and slow for me. I want to believe I can win this one."',
    "bull-bruiser": '"Three cups, no chatter. You twitch, I notice."',
    "porcupine-boss": '"Start clean. I want to know where the cheat begins."',
  },
  winLines: [
    '"Lucky pour. Set them up again, bartender."',
    '"Cute hands. Shame about the memory in this room."',
    '"One more round. I owe myself a cleaner read."',
  ],
  caughtLines: [
    '"You moved that cup. I saw it."',
    '"Where did the ball go? No. No, you switched it."',
    '"Do not grin at me. Call the owner."',
  ],
  result: {
    winTitle: "THEY MISSED",
    winBody: "Money slides across the counter. Yoyo pours another before the loser can think too hard.",
    caughtTitle: "THEY CAUGHT IT",
    caughtBody: "Glass slams the counter. Heat climbs. The whole bar holds its breath for one second too long.",
    walkTitle: "YOU WALKED",
    walkBody: "The take is enough for dinner and rent for two more days. Pocket it before the room changes its mind.",
    bustTitle: "OWNER PULLS THE PLUG",
    bustBody: "The owner kills the lights and shoves Yoyo into the alley. Tonight's cash is gone.",
  },
  intensities: {
    honest: {
      label: "HONEST",
      subtitle: "Low Heat",
      heatLabel: "Low Heat",
      multiplierLabel: "x1.0",
    },
    slight: {
      label: "SLIGHT",
      subtitle: "Low Heat",
      heatLabel: "Low Heat",
      multiplierLabel: "x1.5",
    },
    aggressive: {
      label: "AGGRESSIVE",
      subtitle: "High Heat",
      heatLabel: "High Heat",
      multiplierLabel: "x2.5",
    },
    impossible: {
      label: "IMPOSSIBLE",
      subtitle: "Extreme Heat",
      heatLabel: "Extreme Heat",
      multiplierLabel: "x5.0",
      lockLabel: "LOCKED LOOK",
    },
  },
};

const ZH_COPY: SpillJobLocalePack = {
  ownerWarnings: [
    { threshold: 95, line: "老板已经把手伸到吧台下面了。再失手一次，整间酒吧都会翻脸。" },
    { threshold: 75, line: "周围安静得不对劲了。笑浅一点，手快一点。" },
    { threshold: 50, line: "视线都黏在你手上了，吧台开始发烫。" },
  ],
  personalityLabels: {
    confident: "自信",
    teasing: "轻佻",
    worn: "疲倦",
    calculating: "算计",
  },
  toleranceLabels: {
    low: "低",
    medium: "中",
    high: "高",
  },
  headings: {
    dirtyTitle: "你敢玩多脏？",
    dirtySubtitle: "风险越高，回报越狠。",
    shuffleTitle: "洗杯局",
    shuffleSubtitle: "盯紧一点，眼睛别离开那颗球。",
    skillTitle: "偷读节奏",
    skillSubtitle: "卡准时机，就能把整间屋子的记忆掰弯。",
    suspenseTitle: "开叫",
    suspenseBody: "杯子停了，人群也停了。接下来这一口气，决定他们是笑还是扑上来。",
    resultPayout: "今晚进账",
    walkWith: "带着",
    dossierBrings: "带来",
    dossierTolerance: "容忍度",
    dossierDrunkLevel: "醉意等级",
    dossierBet: "赌注",
    dossierHeat: "热度",
    dossierRound: "回合",
    topStatus: "Last Pour",
  },
  buttons: {
    startShuffle: "开始洗杯",
    letThemGuess: "让她猜",
    flipTheCups: "掀开杯子",
    pourAnother: "再来一局",
    runItAgain: "重开今晚",
    openAgain: "重新开场",
    backToBar: "回吧台",
  },
  phaseLines: {
    shuffle: '"慢一点，鬣狗。我还盯着那颗球。"',
    guess: '"这个。不，对那个。安静点，让我再看一眼。"',
    walkAway: '"够吃饭了。趁这屋子还没想起你的脸，赶紧走。"',
    bustOut: '"滚。现在就滚。"',
  },
  introLines: {
    "fox-lady": '"三只杯子，中等火候。让我看看你的手值不值得传闻。"',
    "velvet-bunny": '"慢一点给我看嘛，我想假装自己真的能赢。"',
    "bull-bruiser": '"三只杯子，别废话。你手一抖，我就看见。"',
    "porcupine-boss": '"先玩干净点。我想知道你从哪一下开始作弊。"',
  },
  winLines: ['"算你运气好。再摆一轮，酒保。"', '"手法挺漂亮。可惜这屋子的记性不怎么好。"', '"再来一局，我得把这一局赢回来。"' ],
  caughtLines: ['"你动了那只杯子，我看见了。"', '"球去哪了？不对，是你换掉了。"', '"别冲我笑，去把老板叫来。"' ],
  result: {
    winTitle: "她猜错了",
    winBody: "钱沿着吧台滑过来。输家还没回神，Yoyo 已经先把下一杯倒上。",
    caughtTitle: "她抓到了",
    caughtBody: "酒杯砸在吧台上，热度继续往上爬。整间酒吧安静得多了一秒。",
    walkTitle: "你收手了",
    walkBody: "这笔钱够晚饭，也够再撑两天房租。趁这屋子还没翻脸，先装进口袋。",
    bustTitle: "老板断局",
    bustBody: "老板直接熄灯，把 Yoyo 拖去后巷。今晚的钱，一分不剩。",
  },
  intensities: {
    honest: {
      label: "老实",
      subtitle: "低热度",
      heatLabel: "低热度",
      multiplierLabel: "x1.0",
    },
    slight: {
      label: "轻骗",
      subtitle: "低热度",
      heatLabel: "低热度",
      multiplierLabel: "x1.5",
    },
    aggressive: {
      label: "狠骗",
      subtitle: "高热度",
      heatLabel: "高热度",
      multiplierLabel: "x2.5",
    },
    impossible: {
      label: "离谱",
      subtitle: "极限热度",
      heatLabel: "极限热度",
      multiplierLabel: "x5.0",
      lockLabel: "锁定外观",
    },
  },
};

const SPILL_JOB_COPY: Record<AppLocale, SpillJobLocalePack> = {
  en: EN_COPY,
  zh: ZH_COPY,
};

export function getSpillJobCopy(locale: AppLocale): SpillJobLocalePack {
  return SPILL_JOB_COPY[locale] ?? EN_COPY;
}

export function ownerWarningFor(heat: number, locale: AppLocale): string | null {
  const pack = getSpillJobCopy(locale);
  for (const tier of pack.ownerWarnings) {
    if (heat >= tier.threshold) {
      return tier.line;
    }
  }
  return null;
}
