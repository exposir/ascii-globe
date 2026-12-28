import flowchart from "./flowchart.mjs";
import architecture from "./architecture.mjs";
import sequence from "./sequence.mjs";
import trace from "./trace.mjs";
import cards from "./cards.mjs";

export const DIAGRAMS = [flowchart, architecture, sequence, trace, cards];
export const DIAGRAM_MAP = Object.fromEntries(DIAGRAMS.map((d) => [d.slug, d]));