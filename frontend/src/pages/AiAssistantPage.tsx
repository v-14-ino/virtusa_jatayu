import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  Lightbulb,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeResumeApi,
  clearAiChatHistoryApi,
  extractApiErrorMessage,
  getAiChatHistoryApi,
  getAiLanguagesApi,
  getLatestResumeAnalysisApi,
  sendAiChatApi,
} from '../api/client';
import { useLearner } from '../context/LearnerContext';
import { useToast } from '../components/Toast';
import { Modal } from '../components/Modal';
import { ProgressBar } from '../components/ProgressBar';
import { Skeleton, SkeletonCard } from '../components/Skeleton';
import type {
  AiChatMessage,
  LanguageOption,
  Proficiency,
  ResumeAnalysisResult,
  SkillAssignment,
} from '../types';

type TabKey = 'resume' | 'chat';

const PROFICIENCY_RANK: Record<Proficiency, number> = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
};

const PROFICIENCY_BADGE: Record<Proficiency, string> = {
  Beginner: 'border-slate-200 bg-slate-100 text-slate-700',
  Intermediate: 'border-amber-200 bg-amber-50 text-amber-800',
  Advanced: 'border-emerald-200 bg-emerald-50 text-emerald-800',
};

const FALLBACK_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', native_name: 'English' },
  { code: 'hi', name: 'Hindi', native_name: 'हिंदी' },
  { code: 'ta', name: 'Tamil', native_name: 'தமிழ்' },
  { code: 'te', name: 'Telugu', native_name: 'తెలుగు' },
  { code: 'es', name: 'Spanish', native_name: 'Español' },
  { code: 'fr', name: 'French', native_name: 'Français' },
];

const LOCALIZED_PROMPTS: Record<string, string[]> = {
  en: [
    'Explain Smart LMS',
    'What should I learn next?',
    'What are my gaps?',
    'How do I take a quiz?',
  ],
  hi: [
    'Smart LMS के बारे में विस्तार से बताएं',
    'मुझे आगे क्या सीखना चाहिए?',
    'मेरे स्किल गैप क्या हैं?',
    'क्विज़ कैसे दें?',
  ],
  ta: [
    'Smart LMS பற்றி விரிவாக விளக்கவும்',
    'அடுத்து நான் என்ன கற்க வேண்டும்?',
    'எனது திறன் இடைவெளிகள் என்ன?',
    'வினாடி வினா எப்படி எழுதுவது?',
  ],
  te: [
    'Smart LMS గురించి వివరంగా చెప్పండి',
    'నేను తర్వాత ఏమి నేర్చుకోవాలి?',
    'నా నైపుణ్య లోపాలు ఏమిటి?',
    'క్విజ్ ఎలా రాయాలి?',
  ],
  es: [
    'Explica Smart LMS',
    '¿Qué debería aprender después?',
    '¿Cuáles son mis brechas?',
    '¿Cómo hago un cuestionario?',
  ],
  fr: [
    'Expliquez Smart LMS',
    'Que devrais-je apprendre ensuite ?',
    'Quels sont mes écarts ?',
    'Comment passer un quiz ?',
  ],
};

interface ChatEntry extends AiChatMessage {
  meta?: {
    language_name?: string;
    provider?: string;
    topics?: string[];
  };
}

// Header badge uses descriptive "Local knowledge" while per-message meta uses concise "Local"; LLM labels match in both.
function formatProviderBadge(provider: string | undefined): string {
  if (!provider || provider === 'local') return 'Local knowledge';
  if (provider.startsWith('llm:')) return `LLM: ${provider.slice(4)}`;
  return provider;
}

function formatProviderMeta(provider: string | undefined): string | null {
  if (!provider) return null;
  if (provider === 'local') return 'Local';
  if (provider.startsWith('llm:')) return `LLM: ${provider.slice(4)}`;
  return provider;
}

