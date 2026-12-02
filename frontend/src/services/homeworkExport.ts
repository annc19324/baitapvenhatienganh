/**
 * Export HomeworkAssignment to Word (.doc) and PDF (clean print-to-PDF)
 * with full Vietnamese Unicode support and zero external dependencies.
 */

import { HomeworkAssignment, HomeworkQuestion } from '../types/homework';

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatQuestionHtml(q: HomeworkQuestion, idx: number): string {
  const num = idx + 1;
  const prompt = escapeHtml(q.prompt);
  let body = '';

  if (
    (q.type === 'MULTIPLE_CHOICE' || q.type === 'PRONUNCIATION' || q.type === 'MULTI_SELECT') &&
    q.options
  ) {
    body = `<div class="options">${q.options
      .map(
        (opt, i) =>
          `<div class="opt"><strong>${String.fromCharCode(65 + i)}.</strong> ${escapeHtml(opt)}</div>`
      )
      .join('')}</div>`;
  } else if (q.type === 'FILL_BLANK' && q.sentenceWithBlanks) {
    const blanked = escapeHtml(q.sentenceWithBlanks).replace(/\[[^\]]+\]/g, '____________');
    body = `<p class="blank-line">${blanked}</p>`;
  } else if (q.type === 'WORD_REORDER' && q.words) {
    body = `<p class="words-line"><strong>Từ gợi ý:</strong> ${q.words.map(escapeHtml).join(' / ')}</p><p class="answer-line">→ ____________________________________________________</p>`;
  } else if (q.type === 'MATCHING' && q.pairs) {
    body = `<table class="match-table"><thead><tr><th>Cột A</th><th>Cột B</th></tr></thead><tbody>${q.pairs
      .map((p, i) => `<tr><td>${i + 1}. ${escapeHtml(p.left)}</td><td>${escapeHtml(p.right)}</td></tr>`)
      .join('')}</tbody></table>`;
  } else if (q.type === 'ERROR_CORRECTION' && q.sentence) {
    body = `<p class="sentence">${escapeHtml(q.sentence)}</p><p class="answer-line">Lỗi sai: ______ → Sửa thành: __________________</p>`;
  } else if (q.type === 'ESSAY') {
    body = `<p class="essay-meta"><em>(Viết khoảng ${q.minWords || 40}–${q.maxWords || 200} từ)</em></p>
      <div class="essay-lines"><div class="line"></div><div class="line"></div><div class="line"></div><div class="line"></div></div>`;
  } else if (q.type === 'VOCABULARY' && q.vocabItems) {
    body = `<table class="match-table"><thead><tr><th>Từ tiếng Anh</th><th>Phiên âm</th><th>Nghĩa tiếng Việt</th></tr></thead><tbody>${q.vocabItems
      .map((v) => `<tr><td><strong>${escapeHtml(v.word)}</strong></td><td>${escapeHtml(v.phonetic || '')}</td><td>${escapeHtml(v.meaning)}</td></tr>`)
      .join('')}</tbody></table>`;
  }

  return `
    <div class="question">
      <p class="q-title"><strong>Câu ${num}:</strong> ${prompt} <span class="pts">(${q.points || 1}đ)</span></p>
      ${body}
    </div>
  `;
}

function formatAnswerKeyHtml(q: HomeworkQuestion, idx: number): string {
  let ans = '';
  if ((q.type === 'MULTIPLE_CHOICE' || q.type === 'PRONUNCIATION') && q.options) {
    const i = q.correctOptionIndex ?? 0;
    ans = `${String.fromCharCode(65 + i)}. ${escapeHtml(q.options[i] || '')}`;
  } else if (q.type === 'MULTI_SELECT' && q.options) {
    ans = (q.correctOptionIndices || [])
      .map((i) => `${String.fromCharCode(65 + i)}. ${escapeHtml(q.options?.[i] || '')}`)
      .join('; ');
  } else if (q.type === 'FILL_BLANK') {
    ans = (q.acceptedAnswers || []).map(escapeHtml).join(' / ');
  } else if (q.type === 'WORD_REORDER') {
    ans = escapeHtml(q.correctSentence || '');
  } else if (q.type === 'MATCHING' && q.pairs) {
    ans = q.pairs.map((p) => `${escapeHtml(p.left)} → ${escapeHtml(p.right)}`).join(' | ');
  } else if (q.type === 'ERROR_CORRECTION') {
    ans = `(${escapeHtml(q.correctOption || '')}) → ${escapeHtml(q.correction || '')}`;
  } else if (q.type === 'ESSAY') {
    ans = escapeHtml(q.sampleAnswer || 'Bài tự luận');
  } else if (q.type === 'VOCABULARY' && q.vocabItems) {
    ans = q.vocabItems.map((v) => `${escapeHtml(v.word)} (${escapeHtml(v.meaning)})`).join(', ');
  }
  const exp = q.explanation ? ` — <em>Giải thích: ${escapeHtml(q.explanation)}</em>` : '';
  return `<li><strong>Câu ${idx + 1}:</strong> ${ans}${exp}</li>`;
}

