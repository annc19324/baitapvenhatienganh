/**
 * Quick-Paste Parser — converts raw pasted text into HomeworkQuestion objects.
 *
 * Supported formats:
 *
 * ── MCQ / Multi-select ──────────────────────────────────────────
 * Đề bài câu N:          (or just the prompt text, followed by options)
 * A. Option text
 * *B. Option text        ← asterisk marks correct answer(s)
 * C. Option text
 * D. Option text
 * [Giải thích đáp án]    ← optional explanation in square brackets [...]
 * (blank line separates questions)
 *
 * ── Fill-in-the-blank ───────────────────────────────────────────
 * [ĐIỀN] She [has worked] here for [five] years.
 * [Giải thích đáp án]    ← optional explanation on next line in [...]
 *
 * ── Matching ────────────────────────────────────────────────────
 * [NỐI]
 * Give up :: Từ bỏ
 * Break down :: Hỏng hóc
 * [Giải thích]
 *
 * ── Word Reorder ────────────────────────────────────────────────
 * [SẮP XẾP] English is spoken globally.
 * [Giải thích]
 *
 * ── Error Correction ────────────────────────────────────────────
 * [SỬA LỖI] She (A)don't (B)like (C)apples (D)very much.
 * ĐÁP ÁN: A -> doesn't
 * [Giải thích]
 *
 * ── Essay ───────────────────────────────────────────────────────
 * [TỰ LUẬN] Write about your hobby. (tối thiểu: 40 tối đa: 100)
 * [Giải thích / gợi ý]
 */

import type { HomeworkQuestion } from '../types/homework';

let _qIdx = 0;
function newId(): string {
  return `qp-${Date.now()}-${++_qIdx}`;
}

type ParsedQuestion = HomeworkQuestion;

const COMMAND_TAG_RE = /^\[(?:ĐIỀN|DIEN|FILL|NỐI|NOI|MATCH|SẮP XẾP|SAP XEP|REORDER|SỬA LỖI|SUA LOI|ERROR|TỰ LUẬN|TU LUAN|ESSAY|TỪ MỚI|TU MOI|VOCAB)\]/i;

/**
 * Extracts standalone `[explanation]` lines from `lines` (leaving command tags intact).
 * If `allowTrailingInline` is true, also extracts a trailing `[...]` on the last content line.
 */
function extractExplanation(
  lines: string[],
  allowTrailingInline = true
): { cleanLines: string[]; explanation: string } {
  const explanations: string[] = [];
  const remaining: string[] = [];

  for (const line of lines) {
    if (COMMAND_TAG_RE.test(line)) {
      remaining.push(line);
      continue;
    }
    const standalone = line.match(/^\[([^\]]+)\]$/);
    if (standalone) {
      explanations.push(standalone[1].trim());
      continue;
    }
    remaining.push(line);
  }

  if (allowTrailingInline && remaining.length > 0) {
    const lastIdx = remaining.length - 1;
    const trailing = remaining[lastIdx].match(/\s*\[([^\]]+)\]\s*$/);
    if (trailing && !COMMAND_TAG_RE.test(trailing[0].trim())) {
      explanations.push(trailing[1].trim());
      remaining[lastIdx] = remaining[lastIdx].slice(0, trailing.index).trim();
    }
  }

  return {
    cleanLines: remaining.filter(Boolean),
    explanation: explanations.join(' ').trim(),
  };
}

