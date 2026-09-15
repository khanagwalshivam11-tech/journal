import {
  ReflectionCategory,
  ReflectionEntry,
  RepeatedMistakeSummary,
  KeyLessonSummary,
  PositiveBehaviorSummary,
} from "../types";

export interface ClassificationResult {
  category: ReflectionCategory;
  themeTag: string;
  actionableReminder?: string;
  confidence: number;
}

// -------------------------------------------------------------
// Semantic Mistake Clusters
// -------------------------------------------------------------
interface MistakePattern {
  theme: string;
  keywords: RegExp[];
  reminder: string;
}

const MISTAKE_PATTERNS: MistakePattern[] = [
  {
    theme: "Entering Before Confirmation",
    keywords: [
      /\b(enter(ed)?|jump(ed)?|got\s+in)\s+(too\s+)?early\b/i,
      /\b(didn'?t|did\s+not|never)\s+wait\s+(for\s+)?(confirmation|bos|mss|break|close|sweep|retest)\b/i,
      /\bbefore\s+(any\s+)?(confirmation|bos|mss|break|candle\s+close)\b/i,
      /\bno\s+confirmation\b/i,
      /\bjumped\s+(into\s+the\s+trade\s+)?early\b/i,
      /\bpremature\s+(entry|execution)\b/i,
      /\brushed\s+(in|entry)\b/i,
      /\btrigger\s+happy\b/i,
      /\bfront[- ]?running\b/i,
    ],
    reminder: "Before your next trade, wait for your confirmation trigger.",
  },
  {
    theme: "Moving Stop Loss Emotionally",
    keywords: [
      /\bmov(ed|ing)\s+(my\s+)?(sl|stop|stop\s*loss)\b/i,
      /\b(widened|widen|pushed)\s+(my\s+)?(sl|stop|risk)\b/i,
      /\bpanicked\s+and\s+moved\s+(sl|stop)\b/i,
      /\bshould\s+(not|never)\s+move\s+sl\b/i,
      /\bremoved\s+(my\s+)?(sl|stop)\b/i,
      /\btrailed\s+stop\s+too\s+tight\b/i,
    ],
    reminder: "Set your stop loss once and accept the risk — never move or widen it emotionally.",
  },
  {
    theme: "Overtrading & Forcing Setups",
    keywords: [
      /\bover[- ]?trad(ing|ed)\b/i,
      /\bforc(ed|ing)\s+(trades?|setups?)\b/i,
      /\btoo\s+many\s+trades\b/i,
      /\brevenge\s+trad(ing|ed)?\b/i,
      /\btrading\s+(out\s+of\s+)?boredom\b/i,
      /\bshould\s+have\s+stopped\s+after\b/i,
      /\btraded\s+outside\s+(my\s+)?session\b/i,
    ],
    reminder: "Stick strictly to your daily trade limit. If there is no A+ setup, protect your capital.",
  },
  {
    theme: "Chasing Price / FOMO",
    keywords: [
      /\bfomo\b/i,
      /\bchas(ed|ing)\s+(price|candle|market|pump|dump)\b/i,
      /\bbought\s+(the\s+)?(top|high)\b/i,
      /\bsold\s+(the\s+)?(bottom|low)\b/i,
      /\bfear\s+of\s+missing\s+out\b/i,
      /\blate\s+entry\b/i,
      /\bjumped\s+in\s+late\b/i,
    ],
    reminder: "Never chase an expanded market. If you missed the entry, wait for the next setup.",
  },
  {
    theme: "Ignoring Liquidity Sweep & Structure",
    keywords: [
      /\bignor(ed|ing)\s+(the\s+)?liquidity\s+(sweep|grab|pool)\b/i,
      /\bfought\s+(the\s+)?(trend|structure)\b/i,
      /\bagainst\s+(the\s+)?(trend|bias|structure)\b/i,
      /\bcounter[- ]?trend\b/i,
      /\bdid(n't|\s+not)\s+check\s+(htf|higher\s+timeframe)\b/i,
      /\bwrong\s+(market\s+)?structure\b/i,
      /\bmissed\s+(the\s+)?liquidity\s+sweep\b/i,
      /\btrapped\s+by\s+liquidity\b/i,
    ],
    reminder: "Always map out higher timeframe liquidity pools before executing on the lower timeframe.",
  },
  {
    theme: "Risk Management & Oversizing",
    keywords: [
      /\bover[- ]?sized\b/i,
      /\brisk(ed)?\s+too\s+much\b/i,
      /\blot\s+size\s+(was\s+)?too\s+(big|high|large)\b/i,
      /\bposition\s+(was\s+)?too\s+big\b/i,
      /\btoo\s+much\s+leverage\b/i,
      /\bdid(n't|\s+not)\s+calculate\s+risk\b/i,
      /\bbroke\s+risk\s+rule\b/i,
    ],
    reminder: "Calculate position sizing mathematically prior to every single entry.",
  },
  {
    theme: "Exiting Winner Prematurely",
    keywords: [
      /\bcut\s+winner\s+too\s+early\b/i,
      /\bclos(ed|ing)\s+too\s+soon\b/i,
      /\bexit(ed)?\s+too\s+early\b/i,
      /\bpanicked\s+and\s+took\s+profit\b/i,
      /\bfeared\s+giving\s+back\b/i,
      /\bdid(n't|\s+not)\s+let\s+(it|trade|winner)\s+run\b/i,
      /\bleft\s+(money|rr|r)\s+on\s+the\s+table\b/i,
    ],
    reminder: "Trust your pre-planned take profit target and allow your edge to play out.",
  },
  {
    theme: "Deviating From Plan / Impulsiveness",
    keywords: [
      /\bno\s+plan\b/i,
      /\bimpuls(ive|e)\b/i,
      /\bbroke\s+(my\s+)?rules?\b/i,
      /\bdid(n't|\s+not)\s+follow\s+(my\s+)?plan\b/i,
      /\bdeviat(ed|ing)\s+from\s+plan\b/i,
      /\brandom\s+trade\b/i,
      /\bunplanned\s+trade\b/i,
    ],
    reminder: "Trade your plan only. If a setup was not in your pre-market playbook, do not execute.",
  },
];

// -------------------------------------------------------------
// Positive Reinforcement Patterns
// -------------------------------------------------------------
interface PositivePattern {
  theme: string;
  keywords: RegExp[];
}

const POSITIVE_PATTERNS: PositivePattern[] = [
  {
    theme: "Waited Patiently For Setup",
    keywords: [
      /\bwaited\s+patiently\b/i,
      /\bstayed\s+patient\b/i,
      /\bpatience\s+paid\s+off\b/i,
      /\bwaited\s+for\s+confirmation\b/i,
      /\bno\s+rush\b/i,
      /\bwaited\s+for\s+(bos|mss|sweep|close)\b/i,
    ],
  },
  {
    theme: "Followed The Trading Plan",
    keywords: [
      /\bfollowed\s+(the\s+|my\s+)?plan\b/i,
      /\bstuck\s+to\s+(the\s+|my\s+)?plan\b/i,
      /\bfollowed\s+(the\s+|my\s+)?rules?\b/i,
      /\bstuck\s+to\s+(the\s+|my\s+)?strategy\b/i,
      /\bexecuted\s+the\s+plan\b/i,
    ],
  },
  {
    theme: "Respected Stop Loss & Risk",
    keywords: [
      /\brespected\s+(my\s+)?(sl|stop|stop\s*loss)\b/i,
      /\baccepted\s+(the\s+)?loss\b/i,
      /\bcontrolled\s+risk\b/i,
      /\bgood\s+risk\s+management\b/i,
      /\bmanaged\s+risk\s+well\b/i,
    ],
  },
  {
    theme: "Avoided Low-Quality Setup",
    keywords: [
      /\bavoided\s+(a\s+)?bad\s+setup\b/i,
      /\bavoided\s+(the\s+)?trap\b/i,
      /\bpassed\s+on\s+bad\b/i,
      /\bsat\s+on\s+hands\b/i,
      /\bavoided\s+fomo\b/i,
      /\bwalked\s+away\b/i,
    ],
  },
  {
    theme: "Clean Structure & Analysis",
    keywords: [
      /\bgood\s+read\s+of\s+structure\b/i,
      /\baccurate\s+bias\b/i,
      /\bread\s+market\s+well\b/i,
      /\bclean\s+entry\b/i,
      /\bclean\s+execution\b/i,
      /\bgood\s+trade\s+execution\b/i,
      /\btook\s+valid\s+setup\b/i,
    ],
  },
  {
    theme: "Disciplined Mindset & Poise",
    keywords: [
      /\bstayed\s+disciplined\b/i,
      /\bcalm\s+and\s+focused\b/i,
      /\bno\s+emotions\b/i,
      /\bemotional\s+control\b/i,
      /\btrust(ed)?\s+the\s+process\b/i,
    ],
  },
];

// -------------------------------------------------------------
// Classifier Core
// -------------------------------------------------------------
export function classifyReflection(text: string): ClassificationResult {
  const clean = text.trim();
  if (!clean) {
    return {
      category: "LESSON",
      themeTag: "Market Insight",
      confidence: 0.5,
    };
  }

  // 1. Check Gratitude first (distinct positive mindset indicators)
  const isGratitude =
    /\b(grateful|gratitude|thankful|appreciate|appreciation|blessed)\b/i.test(clean);
  if (isGratitude) {
    return {
      category: "GRATITUDE",
      themeTag: "Gratitude & Mindset",
      actionableReminder: "Maintain this grounded appreciation; it anchors calm decision-making.",
      confidence: 0.95,
    };
  }

  // 2. Check explicit Lesson keywords
  const isExplicitLesson =
    /\b(today\s+i\s+learned|i\s+learned\s+that|lesson\s*[:—\-]|key\s+lesson|takeaway|market\s+taught\s+me|realized\s+that|note\s+to\s+self|principle)\b/i.test(
      clean
    );

  // 3. Score against Mistake Patterns
  let matchedMistake: MistakePattern | null = null;
  for (const pat of MISTAKE_PATTERNS) {
    for (const rx of pat.keywords) {
      if (rx.test(clean)) {
        matchedMistake = pat;
        break;
      }
    }
    if (matchedMistake) break;
  }

  // Generic mistake indicator check
  const hasGenericMistakeWords =
    /\b(mistake|error|blunder|fucked\s+up|messed\s+up|regret|failed|should\s+not\s+have|shouldn'?t\s+have|never\s+should)\b/i.test(
      clean
    );

  // 4. Score against Positive Behavior Patterns
  let matchedPositive: PositivePattern | null = null;
  for (const pat of POSITIVE_PATTERNS) {
    for (const rx of pat.keywords) {
      if (rx.test(clean)) {
        matchedPositive = pat;
        break;
      }
    }
    if (matchedPositive) break;
  }

  const hasGenericGoodWords =
    /\b(good\s+trade|great\s+trade|solid\s+trade|disciplined|followed\s+the\s+plan|good\s+execution|nailed\s+it|proud\s+of|good\s+read)\b/i.test(
      clean
    );

  // Priority Decision Logic:
  // If explicitly framed as a lesson ("Today I learned..."):
  if (isExplicitLesson) {
    // Determine underlying theme
    let lessonTheme = "Trading Principle";
    if (matchedMistake) {
      lessonTheme = `${matchedMistake.theme} (Lesson)`;
    } else if (matchedPositive) {
      lessonTheme = matchedPositive.theme;
    } else if (/liquidity|sweep|imbalance|fvg|order\s*block/i.test(clean)) {
      lessonTheme = "Liquidity & SMC Concept";
    } else if (/risk|stop|position/i.test(clean)) {
      lessonTheme = "Risk & Capital Preservation";
    } else if (/psychology|mindset|emotion|patience/i.test(clean)) {
      lessonTheme = "Trading Psychology";
    }

    return {
      category: "LESSON",
      themeTag: lessonTheme,
      actionableReminder: matchedMistake?.reminder,
      confidence: 0.9,
    };
  }

  // If a mistake pattern was matched:
  if (matchedMistake) {
    return {
      category: "MISTAKE",
      themeTag: matchedMistake.theme,
      actionableReminder: matchedMistake.reminder,
      confidence: 0.95,
    };
  }

  if (hasGenericMistakeWords) {
    return {
      category: "MISTAKE",
      themeTag: "Execution Mistake",
      actionableReminder: "Review your trading rules and reset before entering the next setup.",
      confidence: 0.85,
    };
  }

  // If positive pattern was matched:
  if (matchedPositive) {
    return {
      category: "GOOD_TRADE",
      themeTag: matchedPositive.theme,
      confidence: 0.95,
    };
  }

  if (hasGenericGoodWords) {
    return {
      category: "GOOD_TRADE",
      themeTag: "Good Execution & Discipline",
      confidence: 0.85,
    };
  }

  // If text mentions general observations or market dynamics
  if (/\b(market|structure|volume|trend|candles?|session|price\s+action)\b/i.test(clean)) {
    return {
      category: "LESSON",
      themeTag: "Market Observation",
      confidence: 0.75,
    };
  }

  // Conservative default: LESSON preserving text
  return {
    category: "LESSON",
    themeTag: "Reflection & Notes",
    confidence: 0.65,
  };
}

// -------------------------------------------------------------
// Mistake Analysis & Semantic Aggregation
// -------------------------------------------------------------
export function analyzeRepeatedMistakes(reflections: ReflectionEntry[]): {
  mostRepeated: RepeatedMistakeSummary[];
  recentMistakes: ReflectionEntry[];
  topReminder: { mistakeName: string; count: number; reminder: string } | null;
} {
  const mistakes = reflections.filter((r) => r.category === "MISTAKE");
  const clusterMap: Record<string, { count: number; recentDate: string; examples: string[]; reminder: string }> = {};

  mistakes.forEach((m) => {
    // Match against standard mistake patterns for robust semantic clustering
    let theme = m.themeTag;
    let reminder = m.actionableReminder || "Follow your trading plan and stay disciplined.";

    for (const pat of MISTAKE_PATTERNS) {
      if (
        pat.theme.toLowerCase() === theme.toLowerCase() ||
        pat.keywords.some((rx) => rx.test(m.text))
      ) {
        theme = pat.theme;
        reminder = pat.reminder;
        break;
      }
    }

    if (!clusterMap[theme]) {
      clusterMap[theme] = {
        count: 0,
        recentDate: m.date,
        examples: [],
        reminder,
      };
    }
    clusterMap[theme].count += 1;
    if (m.date >= clusterMap[theme].recentDate) {
      clusterMap[theme].recentDate = m.date;
    }
    if (clusterMap[theme].examples.length < 3 && !clusterMap[theme].examples.includes(m.text)) {
      clusterMap[theme].examples.push(m.text);
    }
  });

  const mostRepeated: RepeatedMistakeSummary[] = Object.entries(clusterMap)
    .map(([theme, data]) => ({
      theme,
      count: data.count,
      recentDate: data.recentDate,
      examples: data.examples,
      reminder: data.reminder,
    }))
    .sort((a, b) => b.count - a.count || b.recentDate.localeCompare(a.recentDate));

  // Recent mistakes (sorted by creation timestamp descending)
  const recentMistakes = [...mistakes]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  let topReminder: { mistakeName: string; count: number; reminder: string } | null = null;
  if (mostRepeated.length > 0) {
    topReminder = {
      mistakeName: mostRepeated[0].theme,
      count: mostRepeated[0].count,
      reminder: mostRepeated[0].reminder,
    };
  }

  return {
    mostRepeated,
    recentMistakes,
    topReminder,
  };
}

// -------------------------------------------------------------
// Key Lessons & Positive Reinforcement Aggregators
// -------------------------------------------------------------
export function analyzeLessons(reflections: ReflectionEntry[]): KeyLessonSummary[] {
  const lessons = reflections.filter((r) => r.category === "LESSON");
  const map: Record<string, { count: number; recentDate: string; sample: string }> = {};

  lessons.forEach((l) => {
    const key = l.themeTag || "Market Observation";
    if (!map[key]) {
      map[key] = { count: 0, recentDate: l.date, sample: l.text };
    }
    map[key].count += 1;
    if (l.date >= map[key].recentDate) {
      map[key].recentDate = l.date;
      map[key].sample = l.text;
    }
  });

  return Object.entries(map)
    .map(([theme, data]) => ({
      theme,
      count: data.count,
      recentDate: data.recentDate,
      representativeText: data.sample,
    }))
    .sort((a, b) => b.count - a.count || b.recentDate.localeCompare(a.recentDate));
}

export function analyzePositiveBehaviors(reflections: ReflectionEntry[]): PositiveBehaviorSummary[] {
  const goodTrades = reflections.filter((r) => r.category === "GOOD_TRADE");
  const map: Record<string, { count: number; recentDate: string; examples: string[] }> = {};

  goodTrades.forEach((g) => {
    const theme = g.themeTag || "Good Execution & Discipline";
    if (!map[theme]) {
      map[theme] = { count: 0, recentDate: g.date, examples: [] };
    }
    map[theme].count += 1;
    if (g.date >= map[theme].recentDate) {
      map[theme].recentDate = g.date;
    }
    if (map[theme].examples.length < 3 && !map[theme].examples.includes(g.text)) {
      map[theme].examples.push(g.text);
    }
  });

  return Object.entries(map)
    .map(([theme, data]) => ({
      theme,
      count: data.count,
      recentDate: data.recentDate,
      examples: data.examples,
    }))
    .sort((a, b) => b.count - a.count || b.recentDate.localeCompare(a.recentDate));
}