function buildPrintableHtml(assignment: HomeworkAssignment, includeAnswers = false): string {
  const theoryHtml = assignment.theory
    ? `<div class="theory">
        <h3>Lý thuyết tóm tắt</h3>
        <p>${escapeHtml(assignment.theory.summary)}</p>
        ${(assignment.theory.sections || [])
          .map(
            (s) => `
          <div class="theory-sec">
            <h4>${escapeHtml(s.heading)}</h4>
            ${s.formula ? `<p class="formula"><strong>Công thức:</strong> ${escapeHtml(s.formula)}</p>` : ''}
            <ul>${(s.points || []).map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}</ul>
          </div>`
          )
          .join('')}
      </div>`
    : '';

  const questionsHtml = assignment.questions.map(formatQuestionHtml).join('');
  const answerKeyHtml = includeAnswers
    ? `<div class="answer-key"><h3>Đáp án &amp; Giải thích</h3><ol>${assignment.questions
        .map(formatAnswerKeyHtml)
        .join('')}</ol></div>`
    : '';

  return `<!DOCTYPE html>
<html lang="vi" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(assignment.title)}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; line-height: 1.55; font-size: 13px; max-width: 780px; margin: 0 auto; padding: 20px; }
    .header { border-bottom: 2px solid #059669; padding-bottom: 10px; margin-bottom: 18px; }
    .meta { font-size: 11px; color: #475569; margin-top: 4px; }
    h1 { font-size: 20px; margin: 0; color: #0f172a; }
    .desc { font-size: 12px; color: #475569; margin: 6px 0 0; }
    .theory { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin-bottom: 18px; }
    .theory h3 { margin: 0 0 6px; font-size: 14px; color: #065f46; }
    .theory-sec h4 { margin: 8px 0 4px; font-size: 13px; }
    .theory ul { margin: 4px 0 0 18px; padding: 0; }
    .question { margin-bottom: 14px; page-break-inside: avoid; }
    .q-title { margin: 0 0 6px; }
    .pts { color: #64748b; font-size: 11px; font-weight: normal; }
    .options { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; margin-left: 14px; }
    .opt { margin-bottom: 3px; }
    .blank-line, .words-line, .sentence, .answer-line { margin: 4px 0 4px 14px; }
    .match-table { width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 12px; }
    .match-table th, .match-table td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; }
    .match-table th { background: #f1f5f9; }
    .essay-lines .line { border-bottom: 1px dashed #94a3b8; height: 22px; margin-left: 14px; }
    .answer-key { margin-top: 24px; padding-top: 14px; border-top: 2px dashed #cbd5e1; page-break-before: auto; }
    .answer-key h3 { margin: 0 0 8px; font-size: 15px; color: #065f46; }
    .answer-key ol { margin: 0 0 0 18px; padding: 0; }
    .answer-key li { margin-bottom: 4px; font-size: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(assignment.title)}</h1>
    <div class="meta">
      Mã bài tập: <strong>${escapeHtml(assignment.code)}</strong> •
      Trình độ: ${escapeHtml(assignment.gradeLevel)} •
      ${assignment.questions.length} câu (${assignment.totalPoints} điểm) •
      Thời gian: ${assignment.timeLimitMinutes > 0 ? `${assignment.timeLimitMinutes} phút` : 'Không giới hạn'}
    </div>
    ${assignment.description ? `<p class="desc">${escapeHtml(assignment.description)}</p>` : ''}
  </div>
  ${theoryHtml}
  <div class="questions">${questionsHtml}</div>
  ${answerKeyHtml}
</body>
</html>`;
}

export function exportAssignmentToWord(assignment: HomeworkAssignment, includeAnswers = false): void {
  const html = buildPrintableHtml(assignment, includeAnswers);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (assignment.code || 'baitap').replace(/[^a-zA-Z0-9_-]/g, '_');
  a.href = url;
  a.download = `${safeName}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAssignmentToPdf(assignment: HomeworkAssignment, includeAnswers = false): void {
  const html = buildPrintableHtml(assignment, includeAnswers);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
    }, 2000);
  }, 250);
}
