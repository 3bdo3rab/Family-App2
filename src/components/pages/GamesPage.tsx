import React, { useState } from 'react';
import { FamilyQuizQuestion } from '../../data/mockData';
import { Storage } from '../../data/storage';
import confetti from 'canvas-confetti';
import { Gamepad2, Award, RotateCcw, CheckCircle, HelpCircle, Plus, Trash2 } from 'lucide-react';
import { confirmDelete } from '../common/ConfirmDialog';

export const GamesPage: React.FC = () => {
  const [questions, setQuestions] = useState<FamilyQuizQuestion[]>(() => Storage.getQuizQuestions());
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [gameFinished, setGameFinished] = useState(false);

  // Add custom family question form
  const [showAddForm, setShowAddForm] = useState(false);
  const [qText, setQText] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [opt4, setOpt4] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  const [hintText, setHintText] = useState('');

  const currentQ = questions[currentQIndex];

  const handleSelectOption = (idx: number) => {
    if (isAnswered || !currentQ) return;
    setSelectedOption(idx);
    setIsAnswered(true);

    if (idx === currentQ.answerIndex) {
      setScore((prev) => prev + 1);
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 }
      });
    }
  };

  const handleNext = () => {
    if (currentQIndex + 1 < questions.length) {
      setCurrentQIndex((prev) => prev + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    } else {
      setGameFinished(true);
      confetti({
        particleCount: 120,
        spread: 100,
        origin: { y: 0.6 }
      });
    }
  };

  const handleRestart = () => {
    setCurrentQIndex(0);
    setScore(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setGameFinished(false);
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const opts = [opt1, opt2, opt3, opt4].map((o) => o.trim()).filter(Boolean);
    if (!qText.trim() || opts.length < 2) return;

    const safeCorrectIdx = correctIdx < opts.length ? correctIdx : 0;
    const newQ: FamilyQuizQuestion = {
      id: Date.now(),
      question: qText.trim(),
      options: opts,
      answerIndex: safeCorrectIdx,
      hint: hintText.trim() || 'من ذكريات العيلة الجميلة!'
    };
    const updated = [...questions, newQ];
    setQuestions(updated);
    Storage.setQuizQuestions(updated);

    setQText('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setOpt4('');
    setCorrectIdx(0);
    setHintText('');
    setShowAddForm(false);
    setGameFinished(false);
  };

  const handleDeleteCurrentQuestion = async () => {
    if (!currentQ) return;
    const ok = await confirmDelete({
      title: 'حذف السؤال؟',
      itemName: currentQ.question.slice(0, 45),
      message: 'هل تريد حذف هذا السؤال من أسئلة العيلة؟'
    });
    if (!ok) return;
    const updated = questions.filter((q) => q.id !== currentQ.id);
    setQuestions(updated);
    Storage.setQuizQuestions(updated);
    setCurrentQIndex(0);
    setScore(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setGameFinished(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <Gamepad2 className="h-6 w-6 text-emerald-600" />
            ألعاب وتحديات العيلة
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            أنشئ بنك أسئلة خاص بعيلتك لتعزيز المودة والضحكات في الجلسات العائلية
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="toy-btn toy-btn-green text-xs py-2 px-4 rounded-xl"
        >
          <Plus className="h-4 w-4" />
          <span>{showAddForm ? 'إغلاق النموذج' : 'إضافة سؤال للعيلة'}</span>
        </button>
      </div>

      {/* Add Custom Question Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddQuestion}
          className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-3 text-right"
        >
          <h3 className="font-display text-base font-black text-[#1553b8]">إضافة سؤال جديد لمسابقة العيلة</h3>
          <input
            type="text"
            required
            value={qText}
            onChange={(e) => setQText(e.target.value)}
            placeholder="نص السؤال (مثلاً: شو أكلة العيلة المفضلة يوم الجمعة؟)"
            className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={opt1}
              onChange={(e) => setOpt1(e.target.value)}
              placeholder="الخيار 1 (مطلوب)"
              className="rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
            />
            <input
              type="text"
              required
              value={opt2}
              onChange={(e) => setOpt2(e.target.value)}
              placeholder="الخيار 2 (مطلوب)"
              className="rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
            />
            <input
              type="text"
              value={opt3}
              onChange={(e) => setOpt3(e.target.value)}
              placeholder="الخيار 3 (اختياري)"
              className="rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
            />
            <input
              type="text"
              value={opt4}
              onChange={(e) => setOpt4(e.target.value)}
              placeholder="الخيار 4 (اختياري)"
              className="rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={correctIdx}
              onChange={(e) => setCorrectIdx(Number(e.target.value))}
              className="rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-500"
            >
              <option value={0}>الإجابة الصحيحة: الخيار 1</option>
              <option value={1}>الإجابة الصحيحة: الخيار 2</option>
              {opt3.trim() && <option value={2}>الإجابة الصحيحة: الخيار 3</option>}
              {opt4.trim() && <option value={3}>الإجابة الصحيحة: الخيار 4</option>}
            </select>
            <input
              type="text"
              value={hintText}
              onChange={(e) => setHintText(e.target.value)}
              placeholder="تلميح أو قصة قصيرة بعد الإجابة (اختياري)"
              className="rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="toy-btn toy-btn-blue text-xs py-2 px-5 rounded-xl">
              حفظ السؤال
            </button>
          </div>
        </form>
      )}

      <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-6 shadow-[0_0_0_1px_#e9dec4,0_10px_20px_rgba(120,95,40,0.1)] text-right">
        {questions.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <div className="text-5xl">🎲</div>
            <h3 className="font-display text-lg font-black text-[#1553b8]">
              لا توجد أسئلة مضافة بعد
            </h3>
            <p className="text-xs font-bold text-slate-500 max-w-md mx-auto leading-relaxed">
              أضف أسئلة حقيقية عن مواقف وذكريات عائلتك لتبدأوا اللعب معاً في السهرات والجمعات!
            </p>
            <button
              onClick={() => setShowAddForm(true)}
              className="toy-btn toy-btn-blue text-xs py-2.5 px-5 rounded-xl mx-auto"
            >
              <Plus className="h-4 w-4" /> أضف أول سؤال للعيلة
            </button>
          </div>
        ) : !gameFinished && currentQ ? (
          <div>
            {/* Header / Progress */}
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-amber-200">
              <span className="text-xs font-black text-amber-900 bg-amber-100 px-3 py-1 rounded-full">
                السؤال {currentQIndex + 1} من {questions.length}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full flex items-center gap-1">
                  <Award className="h-3.5 w-3.5" /> النقاط: {score}
                </span>
                <button
                  onClick={handleDeleteCurrentQuestion}
                  title="حذف هذا السؤال"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Question */}
            <div className="my-6">
              <h3 className="font-display text-lg sm:text-xl font-black text-[#1553b8] leading-relaxed">
                {currentQ.question}
              </h3>
            </div>

            {/* Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentQ.options.map((option, idx) => {
                let btnStyle = 'border-amber-200 bg-white hover:border-blue-400';
                if (isAnswered) {
                  if (idx === currentQ.answerIndex) {
                    btnStyle = 'border-emerald-500 bg-emerald-100 text-emerald-950 font-black';
                  } else if (idx === selectedOption) {
                    btnStyle = 'border-red-400 bg-red-100 text-red-950';
                  } else {
                    btnStyle = 'border-slate-200 bg-slate-50 opacity-60';
                  }
                }

                return (
                  <button
                    key={idx}
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(idx)}
                    className={`flex items-center justify-between rounded-2xl border-2 p-4 text-right text-xs sm:text-sm font-bold shadow-sm transition active:scale-95 ${btnStyle}`}
                  >
                    <span>{option}</span>
                    {isAnswered && idx === currentQ.answerIndex && (
                      <CheckCircle className="h-5 w-5 text-emerald-600" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Hint / Explanation */}
            {isAnswered && (
              <div className="mt-5 rounded-2xl bg-amber-100/70 p-4 border border-amber-300/80 text-xs font-bold text-amber-900 flex items-start gap-2">
                <HelpCircle className="h-4 w-4 mt-0.5 text-amber-700 flex-shrink-0" />
                <div>
                  <b>تلميح الذكرى:</b> {currentQ.hint}
                </div>
              </div>
            )}

            {/* Next Button */}
            {isAnswered && (
              <div className="mt-6 text-left">
                <button
                  onClick={handleNext}
                  className="toy-btn toy-btn-blue text-xs sm:text-sm py-2.5 px-6"
                >
                  {currentQIndex + 1 < questions.length ? 'السؤال التالي ←' : 'عرض النتيجة 🏆'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="py-10 text-center space-y-4">
            <span className="text-6xl">🏆</span>
            <h3 className="font-display text-2xl font-black text-[#1553b8]">
              مبروك! أنهيتم مسابقة العيلة!
            </h3>
            <p className="text-sm font-bold text-slate-600">
              حصلتم على {score} من أصل {questions.length} إجابات صحيحة!
            </p>
            <button
              onClick={handleRestart}
              className="toy-btn toy-btn-green text-xs sm:text-sm py-2.5 px-6 gap-2"
            >
              <RotateCcw className="h-4 w-4" /> اللعب مرة ثانية
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