function getPromptsForLanguage(lang: string): string[] {
  const key = lang === 'auto' ? 'en' : lang;
  return LOCALIZED_PROMPTS[key] ?? LOCALIZED_PROMPTS.en;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function MatchScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const stroke =
    clamped >= 80 ? '#10b981' : clamped >= 60 ? '#f59e0b' : '#f43f5e';

  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
      <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
        <circle
          cx="30"
          cy="30"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="5"
        />
        <circle
          cx="30"
          cy="30"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <span className="absolute text-sm font-bold tabular-nums text-slate-900">
        {clamped}%
      </span>
    </div>
  );
}

export function AiAssistantPage() {
  const toast = useToast();
  const { learner, learnerId, targetRole, loading: learnerLoading, updateSkills } =
    useLearner();

  const [activeTab, setActiveTab] = useState<TabKey>('resume');

  // Resume Analyzer state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [latestLoading, setLatestLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [applyingSkills, setApplyingSkills] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ResumeAnalysisResult | null>(null);
  const [selectedSkillIds, setSelectedSkillIds] = useState<number[]>([]);

  // AI Chat Coach state
  const [languages, setLanguages] = useState<LanguageOption[]>([]);
  const [languagesLoading, setLanguagesLoading] = useState(true);
  const [selectedLanguage, setSelectedLanguage] = useState<string>('auto');
  const [lastProvider, setLastProvider] = useState<string | null>(null);
  const [hasCustomPrompts, setHasCustomPrompts] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatLoaded, setChatLoaded] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [suggestedPrompts, setSuggestedPrompts] = useState<string[]>(
    LOCALIZED_PROMPTS.en
  );
  const [chatInput, setChatInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearingChat, setClearingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setLanguagesLoading(true);
    getAiLanguagesApi()
      .then((list) => {
        if (!active) return;
        setLanguages(Array.isArray(list) && list.length > 0 ? list : FALLBACK_LANGUAGES);
      })
      .catch(() => {
        if (!active) return;
        setLanguages(FALLBACK_LANGUAGES);
      })
      .finally(() => {
        if (active) setLanguagesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const syncSelectedSkills = useCallback((result: ResumeAnalysisResult | null) => {
    if (!result) {
      setSelectedSkillIds([]);
      return;
    }
    setSelectedSkillIds(result.extracted_skills.map((s) => s.skill_id));
  }, []);

  useEffect(() => {
    if (learnerId === null) return;
    let active = true;
    setLatestLoading(true);
    getLatestResumeAnalysisApi(learnerId)
      .then((res) => {
        if (!active) return;
        if (res.analysis) {
          setAnalysis(res.analysis);
          syncSelectedSkills(res.analysis);
        }
      })
      .catch(() => {
        if (!active) return;
      })
      .finally(() => {
        if (active) setLatestLoading(false);
      });
    return () => {
      active = false;
    };
  }, [learnerId, syncSelectedSkills]);

  const loadChatHistory = useCallback(async (id: number) => {
    setChatLoading(true);
    setChatError(null);
    try {
      const history = await getAiChatHistoryApi(id, 50);
      setMessages(history);
      setChatLoaded(true);
    } catch (err) {
      setChatError(extractApiErrorMessage(err));
    } finally {
      setChatLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'chat' || learnerId === null || chatLoaded) return;
    void loadChatHistory(learnerId);
  }, [activeTab, learnerId, chatLoaded, loadChatHistory]);

  useEffect(() => {
    if (activeTab === 'chat' && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab]);

  const handleFileChosen = (file: File | null) => {
    setResumeError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    setResumeText('');
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const dropped = event.dataTransfer.files?.[0] ?? null;
    if (dropped) {
      handleFileChosen(dropped);
    }
  };

  const canAnalyze =
    selectedFile !== null || resumeText.trim().length >= 40;

  const handleAnalyzeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (learnerId === null || !canAnalyze) return;
    setResumeError(null);
    setAnalyzing(true);
    try {
      const result = await analyzeResumeApi(
        learnerId,
        selectedFile
          ? { file: selectedFile }
          : { text: resumeText.trim() }
      );
      setAnalysis(result);
      syncSelectedSkills(result);
      toast.success(
        `Analyzed resume — found ${result.extracted_skills.length} skill(s), ${result.match_score}% match.`
      );
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setResumeError(msg);
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleSkillSelection = (skillId: number) => {
    setSelectedSkillIds((prev) =>
      prev.includes(skillId)
        ? prev.filter((id) => id !== skillId)
        : [...prev, skillId]
    );
  };

  const handleApplySkills = async () => {
    if (!learner || !analysis || selectedSkillIds.length === 0) return;
    setResumeError(null);
    setApplyingSkills(true);
    try {
      const merged = new Map<number, Proficiency>();
      for (const existing of learner.current_skills) {
        merged.set(existing.skill_id, existing.proficiency);
      }

      const selectedSet = new Set(selectedSkillIds);
      let appliedCount = 0;
      for (const extracted of analysis.extracted_skills) {
        if (!selectedSet.has(extracted.skill_id)) continue;
        const current = merged.get(extracted.skill_id);
        if (
          !current ||
          PROFICIENCY_RANK[extracted.proficiency] > PROFICIENCY_RANK[current]
        ) {
          merged.set(extracted.skill_id, extracted.proficiency);
        }
        appliedCount += 1;
      }

      const payload: SkillAssignment[] = Array.from(merged.entries()).map(
        ([skill_id, proficiency]) => ({ skill_id, proficiency })
      );
      await updateSkills(payload);
      toast.success(
        `Applied ${appliedCount} skill${appliedCount === 1 ? '' : 's'} to your profile.`
      );
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setResumeError(msg);
      toast.error(msg);
    } finally {
      setApplyingSkills(false);
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (learnerId === null || !trimmed || sending) return;

    const optimisticUser: ChatEntry = {
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setChatInput('');
    setChatError(null);
    setSending(true);
    try {
      const res = await sendAiChatApi(learnerId, trimmed, selectedLanguage);
      const responseProvider = res.provider ?? 'local';
      setLastProvider(responseProvider);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          created_at: new Date().toISOString(),
          meta: {
            language_name: res.language_name,
            provider: responseProvider,
            topics: res.topics,
          },
        },
      ]);
      if (Array.isArray(res.suggested_prompts) && res.suggested_prompts.length > 0) {
        setSuggestedPrompts(res.suggested_prompts);
        setHasCustomPrompts(true);
      }
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: "I couldn't process that right now. Please try again.",
          created_at: new Date().toISOString(),
        },
      ]);
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  const handleConfirmClearChat = async () => {
    if (learnerId === null) return;
    setClearingChat(true);
    try {
      await clearAiChatHistoryApi(learnerId);
      setMessages([]);
      setLastProvider(null);
      setHasCustomPrompts(false);
      setSuggestedPrompts(getPromptsForLanguage(selectedLanguage));
      setShowClearModal(false);
      toast.success('Chat history cleared.');
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setClearingChat(false);
    }
  };

  const handleLanguageChange = (nextLang: string) => {
    setSelectedLanguage(nextLang);
    if (!hasCustomPrompts || messages.length === 0) {
      setSuggestedPrompts(getPromptsForLanguage(nextLang));
    }
  };

  if (learnerLoading && !learner) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <SkeletonCard lines={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-sm">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>AI Career Assistant</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {learner?.name ?? 'Learner'} &middot;{' '}
            {targetRole?.role_name ?? 'No target role selected'}
          </p>
        </div>
        <span className="lms-badge border-indigo-200 bg-indigo-50 uppercase text-indigo-700">
          Learner
        </span>
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-card">
        <button
          type="button"
          onClick={() => setActiveTab('resume')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
            activeTab === 'resume'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>Resume Analyzer</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
            activeTab === 'chat'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span>AI Chat Coach</span>
        </button>
      </div>

      {activeTab === 'resume' && (
        <div className="space-y-6">
          <form onSubmit={handleAnalyzeSubmit} className="lms-card space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Upload or Paste Resume
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  PDF, TXT, MD, or CSV &middot; max 2 MB &middot; PDF max 15 pages
                </p>
              </div>
              {analysis?.created_at && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Last analyzed on {new Date(analysis.created_at).toLocaleString()}
                </span>
              )}
            </div>

            {resumeError && (
              <div
                className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                role="alert"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                  <span>{resumeError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setResumeError(null)}
                  className="text-xs font-semibold text-rose-700 underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                dragActive
                  ? 'border-indigo-500 bg-indigo-50/70'
                  : 'border-slate-300 bg-slate-50/70 hover:border-indigo-300'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md,.csv"
                className="hidden"
                onChange={(e) => handleFileChosen(e.target.files?.[0] ?? null)}
              />
              {selectedFile ? (
                <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 shadow-sm">
                  <FileText className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  <span className="text-sm font-semibold text-slate-900">
                    {selectedFile.name}
                  </span>
                  <span className="text-xs tabular-nums text-slate-500">
                    {formatFileSize(selectedFile.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      handleFileChosen(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              ) : (
                <>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-sm font-medium text-slate-700">
                    Drag &amp; drop your resume file here, or
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="lms-btn-secondary mt-2 py-1.5 text-xs"
                  >
                    Choose File
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-slate-400">
              <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
              <span>or paste resume text</span>
              <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
            </div>

            <div>
              <textarea
                rows={5}
                value={resumeText}
                disabled={selectedFile !== null}
                onChange={(e) => {
                  setResumeText(e.target.value);
                  setResumeError(null);
                }}
                placeholder="Paste your resume text (skills, projects, years of experience)..."
                className="lms-input"
              />
              {!selectedFile &&
                resumeText.trim().length > 0 &&
                resumeText.trim().length < 40 && (
                  <p className="mt-1 text-xs text-amber-700">
                    Enter at least 40 characters ({resumeText.trim().length}/40).
                  </p>
                )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Raw resume text is never stored or logged — only extracted skills and suggestions are saved.
              </p>
              <button
                type="submit"
                disabled={!canAnalyze || analyzing || learnerId === null}
                className="lms-btn-primary"
              >
                {analyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{analyzing ? 'Analyzing...' : 'Analyze Resume'}</span>
              </button>
            </div>
          </form>

          {latestLoading && !analysis && <SkeletonCard lines={4} />}

          {!targetRole && analysis && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
              <div className="flex items-center gap-2.5 text-sm text-indigo-950">
                <Compass className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />
                <span>
                  Choose a target role on Profile to compare gaps and improve your match score.
                </span>
              </div>
              <Link to="/" className="lms-btn-primary py-1.5 text-xs">
                <span>Go to Profile</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          {analysis && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="lms-card flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Match Score
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {analysis.match_score}/100
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Upload/paste to refresh
                    </p>
                  </div>
                  <MatchScoreRing score={analysis.match_score} />
                </div>

                <div className="lms-card flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Extracted Skills
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-indigo-700">
                      {analysis.extracted_skills.length}
                    </p>
                  </div>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>

                <div className="lms-card flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Best Fit Role
                    </p>
                    <p className="mt-1.5 truncate text-base font-bold text-slate-900">
                      {analysis.best_fit_roles[0]?.role_name ?? '—'}
                    </p>
                    {analysis.best_fit_roles[0] && (
                      <p className="text-xs font-semibold tabular-nums text-emerald-700">
                        {analysis.best_fit_roles[0].match_percent}% match
                      </p>
                    )}
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>

                <div className="lms-card flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Target-Role Gaps
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-rose-700">
                      {analysis.target_role
                        ? analysis.gaps_for_target_role.length
                        : '—'}
                    </p>
                  </div>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                    <Target className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </div>

              <section className="lms-card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Extracted Skills ({analysis.extracted_skills.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Applying merges with your profile and never downgrades existing proficiency.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={
                      applyingSkills ||
                      analysis.extracted_skills.length === 0 ||
                      selectedSkillIds.length === 0
                    }
                    onClick={() => void handleApplySkills()}
                    className="lms-btn-primary py-2 text-xs"
                  >
                    {applyingSkills && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {applyingSkills
                        ? 'Applying...'
                        : `Apply Selected Skills to My Profile (${selectedSkillIds.length})`}
                    </span>
                  </button>
                </div>

                {analysis.extracted_skills.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
                    No catalog skills found in this resume. Try adding specific skill names or a summary section.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {analysis.extracted_skills.map((skill) => {
                      const checked = selectedSkillIds.includes(skill.skill_id);
                      const shortEvidence =
                        skill.evidence.length > 90
                          ? `${skill.evidence.slice(0, 90)}...`
                          : skill.evidence;
                      return (
                        <label
                          key={skill.skill_id}
                          className="flex cursor-pointer flex-wrap items-start justify-between gap-3 py-3 hover:bg-slate-50/70"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSkillSelection(skill.skill_id)}
                              className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900">
                                  {skill.skill_name}
                                </span>
                                <span
                                  className={`lms-badge ${PROFICIENCY_BADGE[skill.proficiency]}`}
                                >
                                  {skill.proficiency}
                                </span>
                                <span className="text-xs font-medium tabular-nums text-slate-500">
                                  {Math.round(skill.confidence * 100)}% conf.
                                </span>
                                {skill.years_experience !== null && (
                                  <span className="lms-badge border-sky-200 bg-sky-50 text-sky-700 tabular-nums">
                                    {skill.years_experience} yr
                                    {skill.years_experience === 1 ? '' : 's'}
                                  </span>
                                )}
                              </div>
                              <p
                                className="text-xs text-slate-500"
                                title={skill.evidence}
                              >
                                &ldquo;{shortEvidence}&rdquo;
                              </p>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="grid gap-6 lg:grid-cols-12">
                <section className="lms-card space-y-4 lg:col-span-6">
                  <h3 className="text-base font-semibold text-slate-900">
                    Best Fit Roles
                  </h3>
                  {analysis.best_fit_roles.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Not enough signals to rank roles.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {analysis.best_fit_roles.map((role) => (
                        <div
                          key={role.role_id}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {role.role_name}
                            </span>
                            {role.category && (
                              <span className="lms-badge border-slate-200 bg-white text-slate-600">
                                {role.category}
                              </span>
                            )}
                          </div>
                          <ProgressBar
                            percent={role.match_percent}
                            label="Role Match"
                          />
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {role.matched_skills.map((name) => (
                              <span
                                key={`m-${name}`}
                                className="lms-badge border-emerald-200 bg-emerald-50 text-emerald-700"
                              >
                                {name}
                              </span>
                            ))}
                            {role.missing_skills.map((name) => (
                              <span
                                key={`x-${name}`}
                                className="lms-badge border-rose-200 bg-rose-50 text-rose-700"
                              >
                                {name}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="lms-card space-y-4 lg:col-span-6">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />
                    <h3 className="text-base font-semibold text-slate-900">
                      Suggestions &amp; Recommended Courses
                    </h3>
                  </div>

                  {analysis.suggestions.length > 0 && (
                    <ul className="space-y-2 text-sm text-slate-700">
                      {analysis.suggestions.map((tip, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 rounded-lg border border-slate-200/70 bg-slate-50/70 px-3 py-2 text-xs leading-relaxed"
                        >
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700">
                            {idx + 1}
                          </span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {analysis.recommended_courses.length > 0 && (
                    <div className="border-t border-slate-100 pt-3">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Recommended Courses</span>
                      </p>
                      <div className="space-y-2">
                        {analysis.recommended_courses.map((course) => (
                          <div
                            key={course.course_id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">
                                {course.title}
                              </p>
                              <p className="text-slate-500">{course.skill_name}</p>
                            </div>
                            <span className="shrink-0 tabular-nums text-slate-600">
                              {course.level} &middot; {course.duration_hours}h
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'chat' && (
        <section className="lms-card flex flex-col space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                AI Career Coach
              </h2>
              <p className="text-xs text-slate-500">
                Grounded in your skills, gaps, roadmap, progress, resume, and Smart LMS knowledge base.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {lastProvider && (
                <span className="lms-badge border-slate-200 bg-slate-100 text-slate-700">
                  {formatProviderBadge(lastProvider)}
                </span>
              )}
              {languagesLoading ? (
                <Skeleton className="h-8 w-36 rounded-lg" />
              ) : (
                <select
                  aria-label="Language"
                  value={selectedLanguage}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="lms-input w-auto max-w-full py-1.5 text-xs font-medium"
                >
                  <option value="auto">Auto-detect</option>
                  {languages.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.native_name} ({lang.name})
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={messages.length === 0}
                onClick={() => setShowClearModal(true)}
                className="lms-btn-secondary py-1.5 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Chat</span>
              </button>
            </div>
          </div>

          {chatError && (
            <div
              className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800"
              role="alert"
            >
              <span>{chatError}</span>
              {learnerId !== null && (
                <button
                  type="button"
                  onClick={() => void loadChatHistory(learnerId)}
                  className="font-semibold underline"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          <div className="min-h-[360px] max-h-[520px] space-y-3 overflow-y-auto rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
            {chatLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-3/4 rounded-2xl" />
                <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
                <Skeleton className="h-14 w-2/3 rounded-2xl" />
              </div>
            ) : messages.length === 0 ? (
              <div className="space-y-4">
                <div className="max-w-lg rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 shadow-sm">
                  Hi {learner?.name ?? 'there'}! I can explain all of Smart LMS (roles, features, roadmap, quizzes, reports, and AI resume analyzer) as well as your skill gaps and next steps — in 6 languages (English, हिंदी, தமிழ், తెలుగు, Español, Français). Try one of the questions below.
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const providerMeta = formatProviderMeta(msg.meta?.provider);
                const metaParts: string[] = [];
                if (msg.meta?.language_name) metaParts.push(msg.meta.language_name);
                if (providerMeta) metaParts.push(providerMeta);
                const metaTopics = msg.meta?.topics ?? [];
                return (
                  <div
                    key={msg.id ?? `local-${idx}`}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap sm:max-w-[75%] ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'border border-slate-200 bg-white text-slate-900 shadow-sm'
                      }`}
                    >
                      {msg.content}
                    </div>
                    {msg.role === 'assistant' && metaParts.length > 0 && (
                      <p className="mt-1 px-1 text-[11px] text-slate-500">
                        {metaParts.join(' · ')}
                        {metaTopics.length > 0
                          ? ` · Topics: ${metaTopics.join(', ')}`
                          : ''}
                      </p>
                    )}
                  </div>
                );
              })
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" aria-hidden="true" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="flex flex-wrap gap-2">
            {suggestedPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setChatInput(prompt)}
                className="rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-100"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              type="text"
              maxLength={2000}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about your gaps, roadmap, courses, or resume..."
              aria-label="Chat message"
              className="lms-input flex-1"
            />
            <button
              type="submit"
              disabled={sending || !chatInput.trim() || learnerId === null}
              className="lms-btn-primary shrink-0"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Send</span>
            </button>
          </form>
        </section>
      )}

      <Modal
        open={showClearModal}
        size="sm"
        title="Clear chat history?"
        subtitle="This removes all saved messages with the AI Career Coach."
        onClose={() => setShowClearModal(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowClearModal(false)}
              className="lms-btn-secondary py-1.5 text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={clearingChat}
              onClick={() => void handleConfirmClearChat()}
              className="lms-btn bg-rose-600 py-1.5 text-xs text-white hover:bg-rose-700"
            >
              {clearingChat ? 'Clearing...' : 'Confirm Clear'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Are you sure you want to delete your conversation history? You can start a new chat anytime.
        </p>
      </Modal>
    </div>
  );
}
