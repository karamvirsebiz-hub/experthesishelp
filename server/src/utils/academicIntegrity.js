const academicWork = /\b(?:thesis|dissertation|chapter|assignment|essay|term paper|coursework)\b/i;
const writingAction = /\b(?:write|draft|compose|author|generate|create|produce|complete|finish|do)\b/i;
const fullWork = /\b(?:full|entire|whole|from scratch)\s+(?:(?:\w+)\s+){0,3}(?:thesis|dissertation|chapter|assignment|essay|term paper|coursework)\b/i;
const submissionIntent = /\b(?:for submission|to submit|submit(?:ting)? as my own)\b/i;
const guidanceRequest = /\b(?:outline|research plan|plan|feedback|review|edit|proofread|format|structure|research questions|suggestions)\b/i;
const directRequest = /\b(?:please|can you|could you|would you)\b.{0,30}\b(?:write|draft|compose|author|generate|create|produce|complete|finish|do)\b|^\s*(?:write|draft|compose|author|generate|create|produce|complete|finish|do)\b/i;
const indirectRequest = /\b(?:help me|help us|I need you to|I want you to)\b.{0,40}\b(?:write|draft|compose|author|generate|create|produce|complete|finish|do)\b/i;

function isProhibitedWritingPrompt(text) {
  if (!academicWork.test(text) || !writingAction.test(text)) return false;
  if (submissionIntent.test(text)) return true;
  const isDirectRequest = directRequest.test(text) || indirectRequest.test(text);
  if (fullWork.test(text) && (isDirectRequest || !guidanceRequest.test(text))) return true;
  if (guidanceRequest.test(text)) return false;
  return isDirectRequest;
}

module.exports = { isProhibitedWritingPrompt };
