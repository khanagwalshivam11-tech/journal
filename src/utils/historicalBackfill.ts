import { Trade, ReflectionEntry, TradeReferenceInfo } from "../types";
import { classifyReflection } from "./reflectionClassifier";

// Comprehensive reflection and self-evaluation signal patterns
const REFLECTION_SIGNALS: RegExp[] = [
  // 1. Mistakes & Execution Flaws
  /\b(too\s+(early|late|soon|fast|big|large|tight|wide|aggressive|conservative|impatient))\b/i,
  /\b(mistake|error|blunder|fumbled|messed\s+up|fucked\s+up|regret|failed|failure)\b/i,
  /\b(should\s+(have|not|never)|shouldn'?t|could\s+have)\b/i,
  /\b(didn'?t|did\s+not|never)\s+(wait|follow|stick|respect|check|plan)\b/i,
  /\b(ignor(ed|ing)|missed|skipped)\s+(the\s+)?(sweep|bos|mss|confirmation|rule|stop|sl|plan|bias|liquidity)\b/i,
  /\b(mov(ed|ing)|widened|pushed|removed)\s+(my\s+)?(sl|stop|stop\s*loss|risk)\b/i,
  /\b(fomo|chas(ed|ing)|revenge|over[- ]?trad(ed|ing)|gambl(ed|ing))\b/i,
  /\b(premature|impuls(ive|e)|random\s+trade|unplanned|bored(om)?)\b/i,
  /\b(cut\s+winner|left\s+(money|rr|r)\s+on|held\s+too\s+long|greed(y)?)\b/i,
  /\b(over[- ]?sized|lot\s+size\s+too|risk(ed)?\s+too\s+much|blew|heavy\s+size)\b/i,
  /\b(poor|sloppy|terrible|bad|careless|rushed|ugly)\s+(entry|exit|execution|trade|management)\b/i,
  /\b(trigger\s+happy|got\s+lucky|lucky\s+win|bad\s+habits?)\b/i,

  // 2. Lessons, Takeaways & Mindset Rules
  /\b(today\s+i\s+learned|learned\s+that|key\s+lesson|takeaway|take-away)\b/i,
  /\b(realiz(ed|e)|note\s+to\s+self|remember\s+to|next\s+time|in\s+the\s+future)\b/i,
  /\b(need\s+to|must\s+wait|always\s+wait|rule\s*:|principle|taught\s+me)\b/i,
  /\b(better\s+to\s+wait|observation\s*:|what\s+i\s+learned)\b/i,

  // 3. Good Execution & Discipline
  /\b(waited\s+patiently|patient|patience|stayed\s+patient)\b/i,
  /\b(followed\s+(the\s+|my\s+)?(plan|strategy|rules?)|stuck\s+to\s+(the\s+|my\s+)?plan)\b/i,
  /\b(good\s+trade|great\s+trade|solid\s+trade|clean\s+execution|good\s+execution)\b/i,
  /\b(disciplin(e|ed)|stayed\s+disciplined|controlled\s+emotions?)\b/i,
  /\b(respected\s+(my\s+)?(sl|stop|risk)|accepted\s+(the\s+)?loss)\b/i,
  /\b(nailed\s+it|proud\s+of|trusted\s+(the\s+)?(process|edge)|calm\s+and\s+focused)\b/i,
  /\b(avoided\s+(a\s+)?(bad|fomo|trap)|sat\s+on\s+hands|walked\s+away)\b/i,
  /\b(textbook\s+execution|perfect\s+execution|flawless\s+execution)\b/i,

  // 4. Gratitude & Mindset
  /\b(grateful|gratitude|thankful|thankfulness|appreciat(e|ion)|blessed)\b/i,
  /\b(growth\s+mindset|focused\s+on\s+process|mental\s+state)\b/i,

  // 5. Psychological & Emotional States
  /\b(anxious|anxiety|fear(ful)?|panick?ed?|scared|nervous|hesitat(ed|ion))\b/i,
  /\b(frustrat(ed|ion)|angry|tilted?|mental(ly)?|psychology|confidence|confident)\b/i,
  /\b(felt\s+(like|good|bad|nervous|hesitant|greedy|rushed|fomo))\b/i,
];

// Pure mechanical setup signals without any personal evaluation
const PURE_SETUP_INDICATORS = [
  /^(fvg|ob|order\s*block|bos|mss|choch|liquidity\s+pool|trendline|breakout|retest|range|fair\s+value\s+gap)[\s\d\w\.,;:-]*$/i,
  /^(tp|sl|target|entry|sl\s*=|tp\s*=|rr\s*=)[\s\d\w\.,;:$\/]*$/i,
];

/**
 * Evaluates whether text contains a personal reflection, comment, mistake,
 * lesson, gratitude, or execution critique (vs. pure mechanical setup jargon).
 */
export function hasPersonalReflectionOrComment(text: string): boolean {
  if (!text || text.trim().length < 4) return false;
  const clean = text.trim();

  // Check if it matches any known reflection signal
  for (const rx of REFLECTION_SIGNALS) {
    if (rx.test(clean)) return true;
  }

  // If it's purely technical setup abbreviation or price list
  for (const rx of PURE_SETUP_INDICATORS) {
    if (rx.test(clean)) return false;
  }

  // Check for general first-person cognitive phrasing: "I saw...", "I took...", "My plan was..."
  const hasFirstPersonEvaluation =
    /\b(i\s+(felt|thought|saw|wanted|knew|rushed|jumped|exited|entered|cut|held|panicked|waited))\b/i.test(clean);
  if (hasFirstPersonEvaluation) return true;

  // Check if text has emotional tone or self-coaching phrasing
  if (/\b(emotions?|discipline|patience|mindset|focus|greed|fear|calm)\b/i.test(clean)) {
    return true;
  }

  return false;
}

/**
 * Splits text into multiple distinct reflections if the user wrote multiple
 * separate statements (e.g. bullets, numbered points, or line-separated thoughts).
 * If it's a single coherent thought or splitting would distort meaning,
 * returns the full text as a single entry.
 */
export function splitMeaningfulReflections(text: string): string[] {
  if (!text || !text.trim()) return [];
  const raw = text.trim();

  // Check for explicit list markers or line breaks
  const hasBullets = /(?:^|\n)\s*[-*•–—]\s+/.test(raw);
  const hasNumberedList = /(?:^|\n)\s*\d+[\.\)]\s+/.test(raw);
  const hasMultiLines = raw.includes("\n");

  if (hasBullets || hasNumberedList || hasMultiLines) {
    // Split by newlines or list items
    const lines = raw.split(/\r?\n+/);
    const candidateParts: string[] = [];

    for (const line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;

      // If line contains multiple inline numbered points e.g. "1. ... 2. ..."
      if (/\b1[\.\)]\s+.*\b2[\.\)]\s+/i.test(trimmedLine)) {
        const subParts = trimmedLine.split(/\s*(?:\b\d+[\.\)]\s+)\s*/).filter(p => p.trim());
        candidateParts.push(...subParts);
      } else {
        // Strip leading bullet or number marker
        const cleanedLine = trimmedLine.replace(/^[-*•–—\d\.\)\s]+/, "").trim();
        if (cleanedLine.length >= 4) {
          candidateParts.push(cleanedLine);
        }
      }
    }

    // Filter parts that contain personal reflection/comment
    const meaningfulParts = candidateParts.filter(part => hasPersonalReflectionOrComment(part));

    if (meaningfulParts.length >= 2) {
      return meaningfulParts;
    } else if (meaningfulParts.length === 1) {
      return meaningfulParts;
    }
  }

  // Fallback: If no clean list structure, check if whole text is a reflection
  if (hasPersonalReflectionOrComment(raw)) {
    return [raw];
  }

  return [];
}

