import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Plus,
  Trash2,
  ArrowLeft,
  Save,
  BookOpen,
  ShieldCheck,
  BookOpenText,
  Copy,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  X as XIcon,
} from 'lucide-react';
import {
  HomeworkQuestion,
  HomeworkQuestionType,
  HomeworkAssignment,
  HomeworkCategory,
  EducationLevelId,
  TheorySection,
} from '../types/homework';
import { HomeworkStorageService, generatePinCode } from '../services/homeworkStorage';
import { parseQuickPaste } from '../services/quickPasteParser';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { QUESTION_TYPE_META, QuestionTypeBadge } from '../components/QuestionTypeBadge';
import { EDUCATION_LEVELS, EDUCATION_LEVEL_MAP } from '../components/EducationLevelBadge';

const CREATABLE_TYPES: HomeworkQuestionType[] = [
  'MULTIPLE_CHOICE',
  'MULTI_SELECT',
  'FILL_BLANK',
  'WORD_REORDER',
  'MATCHING',
  'ERROR_CORRECTION',
  'PRONUNCIATION',
  'VOCABULARY',
  'ESSAY',
];

export const HomeworkCreatePage: React.FC = () => {
  const { id: editId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { isAdmin, adminUsername } = useAuth();
  const { showToast } = useToast();

  const isEditMode = Boolean(editId);

  const [existingAssignment, setExistingAssignment] = useState<HomeworkAssignment | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState(() => generatePinCode());
  const [levelId, setLevelId] = useState<EducationLevelId>('THCS');
  const [categoryId, setCategoryId] = useState<string>('');
  const [categories, setCategories] = useState<HomeworkCategory[]>(() => HomeworkStorageService.getCategories());
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);
  const [status, setStatus] = useState<'ACTIVE' | 'CLOSED'>('ACTIVE');

  // Full Theory Editor state
  const [theoryOpen, setTheoryOpen] = useState(false);
  const [theorySummary, setTheorySummary] = useState('');
  const [theorySections, setTheorySections] = useState<TheorySection[]>([]);

  const [questions, setQuestions] = useState<HomeworkQuestion[]>([]);

  // Quick-Paste state
  const [quickPasteOpen, setQuickPasteOpen] = useState(false);
  const [quickPasteText, setQuickPasteText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;

    const loadForEdit = async () => {
      let found = HomeworkStorageService.getAssignment(editId);
      if (!found) {
        await HomeworkStorageService.syncFromBackend(true);
        if (cancelled) return;
        found = HomeworkStorageService.getAssignment(editId);
      }
      if (!found) {
        showToast({ message: 'Không tìm thấy bài tập để sửa', type: 'error' });
        navigate('/admin');
        return;
      }
      setExistingAssignment(found);
      setTitle(found.title);
      setDescription(found.description || '');
      setCode(found.code);
      setLevelId(found.levelId || 'THCS');
      setCategoryId(found.categoryId || '');
      setCategories(HomeworkStorageService.getCategories());
      setTimeLimitMinutes(found.timeLimitMinutes);
      setStatus(found.status === 'CLOSED' ? 'CLOSED' : 'ACTIVE');
      setQuestions(JSON.parse(JSON.stringify(found.questions)));
      if (found.theory) {
        setTheorySummary(found.theory.summary || '');
        setTheorySections(JSON.parse(JSON.stringify(found.theory.sections || [])));
      }
    };

    loadForEdit();
    return () => {
      cancelled = true;
    };
  }, [editId]);

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto py-12 text-center animate-slide-up">
        <div className="surface-card rounded-3xl p-8 space-y-4 shadow-elevated">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/70 text-brand flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Chỉ dành cho Quản trị viên (Admin)
          </h1>
          <p className="text-sm text-slate-500">
            Vui lòng đăng nhập tài khoản Admin để thêm, sửa hoặc xóa bài tập.
          </p>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="w-full py-3.5 btn-brand font-extrabold text-sm rounded-2xl"
          >
            Đăng Nhập Admin
          </button>
        </div>
      </div>
    );
  }

  const totalPoints = Number(questions.reduce((sum, q) => sum + (q.points || 1), 0).toFixed(1));

  // Theory section handlers
  const handleAddTheorySection = () => {
    setTheorySections((prev) => [
      ...prev,
      {
        heading: `Mục ${prev.length + 1}: Tiêu đề kiến thức`,
        formula: '',
        points: ['Ý chính 1...'],
        examples: [{ en: '', vi: '' }],
        tip: '',
      },
    ]);
    setTheoryOpen(true);
  };

  const updateTheorySection = (index: number, updater: (sec: TheorySection) => TheorySection) => {
    setTheorySections((prev) => prev.map((sec, i) => (i === index ? updater({ ...sec }) : sec)));
  };

  const handleDeleteTheorySection = (index: number) => {
    setTheorySections((prev) => prev.filter((_, i) => i !== index));
  };

  // Quick-Paste handler
  const handleQuickParse = () => {
    if (!quickPasteText.trim()) {
      showToast({ message: 'Vui lòng dán nội dung vào ô trống', type: 'info' });
      return;
    }
    try {
      const parsed = parseQuickPaste(quickPasteText);
      if (!parsed.length) {
        showToast({ message: 'Không nhận dạng được câu hỏi. Kiểm tra định dạng.', type: 'error' });
        return;
      }
      setQuestions((prev) => [...prev, ...(parsed as HomeworkQuestion[])]);
      showToast({ message: `Đã thêm ${parsed.length} câu hỏi từ Quick Paste!`, type: 'success' });
      setQuickPasteText('');
      setQuickPasteOpen(false);
    } catch (err) {
      showToast({ message: 'Lỗi khi phân tích nội dung. Kiểm tra định dạng.', type: 'error' });
    }
  };

  // Question handlers
  const handleAddQuestion = (type: HomeworkQuestionType) => {
    const newQ: HomeworkQuestion = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      prompt: '',
      points: 1,
      explanation: '',
    };

    if (type === 'MULTIPLE_CHOICE' || type === 'PRONUNCIATION') {
      newQ.prompt =
        type === 'PRONUNCIATION'
          ? 'Chọn từ có phần phát âm / trọng âm khác với các từ còn lại:'
          : 'Chọn đáp án đúng nhất để hoàn thành câu sau:';
      newQ.options = ['', '', '', ''];
      newQ.correctOptionIndex = 0;
    } else if (type === 'MULTI_SELECT') {
      newQ.prompt = 'Chọn TẤT CẢ các đáp án đúng:';
      newQ.options = ['', '', '', ''];
      newQ.correctOptionIndices = [0];
    } else if (type === 'FILL_BLANK') {
      newQ.prompt = 'Điền từ thích hợp vào chỗ trống:';
      newQ.sentenceWithBlanks = 'She is interested [in] learning English.';
      newQ.acceptedAnswers = ['in'];
    } else if (type === 'WORD_REORDER') {
      newQ.prompt = 'Sắp xếp các từ sau thành câu hoàn chỉnh:';
      newQ.correctSentence = 'English is very useful.';
      newQ.words = ['useful.', 'is', 'English', 'very'];
    } else if (type === 'MATCHING') {
      newQ.prompt = 'Nối từ ở cột trái với nghĩa tương ứng ở cột phải:';
      newQ.pairs = [
        { left: 'Call off', right: 'Hủy bỏ' },
        { left: 'Look forward to', right: 'Mong chờ' },
      ];
      newQ.points = 2;
    } else if (type === 'ERROR_CORRECTION') {
      newQ.prompt = 'Tìm lỗi sai trong câu sau và sửa lại cho đúng:';
      newQ.sentence = 'She (A) go (B) to (C) school (D) yesterday.';
      newQ.errorOptions = [
        { label: 'A', text: 'go' },
        { label: 'B', text: 'to' },
        { label: 'C', text: 'school' },
        { label: 'D', text: 'yesterday' },
      ];
      newQ.correctOption = 'A';
      newQ.correction = 'went';
    } else if (type === 'ESSAY') {
      newQ.prompt = 'Write a short paragraph (50 - 80 words) about your favorite hobby.';
      newQ.minWords = 40;
      newQ.maxWords = 100;
      newQ.points = 2;
    } else if (type === 'VOCABULARY') {
      newQ.prompt = 'Nghe, phát âm và ôn tập các từ mới sau:';
      newQ.vocabItems = [
        { word: 'environment', phonetic: '/ɪnˈvaɪrənmənt/', meaning: 'môi trường' },
        { word: 'knowledge', phonetic: '/ˈnɒlɪdʒ/', meaning: 'kiến thức' },
      ];
      newQ.points = 2;
    }

    setQuestions((prev) => [...prev, newQ]);
  };

  const updateQuestion = (index: number, updater: (q: HomeworkQuestion) => HomeworkQuestion) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? updater({ ...q }) : q)));
  };

  const handleDuplicateQuestion = (index: number) => {
    const dup: HomeworkQuestion = {
      ...JSON.parse(JSON.stringify(questions[index])),
      id: `q-dup-${Date.now()}`,
    };
    setQuestions((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, dup);
      return next;
    });
  };

  const handleMoveQuestion = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleDeleteQuestion = (index: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDeleteAssignment = async () => {
    if (!existingAssignment || isSaving) return;
    setIsSaving(true);
    const { synced } = await HomeworkStorageService.deleteAssignmentAsync(existingAssignment.id);
    setIsSaving(false);
    showToast({
      message: `Đã xóa bài tập "${existingAssignment.title}"`,
      subMessage: synced ? 'Đã đồng bộ xóa lên máy chủ' : undefined,
      type: 'success',
    });
    navigate('/admin');
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!title.trim()) {
      showToast({ message: 'Vui lòng nhập tên bài tập', type: 'error' });
      return;
    }
    if (questions.length === 0) {
      showToast({ message: 'Hãy thêm ít nhất 1 câu hỏi', type: 'error' });
      return;
    }

    const levelMeta = EDUCATION_LEVEL_MAP[levelId];
    const cleanSections = theorySections
      .filter((s) => s.heading.trim() || s.points.some((p) => p.trim()))
      .map((s) => ({
        ...s,
        points: s.points.filter((p) => p.trim()),
        examples: s.examples?.filter((ex) => ex.en.trim() || ex.vi.trim()),
        formula: s.formula?.trim() || undefined,
        tip: s.tip?.trim() || undefined,
      }));
    const hasTheory = theorySummary.trim() || cleanSections.length > 0;

    const assignment: HomeworkAssignment = {
      ...(existingAssignment || {}),
      id: existingAssignment?.id || `hw-${Date.now()}`,
      code: code.trim().toUpperCase() || generatePinCode(),
      title: title.trim(),
      description: description.trim(),
      subject: 'Tiếng Anh',
      topic: title.trim(),
      categoryId: categoryId || undefined,
      levelId,
      orderIndex: existingAssignment?.orderIndex,
      gradeLevel: `${levelMeta.label} (${levelMeta.cefr})`,
      difficulty:
        levelId === 'MAM_NON' || levelId === 'TIEU_HOC'
          ? 'EASY'
          : levelId === 'DAI_HOC'
          ? 'HARD'
          : 'MEDIUM',
      timeLimitMinutes: Math.max(0, Number(timeLimitMinutes) || 0),
      shuffleQuestions: false,
      showResultsImmediately: true,
      allowRetake: true,
      createdByName: existingAssignment?.createdByName || adminUsername || 'Admin',
      createdAt: existingAssignment?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status,
      theory: hasTheory
        ? {
            summary: theorySummary.trim() || 'Tóm tắt kiến thức trọng tâm.',
            sections: cleanSections,
          }
        : undefined,
      questions,
      totalPoints,
    };

    setIsSaving(true);
    const { synced } = await HomeworkStorageService.saveAssignmentAsync(assignment);
    setIsSaving(false);
    showToast({
      message: isEditMode ? 'Đã lưu chỉnh sửa bài tập!' : 'Đã tạo bài tập mới!',
      subMessage: synced
        ? `Mã PIN: ${assignment.code} • Đã đồng bộ lên máy chủ`
        : `Mã PIN: ${assignment.code} • Lưu tạm trên máy (máy chủ đang khởi động)`,
      type: synced ? 'success' : 'info',
    });
    navigate('/admin');
  };

  return (
    <div className="space-y-6 pb-20 sm:pb-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/admin')}
            aria-label="Quay lại"
            className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white truncate">
              {isEditMode ? 'Chỉnh Sửa Bài Tập & Lý Thuyết' : 'Tạo Bài Tập Mới'}
            </h1>
            <p className="text-xs text-slate-500">
              Mã PIN: <strong className="font-mono text-brand">{code}</strong> • {questions.length} câu ({totalPoints}đ)
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          {isEditMode && (
            <button
              type="button"
              onClick={handleDeleteAssignment}
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 font-bold text-xs flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Xóa bài</span>
            </button>
          )}
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="px-5 py-2.5 btn-brand font-extrabold text-xs rounded-xl shadow-sm flex items-center gap-2 transition disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Đang lưu...' : isEditMode ? 'Lưu Thay Đổi' : 'Lưu Bài Tập'}</span>
          </button>
        </div>
      </div>

      {/* Basic Metadata */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
          <div className="sm:col-span-6">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Tên bài tập <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="VD: Bài tập Thì Hiện Tại Đơn"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Trình độ
            </label>
            <select
              value={levelId}
              onChange={(e) => setLevelId(e.target.value as EducationLevelId)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold"
            >
              {EDUCATION_LEVELS.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>
                  {lvl.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Mã PIN
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-sm font-extrabold uppercase"
            />
          </div>

          <div className="sm:col-span-6">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Mô tả ngắn (hiển thị ngoài thẻ bài)
            </label>
            <input
              type="text"
              placeholder="Mô tả ngắn gọn nội dung bài học..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm"
            />
          </div>

          <div className="sm:col-span-6">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Danh mục (tuỳ chọn)
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold"
            >
              <option value="">-- Không thuộc danh mục nào --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Thời gian (phút, 0 = tự do)
            </label>
            <input
              type="number"
              min="0"
              max="180"
              value={timeLimitMinutes}
              onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Trạng thái
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'CLOSED')}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm font-bold"
            >
              <option value="ACTIVE">Đang mở nhận bài</option>
              <option value="CLOSED">Đang khóa</option>
            </select>
          </div>
        </div>
      </section>

      {/* ================= THEORY EDITOR (Collapsible) ================= */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setTheoryOpen(!theoryOpen)}
          className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
        >
          <div className="flex items-center gap-2.5">
            <BookOpenText className="w-5 h-5 text-brand" />
            <div>
              <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white block">
                Nội Dung Lý Thuyết ({theorySections.length} mục)
              </span>
              <span className="text-xs text-slate-500">
                Thêm, sửa hoặc xóa công thức, quy tắc, ví dụ &amp; mẹo nhớ của bài học
              </span>
            </div>
          </div>
          {theoryOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        {theoryOpen && (
          <div className="p-4 sm:p-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Tóm tắt tổng quan bài học
              </label>
              <textarea
                rows={2}
                placeholder="Tóm tắt ngắn gọn học sinh sẽ học được gì..."
                value={theorySummary}
                onChange={(e) => setTheorySummary(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm"
              />
            </div>

            {theorySections.map((sec, sIdx) => (
              <div
                key={sIdx}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={sec.heading}
                    placeholder="Tiêu đề mục lý thuyết..."
                    onChange={(e) =>
                      updateTheorySection(sIdx, (cur) => ({ ...cur, heading: e.target.value }))
                    }
                    className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-extrabold"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteTheorySection(sIdx)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600"
                    title="Xóa mục lý thuyết này"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Công thức nổi bật (tùy chọn, VD: S + V(s/es))..."
                  value={sec.formula || ''}
                  onChange={(e) =>
                    updateTheorySection(sIdx, (cur) => ({ ...cur, formula: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-xs font-bold text-blue-700 dark:text-blue-300"
                />

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Các ý chính (mỗi dòng 1 ý)
                  </label>
                  <textarea
                    rows={3}
                    value={sec.points.join('\n')}
                    onChange={(e) =>
                      updateTheorySection(sIdx, (cur) => ({
                        ...cur,
                        points: e.target.value.split('\n'),
                      }))
                    }
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs leading-relaxed"
                  />
                </div>

                <input
                  type="text"
                  placeholder="Mẹo nhớ nhanh (tùy chọn)..."
                  value={sec.tip || ''}
                  onChange={(e) => updateTheorySection(sIdx, (cur) => ({ ...cur, tip: e.target.value }))}
                  className="w-full px-3 py-2 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 rounded-xl text-xs font-semibold"
                />
              </div>
            ))}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddTheorySection}
                className="px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm mục lý thuyết</span>
              </button>

              {(theorySummary || theorySections.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setTheorySummary('');
                    setTheorySections([]);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 text-xs font-bold"
                >
                  Xóa hết lý thuyết
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ================= QUICK PASTE ================= */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardPaste className="w-4 h-4 text-brand" />
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Dán nhanh câu hỏi (Quick Paste)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuickPasteOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-gradient text-white text-xs font-bold shadow-sm active:scale-95 transition"
          >
            {quickPasteOpen ? <XIcon className="w-3.5 h-3.5" /> : <ClipboardPaste className="w-3.5 h-3.5" />}
            {quickPasteOpen ? 'Đóng' : 'Mở'}
          </button>
        </div>

        {quickPasteOpen && (
          <div className="space-y-3 animate-slide-up">
            {/* Format guide */}
            <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 p-3 text-xs text-blue-700 dark:text-blue-300 space-y-2">
              <p className="font-bold">Hướng dẫn định dạng:</p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <p className="font-semibold mb-1">Trắc nghiệm (MCQ / nhiều đáp án):</p>
                  <pre className="font-mono bg-blue-100/60 dark:bg-blue-900/40 rounded p-2 text-[10px] leading-relaxed whitespace-pre-wrap">{`Đề bài câu 1:
A. Lựa chọn A
*B. Lựa chọn B  ← dấu * = đáp án đúng
C. Lựa chọn C
D. Lựa chọn D
[Giải thích đáp án đặt trong ngoặc vuông]

Đề bài câu 2:
*A. Đáp án 1
*C. Đáp án 2    ← nhiều * = nhiều đáp án
[Giải thích câu 2]`}</pre>
                </div>
                <div className="space-y-2">
                  <div>
                    <p className="font-semibold mb-1">Điền vào chỗ trống:</p>
                    <pre className="font-mono bg-blue-100/60 dark:bg-blue-900/40 rounded p-2 text-[10px] leading-relaxed whitespace-pre-wrap">{`[ĐIỀN] She [has worked] here for [five] years.`}</pre>
                  </div>
                  <div>
                    <p className="font-semibold mb-1">Nối cột:</p>
                    <pre className="font-mono bg-blue-100/60 dark:bg-blue-900/40 rounded p-2 text-[10px] leading-relaxed whitespace-pre-wrap">{`[NỐI]
Give up :: Từ bỏ
Break down :: Hỏng hóc`}</pre>
                  </div>
                  <div>
                    <p className="font-semibold mb-1">Sắp xếp câu:</p>
                    <pre className="font-mono bg-blue-100/60 dark:bg-blue-900/40 rounded p-2 text-[10px] leading-relaxed whitespace-pre-wrap">{`[SẮP XẾP] English is very useful.`}</pre>
                  </div>
                  <div>
                    <p className="font-semibold mb-1">Sửa lỗi:</p>
                    <pre className="font-mono bg-blue-100/60 dark:bg-blue-900/40 rounded p-2 text-[10px] leading-relaxed whitespace-pre-wrap">{`[SỬA LỖI] She (A)don't (B)like apples.
ĐÁP ÁN: A -> doesn't`}</pre>
                  </div>
                  <div>
                    <p className="font-semibold mb-1">Tự luận:</p>
                    <pre className="font-mono bg-blue-100/60 dark:bg-blue-900/40 rounded p-2 text-[10px] leading-relaxed whitespace-pre-wrap">{`[TỰ LUẬN] Write about your hobby. (tối thiểu: 40 tối đa: 100)`}</pre>
                  </div>
                  <div>
                    <p className="font-semibold mb-1">Ôn từ mới (Từ :: Phiên âm :: Nghĩa):</p>
                    <pre className="font-mono bg-blue-100/60 dark:bg-blue-900/40 rounded p-2 text-[10px] leading-relaxed whitespace-pre-wrap">{`[TỪ MỚI]
environment :: /ɪnˈvaɪrənmənt/ :: môi trường
knowledge :: /ˈnɒlɪdʒ/ :: kiến thức`}</pre>
                  </div>
                </div>
              </div>
            </div>

            <textarea
              value={quickPasteText}
              onChange={(e) => setQuickPasteText(e.target.value)}
              rows={10}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-mono p-3 resize-y focus:outline-none focus:ring-2 focus:ring-brand"
              placeholder={`Dán nội dung câu hỏi vào đây...\n\nVí dụ:\nCâu 1: She ___ to school every day.\nA. go\n*B. goes\nC. going\nD. gone\n\nCâu 2: They ___ football now.\nA. plays\nB. play\n*C. are playing\nD. is playing`}
            />

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setQuickPasteText('')}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                Xóa nội dung
              </button>
              <button
                type="button"
                onClick={handleQuickParse}
                className="px-5 py-2 rounded-xl btn-brand text-xs font-extrabold shadow-sm active:scale-95 transition flex items-center gap-2"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                Phân tích & Thêm câu hỏi
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ================= ADD QUESTION BAR ================= */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Thêm câu hỏi theo dạng bài
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {CREATABLE_TYPES.map((typeKey) => {
            const meta = QUESTION_TYPE_META[typeKey];
            const Icon = meta.icon;
            return (
              <button
                key={typeKey}
                type="button"
                onClick={() => handleAddQuestion(typeKey)}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1.5 text-center transition active:scale-95 ${meta.badgeClass}`}
              >
                <Icon className="w-4 h-4" />
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= QUESTIONS LIST ================= */}
      <section className="space-y-3.5">
        {questions.length === 0 ? (
          <div className="surface-card rounded-3xl border-dashed py-12 px-6 text-center space-y-2">
            <BookOpen className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-200">Chưa có câu hỏi nào</h3>
            <p className="text-xs text-slate-500">Chọn một dạng bài ở khung phía trên để thêm câu hỏi.</p>
          </div>
        ) : (
          questions.map((q, idx) => (
            <div key={q.id} className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-extrabold text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <QuestionTypeBadge type={q.type} compact />
                </div>

                <div className="flex items-center gap-1">
                  <label className="flex items-center gap-1 text-xs text-slate-500 mr-1">
                    <span>Điểm:</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="20"
                      value={q.points || 1}
                      onChange={(e) =>
                        updateQuestion(idx, (cur) => ({ ...cur, points: Number(e.target.value) }))
                      }
                      className="w-14 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-center text-slate-900 dark:text-white"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveQuestion(idx, -1)}
                    title="Chuyển lên"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === questions.length - 1}
                    onClick={() => handleMoveQuestion(idx, 1)}
                    title="Chuyển xuống"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateQuestion(idx)}
                    title="Nhân bản câu"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuestion(idx)}
                    title="Xóa câu"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Nội dung câu hỏi</label>
                <textarea
                  rows={2}
                  value={q.prompt}
                  onChange={(e) => updateQuestion(idx, (cur) => ({ ...cur, prompt: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold"
                />
              </div>

              {(q.type === 'MULTIPLE_CHOICE' || q.type === 'PRONUNCIATION' || q.type === 'MULTI_SELECT') && q.options && (
                <div className="space-y-2">
                  {q.type === 'MULTI_SELECT' && (
                    <p className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                      Nhấn vào chữ cái A/B/C/D để bật/tắt nhiều đáp án đúng:
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oIdx) => {
                      const isCorrect =
                        q.type === 'MULTI_SELECT'
                          ? (q.correctOptionIndices || []).includes(oIdx)
                          : q.correctOptionIndex === oIdx;
                      return (
                        <div
                          key={oIdx}
                          className={`flex items-center gap-2 p-2.5 rounded-xl border ${
                            isCorrect
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(idx, (cur) => {
                                if (cur.type === 'MULTI_SELECT') {
                                  const curList = cur.correctOptionIndices || [];
                                  const nextList = curList.includes(oIdx)
                                    ? curList.filter((x) => x !== oIdx)
                                    : [...curList, oIdx].sort((a, b) => a - b);
                                  return { ...cur, correctOptionIndices: nextList };
                                }
                                return { ...cur, correctOptionIndex: oIdx };
                              })
                            }
                            className={`w-7 h-7 rounded-lg font-extrabold text-xs flex items-center justify-center shrink-0 ${
                              isCorrect
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600'
                            }`}
                          >
                            {String.fromCharCode(65 + oIdx)}
                          </button>
                          <input
                            type="text"
                            placeholder={`Đáp án ${String.fromCharCode(65 + oIdx)}`}
                            value={opt}
                            onChange={(e) =>
                              updateQuestion(idx, (cur) => {
                                const opts = [...(cur.options || [])];
                                opts[oIdx] = e.target.value;
                                return { ...cur, options: opts };
                              })
                            }
                            className="w-full bg-transparent text-base sm:text-xs font-semibold focus:outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {q.type === 'FILL_BLANK' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-500">
                    Đặt từ đúng trong ngoặc vuông <code className="font-mono">[từ_đúng]</code>
                  </label>
                  <input
                    type="text"
                    value={q.sentenceWithBlanks || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const matches = val.match(/\[([^\]]+)\]/g);
                      updateQuestion(idx, (cur) => ({
                        ...cur,
                        sentenceWithBlanks: val,
                        acceptedAnswers: matches
                          ? matches.map((m) => m.slice(1, -1).trim())
                          : cur.acceptedAnswers,
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-sm sm:text-xs font-semibold"
                  />
                </div>
              )}

              {q.type === 'WORD_REORDER' && (
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Câu đúng hoàn chỉnh (tự xáo trộn từ)
                  </label>
                  <input
                    type="text"
                    value={q.correctSentence || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const parts = val.split(/\s+/).filter(Boolean);
                      const shuffled = [...parts].sort(() => Math.random() - 0.5);
                      updateQuestion(idx, (cur) => ({
                        ...cur,
                        correctSentence: val,
                        words: shuffled,
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold"
                  />
                </div>
              )}

              {q.type === 'VOCABULARY' && q.vocabItems && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-500">
                      Danh sách từ mới (Tiếng Anh • Phiên âm • Tiếng Việt)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(idx, (cur) => ({
                          ...cur,
                          vocabItems: [...(cur.vocabItems || []), { word: '', phonetic: '', meaning: '' }],
                        }))
                      }
                      className="text-xs font-bold text-brand hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm từ
                    </button>
                  </div>
                  {q.vocabItems.map((item, vIdx) => (
                    <div key={vIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Từ tiếng Anh (VD: environment)"
                        value={item.word}
                        onChange={(e) =>
                          updateQuestion(idx, (cur) => {
                            const items = [...(cur.vocabItems || [])];
                            items[vIdx] = { ...items[vIdx], word: e.target.value };
                            return { ...cur, vocabItems: items };
                          })
                        }
                        className="sm:col-span-4 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                      />
                      <input
                        type="text"
                        placeholder="Phiên âm (VD: /ɪnˈvaɪrənmənt/)"
                        value={item.phonetic || ''}
                        onChange={(e) =>
                          updateQuestion(idx, (cur) => {
                            const items = [...(cur.vocabItems || [])];
                            items[vIdx] = { ...items[vIdx], phonetic: e.target.value };
                            return { ...cur, vocabItems: items };
                          })
                        }
                        className="sm:col-span-4 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-xs"
                      />
                      <div className="sm:col-span-4 flex items-center gap-1.5">
                        <input
                          type="text"
                          placeholder="Nghĩa tiếng Việt"
                          value={item.meaning}
                          onChange={(e) =>
                            updateQuestion(idx, (cur) => {
                              const items = [...(cur.vocabItems || [])];
                              items[vIdx] = { ...items[vIdx], meaning: e.target.value };
                              return { ...cur, vocabItems: items };
                            })
                          }
                          className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold"
                        />
                        {q.vocabItems && q.vocabItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(idx, (cur) => ({
                                ...cur,
                                vocabItems: cur.vocabItems?.filter((_, i) => i !== vIdx),
                              }))
                            }
                            className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {q.type === 'MATCHING' && q.pairs && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-500">Các cặp nối (Trái ↔ Phải)</label>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(idx, (cur) => ({
                          ...cur,
                          pairs: [...(cur.pairs || []), { left: '', right: '' }],
                        }))
                      }
                      className="text-xs font-bold text-brand hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm cặp
                    </button>
                  </div>
                  {q.pairs.map((pair, pIdx) => (
                    <div key={pIdx} className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Vế trái..."
                        value={pair.left}
                        onChange={(e) =>
                          updateQuestion(idx, (cur) => {
                            const pairs = [...(cur.pairs || [])];
                            pairs[pIdx] = { ...pairs[pIdx], left: e.target.value };
                            return { ...cur, pairs };
                          })
                        }
                        className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs font-semibold"
                      />
                      <input
                        type="text"
                        placeholder="Vế phải..."
                        value={pair.right}
                        onChange={(e) =>
                          updateQuestion(idx, (cur) => {
                            const pairs = [...(cur.pairs || [])];
                            pairs[pIdx] = { ...pairs[pIdx], right: e.target.value };
                            return { ...cur, pairs };
                          })
                        }
                        className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs font-semibold"
                      />
                      {q.pairs && q.pairs.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateQuestion(idx, (cur) => ({
                              ...cur,
                              pairs: (cur.pairs || []).filter((_, i) => i !== pIdx),
                            }))
                          }
                          className="p-2 text-slate-400 hover:text-rose-500 self-end sm:self-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {q.type === 'ERROR_CORRECTION' && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={q.sentence || ''}
                    onChange={(e) => updateQuestion(idx, (cur) => ({ ...cur, sentence: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs font-semibold"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={q.correctOption || 'A'}
                      onChange={(e) =>
                        updateQuestion(idx, (cur) => ({
                          ...cur,
                          correctOption: e.target.value as 'A' | 'B' | 'C' | 'D',
                        }))
                      }
                      className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                    >
                      <option value="A">Sai ở (A)</option>
                      <option value="B">Sai ở (B)</option>
                      <option value="C">Sai ở (C)</option>
                      <option value="D">Sai ở (D)</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Từ sửa đúng..."
                      value={q.correction || ''}
                      onChange={(e) => updateQuestion(idx, (cur) => ({ ...cur, correction: e.target.value }))}
                      className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold"
                    />
                  </div>
                </div>
              )}

              {q.type === 'READING_COMPREHENSION' && (
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Đoạn văn đọc hiểu</label>
                  <textarea
                    rows={5}
                    value={q.passage || ''}
                    onChange={(e) => updateQuestion(idx, (cur) => ({ ...cur, passage: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs leading-relaxed"
                  />
                </div>
              )}

              {q.type === 'ESSAY' && (
                <textarea
                  rows={2}
                  placeholder="Đoạn văn mẫu tham khảo (tùy chọn)..."
                  value={q.sampleAnswer || ''}
                  onChange={(e) => updateQuestion(idx, (cur) => ({ ...cur, sampleAnswer: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs"
                />
              )}

              <input
                type="text"
                placeholder="Giải thích ngắn gọn sau khi nộp bài (tùy chọn)..."
                value={q.explanation || ''}
                onChange={(e) => updateQuestion(idx, (cur) => ({ ...cur, explanation: e.target.value }))}
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs"
              />
            </div>
          ))
        )}
      </section>

      {/* Mobile Sticky Save Bar */}
      <div className="sm:hidden fixed bottom-16 inset-x-0 z-30 glass-bar border-t px-4 py-2.5 flex gap-2">
        {isEditMode && (
          <button
            type="button"
            onClick={handleDeleteAssignment}
            className="px-3.5 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 font-bold text-xs"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          disabled={isSaving}
          onClick={handleSave}
          className="flex-1 py-3 btn-brand font-extrabold text-sm rounded-xl flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Đang lưu & đồng bộ...' : isEditMode ? 'Lưu Thay Đổi' : `Lưu Bài Tập (${questions.length} câu)`}</span>
        </button>
      </div>
    </div>
  );
};
