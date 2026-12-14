import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import TaskList from '../components/TaskList';
import CopyYesterdayModal from '../components/CopyYesterdayModal';
import useCurrentUser from '../hooks/useCurrentUser';
import {
  formatFullDate,
  fromDateKey,
  getYesterdayKey,
  todayKey,
  toDateKey,
} from '../utils/dateUtils';
import {
  getTasksForDate,
  saveTasksForDate,
  createEmptyTask,
  cloneTasksFromDate,
} from '../hooks/useTasks';
import useSupabaseToken from '../hooks/useSupabaseToken';
import { isGuestModeEnabled } from '../utils/guestMode';
import { fetchUserProfile } from '../utils/profileStore';
import { verifyDiaryPin } from '../utils/diaryCrypto';
import { loadDiary, saveDiary } from '../utils/diaryStore';
import DiaryLoader from '../components/DiaryLoader';

export default function DayPage() {
  const { dateKey } = useParams();
  const navigate = useNavigate();
  const { userId } = useCurrentUser();
  const { token: supabaseToken, isReady: supabaseReady } = useSupabaseToken();
  const [tasks, setTasks] = useState([]);
  const [yesterdayTasks, setYesterdayTasks] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [savedIndicator, setSavedIndicator] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadedDateKey, setLoadedDateKey] = useState('');
  const tasksDirty = useRef(false);
  const [copyLoading, setCopyLoading] = useState(false);
  const [diaryProfile, setDiaryProfile] = useState(null);
  const [diaryProfileReady, setDiaryProfileReady] = useState(false);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [diaryPromptVisible, setDiaryPromptVisible] = useState(false);
  const [diaryText, setDiaryText] = useState('');
  const [diaryPin, setDiaryPin] = useState('');
  const [diaryError, setDiaryError] = useState('');
  const [diaryBusy, setDiaryBusy] = useState(false);

  const date = fromDateKey(dateKey);
  const isToday = dateKey === todayKey();
  const yesterdayKey = getYesterdayKey(dateKey);

  useEffect(() => {
    let active = true;
    if (!userId || !supabaseReady || isGuestModeEnabled()) return () => { active = false; };
    setDiaryProfileReady(false);
    fetchUserProfile(userId, supabaseToken)
      .then((profile) => { if (active) setDiaryProfile(profile); })
      .catch(() => { if (active) setDiaryProfile(null); })
      .finally(() => { if (active) setDiaryProfileReady(true); });
    return () => { active = false; };
  }, [userId, supabaseReady, supabaseToken]);

  useEffect(() => {
    setDiaryOpen(false);
    setDiaryPromptVisible(false);
    setDiaryText('');
    setDiaryPin('');
    setDiaryError('');
  }, [dateKey]);

  useEffect(() => {
    if (!diaryPromptVisible) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') setDiaryPromptVisible(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [diaryPromptVisible]);

  async function unlockDiary(event) {
    event.preventDefault();
    setDiaryError('');
    if (!diaryProfile?.diary_pin_check) {
      setDiaryError('Set a diary PIN in your profile before writing entries.');
      return;
    }
    setDiaryBusy(true);
    try {
      if (!(await verifyDiaryPin(diaryPin, diaryProfile))) {
        setDiaryError('That PIN did not match.');
        return;
      }
      const text = await loadDiary(dateKey, userId, diaryPin, diaryProfile, supabaseToken);
      setDiaryText(text);
      setDiaryOpen(true);
    } catch { setDiaryError('Could not open your diary because of a database error. Please try again later.'); }
    finally { setDiaryBusy(false); }
  }

  async function saveDiaryEntry() {
    setDiaryBusy(true);
    setDiaryError('');
    try { await saveDiary(dateKey, diaryText, userId, diaryPin, diaryProfile, supabaseToken); }
    catch { setDiaryError('Could not save your diary because of a database error. Please try again later.'); }
    finally { setDiaryBusy(false); }
  }

  function flashSaved() {
    setSavedIndicator(true);
    setTimeout(() => setSavedIndicator(false), 1500);
  }

  async function openCopyYesterday() {
    setCopyLoading(true);
    try {
      const previousTasks = await cloneTasksFromDate(yesterdayKey, userId, supabaseToken);
      setYesterdayTasks(previousTasks);
      setShowModal(true);
    } finally { setCopyLoading(false); }
  }

  // Load tasks on mount / dateKey change
  useEffect(() => {
    let active = true;
    if (isGuestModeEnabled()) {
      setTasks([]);
      setYesterdayTasks([]);
      tasksDirty.current = false;
      setIsLoaded(true);
      setLoadedDateKey(dateKey);
      return () => { active = false; };
    }

    if (!userId || !supabaseReady) return () => { active = false; };
    setIsLoaded(false);
    getTasksForDate(dateKey, userId, supabaseToken).then((t) => {
      if (active) {
        setTasks(t);
        tasksDirty.current = false;
        setIsLoaded(true);
        setLoadedDateKey(dateKey);
      }
    });
    return () => { active = false; };
  }, [dateKey, yesterdayKey, userId, supabaseReady, supabaseToken]);

  // Auto-save whenever tasks change
  useEffect(() => {
    if (!isLoaded || loadedDateKey !== dateKey || !tasksDirty.current) return;
    tasksDirty.current = false;
    saveTasksForDate(dateKey, tasks, userId, supabaseToken);
    flashSaved();
  }, [tasks, dateKey, isLoaded, loadedDateKey, userId, supabaseToken]);

  function addTask() {
    tasksDirty.current = true;
    setTasks((prev) => [...prev, createEmptyTask()]);
  }

  function handleChange(id, field, value) {
    tasksDirty.current = true;
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: value } : t))
    );
  }

  function handleDelete(id) {
    tasksDirty.current = true;
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }

  function handleCopyConfirm(copiedTasks) {
    tasksDirty.current = true;
    setTasks((prev) => {
      // Avoid duplicating identical names if already present
      const existingNames = new Set(prev.map((t) => t.name.trim()));
      const fresh = copiedTasks.filter((t) => !existingNames.has(t.name.trim()));
      return [...prev, ...fresh];
    });
    setShowModal(false);
  }

  function goToPrevDay() {
    const d = new Date(date);
    d.setDate(d.getDate() - 1);
    navigate(`/day/${toDateKey(d)}`);
  }

  function goToNextDay() {
    const d = new Date(date);
    d.setDate(d.getDate() + 1);
    navigate(`/day/${toDateKey(d)}`);
  }

  const done = tasks.filter((t) => t.status === 'done').length;
  const notDone = tasks.filter((t) => t.status === 'not_done').length;
  const pending = tasks.filter((t) => t.status === 'pending').length;
  const progressPct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="page day-page">
      {/* Header */}
      <header className="day-header">
        <button className="day-back-btn" onClick={() => navigate('/')} aria-label="Back to calendar">
          ← Calendar
        </button>

        <div className="day-header-center">
          <div className="day-date-display">
            {isToday && <span className="day-today-badge">TODAY</span>}
            <div className="day-date-nav">
              <button className="day-nav-arrow" onClick={goToPrevDay} aria-label="Previous day">‹</button>
              <h1 className="day-date-title">{formatFullDate(date)}</h1>
              <button className="day-nav-arrow" onClick={goToNextDay} aria-label="Next day">›</button>
            </div>
          </div>

          {/* Progress bar */}
          {tasks.length > 0 && (
            <div className="day-progress-section">
              <div className="day-progress-bar-wrap">
                <div
                  className="day-progress-bar-fill"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="day-stats">
                <span className="stat stat--done">✓ {done} done</span>
                <span className="stat stat--not-done">✗ {notDone} skipped</span>
                <span className="stat stat--pending">○ {pending} pending</span>
              </div>
            </div>
          )}
        </div>

        <div className="day-header-right">
          {savedIndicator && <span className="save-indicator">✓ Saved</span>}
        </div>
      </header>

      {/* Action bar */}
      <div className="day-action-bar">
        <button
          id="add-task-btn"
          className="btn btn-primary day-action-btn day-action-btn--add"
          onClick={addTask}
          disabled={!isLoaded || loadedDateKey !== dateKey}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
          Add Task
        </button>
        <button
          id="copy-yesterday-btn"
          className="btn btn-secondary day-action-btn day-action-btn--copy"
          onClick={openCopyYesterday}
          disabled={copyLoading || !isLoaded || loadedDateKey !== dateKey}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M8 8h10v10H8z" />
            <path d="M6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            <path d="M11 13h4" />
            <path d="M13 11v4" />
          </svg>
          {copyLoading ? 'Loading…' : 'Copy Yesterday'}
        </button>
        {!isGuestModeEnabled() && userId && <button className="btn btn-secondary day-action-btn day-action-btn--diary" onClick={() => setDiaryPromptVisible((visible) => !visible)}>
          <span aria-hidden="true">✎</span> How was your day? <span className="diary-tamil">Epdi pochu iniku?</span>
        </button>}
      </div>

      {diaryPromptVisible && (
      <div className="modal-backdrop diary-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDiaryPromptVisible(false); }}>
      <section className="modal-box diary-modal" role="dialog" aria-modal="true" aria-labelledby="diary-modal-title" aria-label="Daily diary">
        <div className="diary-section__intro">
          <div><span className="diary-eyebrow">A little space for you</span><h2 id="diary-modal-title">How was your day? <span>· Epdi pochu iniku?</span></h2></div>
          <button className="modal-close-btn" type="button" aria-label="Close diary" onClick={() => setDiaryPromptVisible(false)}>×</button>
        </div>
        {!diaryProfileReady ? <DiaryLoader label="Preparing your private diary…" /> : !diaryOpen ? (
          <form className="diary-unlock" onSubmit={unlockDiary}>
            <p>Your entry is encrypted and can be opened with your diary PIN on any date.</p>
            <div className="diary-unlock__controls">
              <input className="task-input" type="password" inputMode="numeric" pattern="[0-9]{4,8}" minLength={4} maxLength={8} placeholder="Enter diary PIN" value={diaryPin} onChange={(event) => setDiaryPin(event.target.value)} aria-label="Diary PIN" />
              <button className="btn btn-primary day-action-btn" type="submit" disabled={diaryBusy}>{diaryBusy ? 'Opening…' : 'Unlock diary'}</button>
            </div>
          </form>
        ) : (
          <div className="diary-editor">
            <textarea value={diaryText} onChange={(event) => setDiaryText(event.target.value)} placeholder="What made you smile today? What felt challenging? Write whatever is on your mind…" rows={8} aria-label="Diary entry" />
            <div className="diary-editor__footer"><span>Only you can read this with your PIN.</span><button type="button" className="btn btn-primary day-action-btn" onClick={saveDiaryEntry} disabled={diaryBusy}>{diaryBusy ? 'Saving…' : 'Save entry'}</button></div>
          </div>
        )}
        {diaryError && <p className="diary-error" role="alert">{diaryError}{diaryError.includes('Set a diary PIN') && <> <Link to="/profile">Go to profile</Link></>}</p>}
      </section>
      </div>
      )}

      {/* Task list */}
      <main className="day-main">
        {!isLoaded || loadedDateKey !== dateKey ? <DiaryLoader label="Opening your day…" /> : <TaskList
          tasks={tasks}
          onChange={handleChange}
          onDelete={handleDelete}
        />}

        {tasks.length > 0 && (
          <div className="day-add-row">
            <button className="btn btn-ghost" onClick={addTask}>+ Add another task</button>
          </div>
        )}
      </main>

      {/* Copy yesterday modal */}
      {showModal && (
        <CopyYesterdayModal
          yesterdayTasks={yesterdayTasks}
          onConfirm={handleCopyConfirm}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
}