/**
 * Derives a realistic session-based time for a trade if exact time is not present
 */
function deriveTradeTime(session?: string, dateStr?: string): string {
  if (session) {
    const s = session.toLowerCase();
    if (s.includes("london/ny") || s.includes("overlap")) return "13:30";
    if (s.includes("new york") || s.includes("ny")) return "09:30";
    if (s.includes("london")) return "03:30";
    if (s.includes("asian") || s.includes("asia")) return "20:00";
  }
  return "10:00";
}

/**
 * Extracts historical reflections from a single trade.
 * Does NOT modify the trade.
 */
export function extractReflectionsFromTrade(
  trade: Trade,
  computePnL: (t: Trade) => number,
  computeR: (t: Trade, pnl: number) => number | null
): ReflectionEntry[] {
  if (!trade.notes || !trade.notes.trim()) return [];

  const splitTexts = splitMeaningfulReflections(trade.notes);
  if (splitTexts.length === 0) return [];

  const pnl = computePnL(trade);
  const r = computeR(trade, pnl);
  const tradeTime = deriveTradeTime(trade.session, trade.date);

  const tradeRef: TradeReferenceInfo = {
    tradeId: trade.id,
    symbol: trade.symbol,
    date: trade.date,
    direction: trade.direction,
    pnl,
    r,
  };

  return splitTexts.map((textPiece, idx) => {
    const classification = classifyReflection(textPiece);
    const refId = `ref_hist_${trade.id}_${idx + 1}`;

    return {
      id: refId,
      createdAt: `${trade.date}T${tradeTime}:00.000Z`,
      date: trade.date,
      time: tradeTime,
      text: textPiece,
      category: classification.category,
      themeTag: classification.themeTag,
      actionableReminder: classification.actionableReminder,
      accountId: trade.accountId,
      tradeId: trade.id,
      tradeReference: tradeRef,
      isHistoricalBackfill: true,
    };
  });
}