/** Main entry point */
export function parseQuickPaste(raw: string): ParsedQuestion[] {
  const questions: ParsedQuestion[] = [];

  const blocks = raw
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    const firstUpper = lines[0].toUpperCase();

    if (firstUpper.startsWith('[ĐIỀN]') || firstUpper.startsWith('[DIEN]') || firstUpper.startsWith('[FILL]')) {
      const { cleanLines, explanation } = extractExplanation(lines, false);
      questions.push(parseFillBlank(cleanLines, explanation));
    } else if (firstUpper.startsWith('[NỐI]') || firstUpper.startsWith('[NOI]') || firstUpper.startsWith('[MATCH]')) {
      const { cleanLines, explanation } = extractExplanation(lines, true);
      questions.push(parseMatching(cleanLines, explanation));
    } else if (firstUpper.startsWith('[SẮP XẾP]') || firstUpper.startsWith('[SAP XEP]') || firstUpper.startsWith('[REORDER]')) {
      const { cleanLines, explanation } = extractExplanation(lines, true);
      questions.push(parseWordReorder(cleanLines, explanation));
    } else if (firstUpper.startsWith('[SỬA LỖI]') || firstUpper.startsWith('[SUA LOI]') || firstUpper.startsWith('[ERROR]')) {
      const { cleanLines, explanation } = extractExplanation(lines, true);
      questions.push(parseErrorCorrection(cleanLines, explanation));
    } else if (firstUpper.startsWith('[TỰ LUẬN]') || firstUpper.startsWith('[TU LUAN]') || firstUpper.startsWith('[ESSAY]')) {
      const { cleanLines, explanation } = extractExplanation(lines, true);
      questions.push(parseEssay(cleanLines, explanation));
    } else if (firstUpper.startsWith('[TỪ MỚI]') || firstUpper.startsWith('[TU MOI]') || firstUpper.startsWith('[VOCAB]')) {
      const { cleanLines, explanation } = extractExplanation(lines, true);
      questions.push(parseVocabulary(cleanLines, explanation));
    } else {
      const { cleanLines, explanation } = extractExplanation(lines, true);
      const mcq = parseMcq(cleanLines, explanation);
      if (mcq) questions.push(mcq);
    }
  }

  return questions;
}

// ─── MCQ ──────────────────────────────────────────────────────────────────

function parseMcq(lines: string[], explanation: string): ParsedQuestion | null {
  if (!lines.length) return null;
  let promptLine = lines[0];
  promptLine = promptLine.replace(/^(đề bài\s+)?câu\s+\d+\s*[:.]\s*/i, '').trim();

  const options: string[] = [];
  const correctIndices: number[] = [];

  for (let i = 1; i < lines.length; i++) {
    const raw = lines[i];
    const isCorrect = raw.startsWith('*');
    const cleaned = raw.replace(/^\*/, '').replace(/^[A-Za-z][.)]\s*/, '').trim();
    if (!cleaned) continue;
    if (isCorrect) correctIndices.push(options.length);
    options.push(cleaned);
  }

  if (!options.length) return null;

  const isMulti = correctIndices.length > 1;

  if (isMulti) {
    return {
      id: newId(),
      type: 'MULTI_SELECT',
      prompt: promptLine,
      options,
      correctOptionIndices: correctIndices,
      points: 1,
      explanation,
    };
  }

  return {
    id: newId(),
    type: 'MULTIPLE_CHOICE',
    prompt: promptLine,
    options,
    correctOptionIndex: correctIndices[0] ?? 0,
    points: 1,
    explanation,
  };
}

// ─── Fill-blank ───────────────────────────────────────────────────────────

function parseFillBlank(lines: string[], explanation: string): ParsedQuestion {
  const raw = (lines[0] || '').replace(/^\[(?:ĐIỀN|DIEN|FILL)\]\s*/i, '');
  const acceptedAnswers: string[] = [];
  const sentenceWithBlanks = raw.replace(/\[([^\]]+)\]/g, (_: string, ans: string) => {
    acceptedAnswers.push(ans.trim());
    return `[${ans.trim()}]`;
  });
  return {
    id: newId(),
    type: 'FILL_BLANK',
    prompt: 'Điền từ thích hợp vào chỗ trống.',
    sentenceWithBlanks,
    acceptedAnswers,
    points: 1,
    explanation,
  };
}

// ─── Matching ─────────────────────────────────────────────────────────────

