// src/utils/chatEngine/queryRewrite.ts
//
// Turns everyday phrasing into the words the knowledge base is written in, and spots questions that want an EXPLANATION
// ("how does wifi work", "history of the internet") rather than a troubleshooting checklist. Pure functions, easy to test.

/** [pattern, words to append]. Appending (never replacing) keeps what the visitor actually said. */
const RULES: Array<[RegExp, string]> = [
  [/\b(?:what time|when|which days?)\b.*\b(?:open|close|opening|closing|available|work)\b|\b(?:open|closed?|work(?:ing)?) (?:on )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|weekends?|public holidays?|today|tomorrow|late|early)s?\b|\bopen (?:now|today|tomorrow)\b/i, ' opening hours availability'],
  [/\b(?:do|can) (?:you|u) (?:sell|supply|stock)\b|\b(?:where|how) (?:can|do) i buy\b/i, ' do you sell stock for sale'],
  [/\b(?:how long|how many (?:days|weeks|hours))\b.*\b(?:website|site|web ?app)\b/i, ' website timeline turnaround'],
  [/\b(?:how long|how many (?:days|hours)|when (?:will|can) i (?:get|collect|pick))\b.*\b(?:repair|fix|phone|laptop|screen|battery)\b/i, ' turnaround repair time'],
  [/\b(?:cheap|affordable|budget|discount|negotiat\w*|bargain|reduce the price|lower price)\b/i, ' price'],
  [/\b(?:stuck on (?:the )?(?:logo|boot ?screen)|boot ?loop|keeps? restarting|restart loop)\b/i, ' phone restarts by itself logo'],
  [/\b(?:flash|flashing|reflash|rom|firmware|stock rom|unbrick|bricked)\b/i, ' software fault flash firmware phone repair'],
  [/\b(?:hack(?:ed|ers?)?|compromised|stolen account|someone (?:is )?(?:in|using) my)\b/i, ' account security'],
  [/\b(?:slow|lag(?:gy|ging)?|hang(?:s|ing)?|freez\w*)\b/i, ' slow'],
];

export function rewriteQuery(q: string): string {
  let out = q;
  for (const [re, add] of RULES) if (re.test(q)) out += add;
  return out;
}

/** "history of X", "how does X work", "explain how X works": the visitor wants knowledge, not a repair checklist. */
export function isExplainer(q: string): boolean {
  const s = q.toLowerCase().trim();
  if (/\b(?:my|mine|i'?m|i am|wont|won't|not working|keeps?|broken|cracked|stuck|error)\b/.test(s)) return false; // about their own device
  return /^(?:what(?:'s| is| was) the )?(?:history|origin|origins|invention|evolution) of\b/.test(s) ||
    /^(?:explain )?how (?:does|do|did) (?:the |a |an )?[a-z0-9 .+-]{2,40} work\b/.test(s) ||
    /^(?:why|how) (?:is|are|do|does) (?:the )?(?:sky|sea|ocean|moon|sun|earth|internet|wifi|bluetooth|gps|5g|4g|electricity|magnet\w*)\b/.test(s);
}