export interface BackfillResult {
  newReflections: ReflectionEntry[];
  updatedProcessedIds: string[];
  totalTradesScanned: number;
  tradesWithNotesCount: number;
  reflectionsExtractedCount: number;
}

/**
 * Scans all historical trades, processes notes into classified reflections,
 * preserves original records and text, and returns only newly extracted entries.
 */
export function runHistoricalBackfill(
  trades: Trade[],
  existingReflections: ReflectionEntry[],
  processedTradeIds: string[],
  computePnL: (t: Trade) => number,
  computeR: (t: Trade, pnl: number) => number | null
): BackfillResult {
  const processedSet = new Set(processedTradeIds);
  const existingTradeIdSet = new Set(
    existingReflections.map(r => r.tradeId).filter((id): id is string => Boolean(id))
  );

  const newlyExtracted: ReflectionEntry[] = [];
  let tradesWithNotes = 0;

  trades.forEach(trade => {
    if (!trade.notes || !trade.notes.trim()) return;
    tradesWithNotes += 1;

    // Check if already processed or already in reflections
    if (processedSet.has(trade.id) || existingTradeIdSet.has(trade.id)) {
      processedSet.add(trade.id);
      return;
    }

    const extracted = extractReflectionsFromTrade(trade, computePnL, computeR);
    if (extracted.length > 0) {
      // Avoid duplicate texts if already present
      extracted.forEach(entry => {
        const duplicate = existingReflections.some(
          r => r.tradeId === trade.id && r.text.trim() === entry.text.trim()
        );
        if (!duplicate) {
          newlyExtracted.push(entry);
        }
      });
    }

    processedSet.add(trade.id);
  });

  return {
    newReflections: newlyExtracted,
    updatedProcessedIds: Array.from(processedSet),
    totalTradesScanned: trades.length,
    tradesWithNotesCount: tradesWithNotes,
    reflectionsExtractedCount: newlyExtracted.length,
  };
}