function parseMatching(lines: string[], explanation: string): ParsedQuestion {
  const pairs: { left: string; right: string }[] = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split('::');
    if (parts.length >= 2) {
      pairs.push({ left: parts[0].trim(), right: parts.slice(1).join('::').trim() });
    }
  }
  return {
    id: newId(),
    type: 'MATCHING',
    prompt: 'Nối cột A với cột B.',
    pairs,
    points: 1,
    explanation,
  };
}

// ─── Word Reorder ─────────────────────────────────────────────────────────

function parseWordReorder(lines: string[], explanation: string): ParsedQuestion {
  const sentence = (lines[0] || '').replace(/^\[(?:SẮP XẾP|SAP XEP|REORDER)\]\s*/i, '');
  const words = sentence.split(/\s+/).filter(Boolean);
  const shuffled = [...words];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return {
    id: newId(),
    type: 'WORD_REORDER',
    prompt: 'Sắp xếp các từ thành câu hoàn chỉnh.',
    words: shuffled,
    correctSentence: sentence,
    points: 1,
    explanation,
  };
}

// ─── Error Correction ─────────────────────────────────────────────────────

function parseErrorCorrection(lines: string[], explanation: string): ParsedQuestion {
  const sentenceLine = (lines[0] || '').replace(/^\[(?:SỬA LỖI|SUA LOI|ERROR)\]\s*/i, '');
  const errorOptions: { label: 'A' | 'B' | 'C' | 'D'; text: string }[] = [];
  const optionRegex = /\(([A-D])\)(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = optionRegex.exec(sentenceLine)) !== null) {
    errorOptions.push({ label: m[1] as 'A' | 'B' | 'C' | 'D', text: m[2] });
  }

  let correctOption: 'A' | 'B' | 'C' | 'D' | undefined;
  let correction = '';
  for (let i = 1; i < lines.length; i++) {
    const answerMatch = lines[i].match(/(?:ĐÁP ÁN|ANSWER)\s*:\s*([A-D])\s*->\s*(.+)/i);
    if (answerMatch) {
      correctOption = answerMatch[1].toUpperCase() as 'A' | 'B' | 'C' | 'D';
      correction = answerMatch[2].trim();
    }
  }

  return {
    id: newId(),
    type: 'ERROR_CORRECTION',
    prompt: 'Tìm và sửa lỗi sai trong câu.',
    sentence: sentenceLine,
    errorOptions,
    correctOption,
    correction,
    points: 1,
    explanation,
  };
}

// ─── Essay ────────────────────────────────────────────────────────────────

function parseEssay(lines: string[], explanation: string): ParsedQuestion {
  let promptText = (lines[0] || '').replace(/^\[(?:TỰ LUẬN|TU LUAN|ESSAY)\]\s*/i, '');
  let minWords = 40;
  let maxWords = 200;
  const minMaxMatch = promptText.match(/\((?:tối thiểu|min)\s*:\s*(\d+)\s*(?:tối đa|max)\s*:\s*(\d+)\)/i);
  if (minMaxMatch) {
    minWords = parseInt(minMaxMatch[1], 10);
    maxWords = parseInt(minMaxMatch[2], 10);
    promptText = promptText.replace(minMaxMatch[0], '').trim();
  }
  return {
    id: newId(),
    type: 'ESSAY',
    prompt: promptText,
    minWords,
    maxWords,
    points: 2,
    explanation,
  };
}

// ─── Vocabulary ───────────────────────────────────────────────────────────

function parseVocabulary(lines: string[], explanation: string): ParsedQuestion {
  const vocabItems: { word: string; phonetic?: string; meaning: string }[] = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split('::').map((s) => s.trim());
    if (parts.length >= 3) {
      vocabItems.push({ word: parts[0], phonetic: parts[1], meaning: parts.slice(2).join(' :: ') });
    } else if (parts.length === 2) {
      vocabItems.push({ word: parts[0], phonetic: '', meaning: parts[1] });
    }
  }
  return {
    id: newId(),
    type: 'VOCABULARY',
    prompt: 'Nghe, phát âm và ôn tập các từ mới sau:',
    vocabItems,
    points: Math.max(1, vocabItems.length),
    explanation,
  };
}
