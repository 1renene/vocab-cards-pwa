import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as XLSX from 'xlsx';
import { completeMagicLinkCallback, fetchUserData, isSupabaseConfigured, requestMagicLink, saveUserData, signOut } from './supabase.js';
import './styles.css';

const STORAGE_KEY = 'wordly-vocab-v1';
const SYNCED_ACCOUNT_KEY = 'wordly-synced-account-v1';
const sampleSets = [
  {
    id: 'set-toeic', name: 'TOEIC 高頻單字', exam: '多益', description: '職場與閱讀高頻核心字彙', accent: 'purple',
    cards: [
      { id: 'toeic-1', word: 'abandon', definition: 'to leave someone or something completely', meaning: '放棄；遺棄', pos: 'verb', tags: ['高頻', 'Unit 1'], example: 'The company had to abandon the project.', note: '', marked: true, streak: 0, ease: 2.5, nextReview: null, lastResult: null },
      { id: 'toeic-2', word: 'accurate', definition: 'correct and exact in every detail', meaning: '正確的；精確的', pos: 'adjective', tags: ['高頻', 'Unit 1'], example: 'Please make sure the information is accurate.', note: '', marked: false, streak: 1, ease: 2.5, nextReview: null, lastResult: 'good' },
      { id: 'toeic-3', word: 'implement', definition: 'to put a plan or decision into effect', meaning: '實施；執行', pos: 'verb', tags: ['職場', 'Unit 2'], example: 'We will implement the new policy next month.', note: '', marked: true, streak: 0, ease: 2.3, nextReview: null, lastResult: 'hard' },
      { id: 'toeic-4', word: 'mandatory', definition: 'required by a rule or law', meaning: '強制的；義務的', pos: 'adjective', tags: ['職場', 'Unit 2'], example: 'Attendance at the training session is mandatory.', note: '', marked: false, streak: 2, ease: 2.7, nextReview: null, lastResult: 'easy' },
      { id: 'toeic-5', word: 'revenue', definition: 'income that a company receives from its business activities', meaning: '收入；營收', pos: 'noun', tags: ['商業', 'Unit 3'], example: 'The company reported record revenue this quarter.', note: '', marked: false, streak: 0, ease: 2.5, nextReview: null, lastResult: null },
    ]
  },
  {
    id: 'set-school', name: '學校期中 Unit 3', exam: '學校考試', description: '本週考試範圍', accent: 'orange',
    cards: [
      { id: 'school-1', word: 'consequence', definition: 'a result or effect of an action or condition', meaning: '結果；後果', pos: 'noun', tags: ['Unit 3'], example: 'Every choice has a consequence.', note: '', marked: true, streak: 0, ease: 2.5, nextReview: null, lastResult: null },
      { id: 'school-2', word: 'distinct', definition: 'clearly different or separate', meaning: '明顯不同的；獨特的', pos: 'adjective', tags: ['Unit 3'], example: 'The twins have distinct personalities.', note: '', marked: false, streak: 1, ease: 2.5, nextReview: null, lastResult: 'good' },
      { id: 'school-3', word: 'obtain', definition: 'to get something, especially by making an effort', meaning: '獲得；取得', pos: 'verb', tags: ['Unit 3'], example: 'You need permission to obtain the files.', note: '', marked: false, streak: 0, ease: 2.5, nextReview: null, lastResult: null },
    ]
  }
];

function loadData() {
  try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); return saved?.sets?.length ? saved : { sets: sampleSets, currentSetId: sampleSets[0].id }; } catch { return { sets: sampleSets, currentSetId: sampleSets[0].id }; }
}
function uid(prefix = 'id') { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
function dateKey(value = new Date()) { return new Date(value).toISOString().slice(0, 10); }
function daysFromNow(days) { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString(); }
function due(card) { return !card.nextReview || new Date(card.nextReview) <= new Date(); }
function Icon({ name, size = 20 }) {
  const paths = { home: 'M3 10.5 12 3l9 7.5M5 9v11h14V9M9 20v-6h6v6', cards: 'M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5zM7 7h10M7 11h7', library: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5A2.5 2.5 0 0 1 4 16.5zM4 7h15', upload: 'M12 16V4m0 0L7 9m5-5 5 5M5 20h14', star: 'M12 3.8l2.5 5.1 5.6.8-4 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4-4 5.6-.8z', plus: 'M12 5v14M5 12h14', check: 'm5 12 4 4L19 6', arrow: 'M5 12h14m-6-6 6 6-6 6', download: 'M12 4v12m0 0-5-5m5 5 5-5M5 20h14', chevron: 'm6 9 6 6 6-6', trash: 'M5 7h14M10 11v5m4-5v5M9 7V4h6v3m-9 0 1 13h10l1-13', search: 'm20 20-4.2-4.2M10.8 17a6.2 6.2 0 1 1 0-12.4 6.2 6.2 0 0 1 0 12.4', edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z' };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name] || paths.check} /></svg>;
}

function App() {
  const [data, setData] = useState(loadData);
  const [tab, setTab] = useState('home');
  const [reviewFilter, setReviewFilter] = useState('due');
  const [revealed, setRevealed] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [search, setSearch] = useState('');
  const [editingCardId, setEditingCardId] = useState(null);
  const [showSetForm, setShowSetForm] = useState(false);
  const [importState, setImportState] = useState({ file: null, rows: [], errors: [], name: '', exam: '', target: 'new' });
  const [notice, setNotice] = useState('');
  const [session, setSession] = useState(null);
  const [authStatus, setAuthStatus] = useState('checking');
  const [syncStatus, setSyncStatus] = useState('local');
  const [syncReady, setSyncReady] = useState(false);
  const [syncChoice, setSyncChoice] = useState(null);
  const [showAccount, setShowAccount] = useState(false);
  const [email, setEmail] = useState('');
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [authError, setAuthError] = useState('');
  const currentSet = data.sets.find(s => s.id === data.currentSetId) || data.sets[0];

  useEffect(() => {
    let active = true;
    async function initializeSync() {
      if (!isSupabaseConfigured) { setAuthStatus('unconfigured'); setSyncReady(true); return; }
      setAuthStatus('checking');
      try {
        const currentSession = await completeMagicLinkCallback();
        if (!active) return;
        setSession(currentSession);
        if (!currentSession) { setAuthStatus('signed-out'); setSyncReady(true); return; }
        setAuthStatus('signed-in');
        setSyncStatus('checking');
        const cloud = await fetchUserData(currentSession);
        if (!active) return;
        const savedLocal = localStorage.getItem(STORAGE_KEY);
        const localData = savedLocal ? JSON.parse(savedLocal) : loadData();
        if (cloud?.data && savedLocal) {
          if (localStorage.getItem(SYNCED_ACCOUNT_KEY) === currentSession.user.id) {
            setData(cloud.data);
            setSyncReady(true);
            setSyncStatus('synced');
          } else {
            setSyncChoice({ local: localData, cloud: cloud.data, updatedAt: cloud.updated_at });
          }
        } else if (cloud?.data) {
          setData(cloud.data);
          localStorage.setItem(SYNCED_ACCOUNT_KEY, currentSession.user.id);
          setSyncReady(true);
          setSyncStatus('synced');
        } else {
          setSyncChoice({ local: localData, cloud: null });
        }
      } catch (error) {
        if (!active) return;
        const savedSession = localStorage.getItem('wordly-supabase-session-v1');
        setAuthStatus(savedSession ? 'signed-in' : 'signed-out');
        setSession(savedSession ? JSON.parse(savedSession) : null);
        setSyncStatus(savedSession ? 'error' : 'local');
        setAuthError(error.message || '無法連線 Supabase，請檢查設定。');
        setSyncReady(true);
      }
    }
    initializeSync();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!syncReady) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    if (!session || !isSupabaseConfigured) return;
    setSyncStatus('syncing');
    const timer = setTimeout(async () => {
      try { await saveUserData(session, data); setSyncStatus('synced'); }
      catch (error) { setSyncStatus('error'); setAuthError(error.message || '同步失敗，請稍後再試。'); }
    }, 700);
    return () => clearTimeout(timer);
  }, [data, session, syncReady]);
  useEffect(() => { if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {}); }, []);
  useEffect(() => { setCardIndex(0); setRevealed(false); }, [data.currentSetId, reviewFilter]);
  useEffect(() => { if (notice) { const t = setTimeout(() => setNotice(''), 3200); return () => clearTimeout(t); } }, [notice]);

  const updateSet = (setId, fn) => setData(prev => ({ ...prev, sets: prev.sets.map(s => s.id === setId ? fn(s) : s) }));
  const allCards = currentSet?.cards || [];
  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCards.filter(c => (!q || [c.word, c.definition, c.meaning, ...(c.tags || [])].join(' ').toLowerCase().includes(q)) && (reviewFilter === 'all' || reviewFilter === 'hard' && c.marked || reviewFilter === 'due' && due(c) || reviewFilter === 'new' && !c.lastResult || reviewFilter === 'known' && c.streak >= 3));
  }, [allCards, search, reviewFilter]);
  const reviewCards = useMemo(() => allCards.filter(c => reviewFilter === 'all' || reviewFilter === 'hard' && c.marked || reviewFilter === 'due' && due(c) || reviewFilter === 'new' && !c.lastResult || reviewFilter === 'known' && c.streak >= 3), [allCards, reviewFilter]);
  const activeCard = reviewCards[cardIndex % Math.max(reviewCards.length, 1)];
  const dueCount = allCards.filter(due).length;
  const hardCount = allCards.filter(c => c.marked).length;
  const masteredCount = allCards.filter(c => c.streak >= 3).length;

  function selectSet(id) { setData(p => ({ ...p, currentSetId: id })); setTab('home'); }
  function answer(result) {
    if (!activeCard) return;
    const intervals = { again: 0, hard: 1, good: activeCard.streak < 2 ? 2 : 5, easy: activeCard.streak < 2 ? 4 : 14 };
    updateSet(currentSet.id, s => ({ ...s, cards: s.cards.map(c => c.id === activeCard.id ? { ...c, lastResult: result, streak: result === 'again' ? 0 : c.streak + 1, ease: Math.max(1.3, (c.ease || 2.5) + (result === 'easy' ? .15 : result === 'hard' ? -.1 : result === 'again' ? -.25 : .05)), nextReview: daysFromNow(intervals[result]) } : c) }));
    setRevealed(false); setCardIndex(i => i + 1); setNotice(result === 'again' ? '已安排今天稍後再複習' : '已記錄，下一張');
  }
  function toggleMarked(cardId) { updateSet(currentSet.id, s => ({ ...s, cards: s.cards.map(c => c.id === cardId ? { ...c, marked: !c.marked } : c) })); }
  function saveCardEdit(cardId, fields) {
    const duplicate = allCards.find(c => c.id !== cardId && c.word.trim().toLowerCase() === fields.word.trim().toLowerCase() && (c.pos || '').trim().toLowerCase() === fields.pos.trim().toLowerCase());
    if (duplicate) return '同一單字集已經有相同的單字與詞性。';
    updateSet(currentSet.id, s => ({ ...s, cards: s.cards.map(c => c.id === cardId ? { ...c, ...fields, tags: fields.tags.split(/[;,，、]/).map(t => t.trim()).filter(Boolean) } : c) }));
    setEditingCardId(null);
    setNotice('單字內容已更新，複習紀錄已保留');
    return '';
  }
  function addSet(e) { e.preventDefault(); const f = new FormData(e.currentTarget); const next = { id: uid('set'), name: f.get('name').trim(), exam: f.get('exam').trim() || '自訂', description: f.get('description').trim() || '自訂單字集', accent: ['purple', 'orange', 'teal'][data.sets.length % 3], cards: [] }; setData(p => ({ ...p, sets: [...p.sets, next], currentSetId: next.id })); setShowSetForm(false); setTab('sets'); setNotice('已建立新的單字集'); e.currentTarget.reset(); }
  function parseCSV(text) { const lines = text.split(/\r?\n/).filter(Boolean); if (!lines.length) return []; const headers = lines[0].split(',').map(h => h.trim().replace(/^['"]|['"]$/g, '')); return lines.slice(1).map(line => { const values = line.match(/("(?:[^"]|"")*"|[^,]*)/g)?.filter((_, i, a) => i < a.length - 1) || []; const row = {}; headers.forEach((h, i) => row[h] = (values[i] || '').trim().replace(/^"|"$/g, '').replace(/""/g, '"')); return row; }); }
  function normalizeRows(rows) { const headers = Object.keys(rows[0] || {}); const aliases = { word: ['word', '單字', '英文'], english_definition: ['english_definition', 'definition', '英文解釋', '解釋'], chinese_meaning: ['chinese_meaning', 'meaning', '中文', '中文意思'], part_of_speech: ['part_of_speech', 'pos', '詞性'], example_sentence: ['example_sentence', 'example', '例句'], example_translation: ['example_translation', '例句翻譯', '中文例句'], tags: ['tags', '標籤', '單元'], note: ['note', '備註'] }; const keyFor = name => headers.find(h => aliases[name].includes(h.toLowerCase())) || name; const errors = []; const normalized = rows.map((row, i) => { const item = {}; Object.keys(aliases).forEach(k => item[k] = String(row[keyFor(k)] || '').trim()); if (!item.word || !item.english_definition || !item.chinese_meaning) errors.push(`第 ${i + 2} 列缺少必要欄位`); return item; }); return { rows: normalized.filter(r => r.word), errors }; }
  async function handleFile(file) { if (!file) return; try { let rows; if (file.name.toLowerCase().endsWith('.csv')) rows = parseCSV(await file.text()); else { const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' }); rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: '' }); } const result = normalizeRows(rows); setImportState(p => ({ ...p, file, rows: result.rows, errors: result.errors, name: p.name || file.name.replace(/\.(xlsx|xls|csv)$/i, '') })); } catch { setImportState(p => ({ ...p, file, rows: [], errors: ['檔案無法解析，請確認欄位格式。'] })); } }
  function commitImport() { if (!importState.rows.length) return; const target = importState.target === 'new' ? null : data.sets.find(s => s.id === importState.target); const newCards = importState.rows.map(r => ({ id: uid('card'), word: r.word, definition: r.english_definition, meaning: r.chinese_meaning, pos: r.part_of_speech, tags: r.tags ? r.tags.split(/[;,，、]/).map(x => x.trim()).filter(Boolean) : [], example: r.example_sentence, exampleTranslation: r.example_translation, note: r.note, marked: false, streak: 0, ease: 2.5, nextReview: null, lastResult: null })); if (target) { updateSet(target.id, s => ({ ...s, cards: [...s.cards, ...newCards] })); } else { const next = { id: uid('set'), name: importState.name || '新單字集', exam: importState.exam || '自訂', description: `${newCards.length} 個單字`, accent: ['purple', 'orange', 'teal'][data.sets.length % 3], cards: newCards }; setData(p => ({ ...p, sets: [...p.sets, next], currentSetId: next.id })); } setImportState({ file: null, rows: [], errors: [], name: '', exam: '', target: 'new' }); setTab('sets'); setNotice(`已匯入 ${newCards.length} 個單字`); }
  function exportSet() { const rows = currentSet.cards.map(c => ({ word: c.word, english_definition: c.definition, chinese_meaning: c.meaning, part_of_speech: c.pos, example_sentence: c.example, example_translation: c.exampleTranslation, tags: c.tags.join('; '), note: c.note })); const csv = [Object.keys(rows[0] || {}).join(','), ...rows.map(r => Object.values(r).map(v => `"${String(v || '').replaceAll('"', '""')}"`).join(','))].join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([new TextEncoder().encode('\uFEFF' + csv)], { type: 'text/csv;charset=utf-8' })); a.download = `${currentSet.name}.csv`; a.click(); URL.revokeObjectURL(a.href); }
  async function handleMagicLink(e) {
    e.preventDefault(); setAuthError('');
    try { await requestMagicLink(email.trim()); setMagicLinkSent(true); }
    catch (error) { setAuthError(error.message || '登入信寄送失敗。'); }
  }
  async function chooseSyncSource(source) {
    if (!syncChoice) return;
    const chosen = source === 'cloud' && syncChoice.cloud ? syncChoice.cloud : syncChoice.local;
    setData(chosen);
    try {
      if (source === 'local' || !syncChoice.cloud) await saveUserData(session, chosen);
      localStorage.setItem(SYNCED_ACCOUNT_KEY, session.user.id);
      setSyncChoice(null);
      setSyncReady(true);
      setSyncStatus('synced');
      setNotice(source === 'cloud' && syncChoice.cloud ? '已載入雲端單字與進度' : '已將此裝置資料上傳至雲端');
    } catch (error) { setData(syncChoice.local); setSyncStatus('error'); setAuthError(error.message || '資料同步失敗。'); }
  }
  async function handleSignOut() {
    await signOut(session);
    setSession(null); setAuthStatus('signed-out'); setSyncReady(false); setSyncStatus('local'); setShowAccount(false); setNotice('已登出，資料仍保留在這台裝置');
    setTimeout(() => setSyncReady(true), 0);
  }
  const syncLabel = syncStatus === 'syncing' || syncStatus === 'checking' ? '同步中…' : syncStatus === 'synced' ? '已同步' : syncStatus === 'error' ? '同步有問題' : session ? '已登入' : '儲存於本機';

  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark"><span>W</span></div><div><strong>wordly</strong><small>Vocabulary studio</small></div></div><div className="top-actions"><span className={`sync-pill ${syncStatus === 'error' ? 'sync-error' : ''}`}><i /> {syncLabel}</span><button className="account-button" onClick={() => { setShowAccount(true); setAuthError(''); }} aria-label="帳號與同步設定">{session ? session.user.email : '登入同步'}</button></div></header>
    <div className="app-body">
      <aside className="sidebar"><div className="set-switcher"><span className="eyebrow">正在複習</span><button className="active-set" onClick={() => setTab('sets')}><span className={`set-dot ${currentSet?.accent}`} /><span><b>{currentSet?.name}</b><small>{currentSet?.exam} · {allCards.length} 個單字</small></span><Icon name="chevron" size={17} /></button></div><nav><button className={tab === 'home' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('home')}><Icon name="home" />總覽<span>{dueCount}</span></button><button className={tab === 'review' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('review')}><Icon name="cards" />開始複習</button><button className={tab === 'library' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('library')}><Icon name="library" />單字整理</button><button className={tab === 'sets' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('sets')}><Icon name="plus" />我的單字集</button><button className={tab === 'import' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('import')}><Icon name="upload" />匯入單字</button></nav><div className="sidebar-footer"><div className="week-mini"><span>本週學習</span><b>{allCards.length ? Math.round((masteredCount / allCards.length) * 100) : 0}%</b><div className="progress"><i style={{ width: `${allCards.length ? (masteredCount / allCards.length) * 100 : 0}%` }} /></div><small>{masteredCount} / {allCards.length} 已熟悉</small></div><p>資料狀態<br /><span>{syncLabel}</span></p></div></aside>
      <main className="main-content">{tab === 'home' && <Home currentSet={currentSet} allCards={allCards} dueCount={dueCount} hardCount={hardCount} masteredCount={masteredCount} setTab={setTab} setReviewFilter={setReviewFilter} />}{tab === 'review' && <Review cards={reviewCards} card={activeCard} filter={reviewFilter} setFilter={setReviewFilter} revealed={revealed} setRevealed={setRevealed} onAnswer={answer} onToggle={() => activeCard && toggleMarked(activeCard.id)} onBack={() => setTab('home')} position={Math.min(cardIndex + 1, reviewCards.length)} />}{tab === 'library' && <Library cards={filteredCards} allCards={allCards} filter={reviewFilter} setFilter={setReviewFilter} search={search} setSearch={setSearch} onToggle={toggleMarked} onEdit={setEditingCardId} onExport={exportSet} />}{tab === 'sets' && <Sets data={data} currentSet={currentSet} selectSet={selectSet} setShowSetForm={setShowSetForm} showSetForm={showSetForm} addSet={addSet} updateSet={updateSet} setData={setData} setTab={setTab} />}{tab === 'import' && <ImportPage state={importState} setState={setImportState} onFile={handleFile} onCommit={commitImport} sets={data.sets} />}</main>
    </div>{notice && <div className="toast"><Icon name="check" size={17} />{notice}</div>}
    {showAccount && <AccountDialog configured={isSupabaseConfigured} session={session} status={authStatus} email={email} setEmail={setEmail} error={authError} sent={magicLinkSent} onSend={handleMagicLink} onClose={() => setShowAccount(false)} onSignOut={handleSignOut} onRefresh={async () => { try { setSyncStatus('checking'); const remote = await fetchUserData(session); if (remote?.data) setSyncChoice({ local: JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || data, cloud: remote.data, updatedAt: remote.updated_at }); else setNotice('雲端目前沒有其他資料'); } catch (error) { setAuthError(error.message); setSyncStatus('error'); } }} />}
    {syncChoice && <SyncChoiceDialog choice={syncChoice} onChoose={chooseSyncSource} />}
    {editingCardId && <EditCardDialog card={allCards.find(c => c.id === editingCardId)} onClose={() => setEditingCardId(null)} onSave={fields => saveCardEdit(editingCardId, fields)} />}
  </div>
}

function PageTitle({ eyebrow, title, description, action }) { return <div className="page-title"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</div> }
function Home({ currentSet, allCards, dueCount, hardCount, masteredCount, setTab, setReviewFilter }) { const progress = allCards.length ? Math.round((masteredCount / allCards.length) * 100) : 0; return <><PageTitle eyebrow="學習總覽" title={`早安，準備好複習了嗎？`} description={`${currentSet.name} · ${currentSet.description}`} action={<button className="primary-button" onClick={() => { setReviewFilter('due'); setTab('review'); }}><Icon name="cards" size={18} />開始今日複習</button>} /><div className="hero-card"><div><span className="eyebrow light">CURRENT FOCUS · {currentSet.exam}</span><h2>把今天的 5 分鐘<br />變成考試的自信。</h2><p>從最需要加強的單字開始，短時間也能穩定累積。</p><button className="outline-light" onClick={() => { setReviewFilter('hard'); setTab('review'); }}>複習不熟單字 <Icon name="arrow" size={16} /></button></div><div className="orb"><div className="orb-inner"><b>{dueCount}</b><span>待複習</span></div></div></div><div className="stats-grid"><Stat label="今日待複習" value={dueCount} detail="張卡片等你" tone="purple" icon="cards" /><Stat label="需要加強" value={hardCount} detail="已標記不熟" tone="orange" icon="star" /><Stat label="已熟悉" value={masteredCount} detail={`佔全部 ${progress}%`} tone="teal" icon="check" /></div><div className="section-heading"><div><span className="eyebrow">QUICK START</span><h2>選擇你的複習方式</h2></div><button className="text-button" onClick={() => setTab('library')}>查看全部 <Icon name="arrow" size={15} /></button></div><div className="quick-grid"><Quick title="全部單字" detail={`${allCards.length} 張卡片`} tone="purple" icon="library" onClick={() => { setReviewFilter('all'); setTab('review'); }} /><Quick title="今天要複習" detail={`${dueCount} 張卡片`} tone="orange" icon="cards" onClick={() => { setReviewFilter('due'); setTab('review'); }} /><Quick title="不熟清單" detail={`${hardCount} 張卡片`} tone="teal" icon="star" onClick={() => { setReviewFilter('hard'); setTab('review'); }} /></div></> }
function Stat({ label, value, detail, tone, icon }) { return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon name={icon} size={19} /></div><div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></div> }
function Quick({ title, detail, tone, icon, onClick }) { return <button className="quick-card" onClick={onClick}><div className={`quick-icon ${tone}`}><Icon name={icon} size={20} /></div><span><b>{title}</b><small>{detail}</small></span><Icon name="arrow" size={18} /></button> }

function Review({ cards, card, filter, setFilter, revealed, setRevealed, onAnswer, onToggle, onBack, position }) { const filters = [['due', '今日待複習'], ['hard', '不熟單字'], ['all', '全部單字']]; return <><PageTitle eyebrow="抽認卡練習" title="專注，記住它。" description="先想答案，再翻卡確認。答題結果會安排下次複習時間。" action={<button className="ghost-button" onClick={onBack}>返回總覽</button>} /><div className="review-toolbar"><div className="segmented">{filters.map(([id, label]) => <button className={filter === id ? 'selected' : ''} onClick={() => setFilter(id)} key={id}>{label}</button>)}</div>{cards.length > 0 && <span className="card-count">{cards.length} 張卡片</span>}</div>{card ? <div className="review-layout"><div className="flashcard-wrap"><div className="flashcard-top"><span>單字卡 {position} / {cards.length}</span><button className={card.marked ? 'mark-button marked' : 'mark-button'} onClick={onToggle}><Icon name="star" size={18} />{card.marked ? '已標記不熟' : '標記不熟'}</button></div><button className={`flashcard ${revealed ? 'revealed' : ''}`} onClick={() => setRevealed(true)} aria-label="點擊顯示答案"><span className="card-label">ENGLISH WORD</span><strong>{card.word}</strong>{card.pos && <em>{card.pos}</em>}<span className="flip-hint">{revealed ? '答案已顯示' : '點擊卡片顯示答案'}</span>{revealed && <div className="answer"><div><small>英文解釋</small><p>{card.definition}</p></div><div><small>中文意思</small><p className="meaning">{card.meaning}</p></div>{card.example && <div><small>例句</small><p className="example">{card.example}</p>{card.exampleTranslation && <p className="example-translation">{card.exampleTranslation}</p>}</div>}</div>}</button>{revealed && <div className="answer-actions"><span>你對這個單字的熟悉程度？</span><div><button onClick={() => onAnswer('again')} className="rate again"><b>Again</b><small>完全不會</small></button><button onClick={() => onAnswer('hard')} className="rate hard"><b>Hard</b><small>需要想一下</small></button><button onClick={() => onAnswer('good')} className="rate good"><b>Good</b><small>答對了</small></button><button onClick={() => onAnswer('easy')} className="rate easy"><b>Easy</b><small>非常熟悉</small></button></div></div>}</div><aside className="review-side"><div className="side-note"><span className="eyebrow">學習提示</span><p>看到單字後先在心裡說出中文意思，再翻開卡片。主動回想會比重複閱讀更有效。</p></div><div className="side-progress"><div><span>本組進度</span><b>{position} / {cards.length}</b></div><div className="progress"><i style={{ width: `${cards.length ? (position / cards.length) * 100 : 0}%` }} /></div></div></aside></div> : <Empty title="這個分類目前沒有單字" text="換個分類，或前往匯入頁建立新的單字集。" action={<button className="primary-button" onClick={() => setFilter('all')}>查看全部單字</button>} />}</> }

function Library({ cards, allCards, filter, setFilter, search, setSearch, onToggle, onEdit, onExport }) { return <><PageTitle eyebrow="單字整理" title="你的單字庫" description={`目前單字集共有 ${allCards.length} 個單字，可以搜尋、標記與整理。`} action={<button className="outline-button" onClick={onExport}><Icon name="download" size={17} />匯出 CSV</button>} /><div className="library-tools"><div className="search-box"><Icon name="search" size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜尋單字、中文或標籤" /></div><div className="filter-pills">{[['all', '全部'], ['hard', '不熟'], ['new', '未開始'], ['known', '已熟悉']].map(([id, label]) => <button className={filter === id ? 'selected' : ''} onClick={() => setFilter(id)} key={id}>{label}</button>)}</div></div><div className="word-table"><div className="table-head"><span>英文單字</span><span>中文意思</span><span>熟悉度</span><span>管理</span></div>{cards.length ? cards.map(card => <div className="word-row" key={card.id}><div className="word-name"><b>{card.word}</b><small>{card.pos || '—'} {card.tags?.length ? ` · ${card.tags.join(' · ')}` : ''}</small></div><span>{card.meaning}</span><span><div className="mini-progress"><i style={{ width: `${Math.min(100, card.streak * 25)}%` }} /></div></span><div className="row-actions"><button className="table-mark" onClick={() => onEdit(card.id)} aria-label={`編輯 ${card.word}`}><Icon name="edit" size={16} /><span>編輯</span></button><button className={card.marked ? 'table-mark marked' : 'table-mark'} onClick={() => onToggle(card.id)} aria-label={card.marked ? `取消標記 ${card.word}` : `標記 ${card.word} 不熟`}><Icon name="star" size={16} /><span>{card.marked ? '不熟' : '標記'}</span></button></div></div>) : <Empty title="找不到符合的單字" text="試試其他關鍵字或篩選條件。" />}</div></> }

function EditCardDialog({ card, onClose, onSave }) {
  const [error, setError] = useState('');
  if (!card) return null;
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const fields = Object.fromEntries(['word', 'definition', 'meaning', 'pos', 'example', 'exampleTranslation', 'tags', 'note'].map(key => [key, String(form.get(key) || '').trim()]));
    if (!fields.word || !fields.definition || !fields.meaning) { setError('單字、英文解釋與中文意思為必填欄位。'); return; }
    const issue = onSave(fields);
    if (issue) setError(issue);
  }
  return <div className="dialog-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><section className="edit-dialog" role="dialog" aria-modal="true" aria-labelledby="edit-card-title"><div className="edit-dialog-header"><div><span className="eyebrow">EDIT VOCABULARY</span><h2 id="edit-card-title">編輯單字</h2></div><button type="button" className="dialog-close" onClick={onClose} aria-label="關閉編輯視窗">×</button></div><form onSubmit={submit}><div className="edit-fields"><label>英文單字 <em>必填</em><input name="word" defaultValue={card.word} required autoFocus /></label><label>詞性<input name="pos" defaultValue={card.pos} placeholder="例如 noun、verb" /></label><label className="wide">英文解釋 <em>必填</em><textarea name="definition" defaultValue={card.definition} rows="2" required /></label><label className="wide">中文意思 <em>必填</em><textarea name="meaning" defaultValue={card.meaning} rows="2" required /></label><label className="wide">英文例句<textarea name="example" defaultValue={card.example} rows="2" /></label><label className="wide">例句翻譯<textarea name="exampleTranslation" defaultValue={card.exampleTranslation} rows="2" /></label><label>標籤<input name="tags" defaultValue={(card.tags || []).join('; ')} placeholder="多益; Unit 1" /></label><label>備註<input name="note" defaultValue={card.note} /></label></div>{error && <p className="form-error" role="alert">{error}</p>}<div className="edit-actions"><button type="button" className="ghost-button" onClick={onClose}>取消</button><button className="primary-button" type="submit"><Icon name="check" size={16} />儲存變更</button></div></form></section></div>;
}

function AccountDialog({ configured, session, status, email, setEmail, error, sent, onSend, onClose, onSignOut, onRefresh }) {
  return <div className="dialog-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><section className="edit-dialog account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title"><div className="edit-dialog-header"><div><span className="eyebrow">ACCOUNT & SYNC</span><h2 id="account-title">帳號與同步</h2></div><button type="button" className="dialog-close" onClick={onClose} aria-label="關閉帳號設定">×</button></div>{!configured ? <div className="account-message"><p>網站尚未設定 Supabase。部署者需在 GitHub Actions 加入 <code>VITE_SUPABASE_URL</code> 與 <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> secrets，重新部署後即可登入。</p><p>你的單字目前仍保存在這台裝置。</p></div> : session ? <><div className="account-message"><b>{session.user.email}</b><p>同步狀態：{status === 'checking' ? '正在連線…' : '使用 Supabase 保存在你的私人帳號中。'}</p>{error && <p className="form-error" role="alert">{error}</p>}</div><div className="edit-actions"><button type="button" className="ghost-button" onClick={onSignOut}>登出</button><button type="button" className="primary-button" onClick={onRefresh}>檢查雲端資料</button></div></> : <form onSubmit={onSend}><div className="account-message"><p>輸入 Email，我們會寄送一次性登入連結。登入後可在不同裝置同步單字集與複習進度。</p><label className="account-email-label">Email<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" /></label>{sent && <p className="success-message" role="status">登入信已寄出，請在此裝置的瀏覽器開啟信中連結。</p>}{error && <p className="form-error" role="alert">{error}</p>}{status === 'checking' && <p role="status">正在確認登入狀態…</p>}</div><div className="edit-actions"><button type="button" className="ghost-button" onClick={onClose}>稍後</button><button type="submit" className="primary-button">寄送登入連結</button></div></form>}</section></div>;
}

function SyncChoiceDialog({ choice, onChoose }) {
  const localCount = choice.local?.sets?.reduce((n, set) => n + (set.cards?.length || 0), 0) || 0;
  const cloudCount = choice.cloud?.sets?.reduce((n, set) => n + (set.cards?.length || 0), 0) || 0;
  return <div className="dialog-backdrop sync-choice-backdrop"><section className="edit-dialog sync-choice-dialog" role="dialog" aria-modal="true" aria-labelledby="sync-choice-title"><span className="eyebrow">FIRST SYNC</span><h2 id="sync-choice-title">選擇要使用哪份資料</h2><p className="sync-choice-intro">{choice.cloud ? '這個帳號與此裝置各有一份單字資料。請選擇要保留的版本，選擇後會同步到所有裝置。' : '把這台裝置的單字與複習進度上傳至你的私人雲端帳號。'}</p>{choice.updatedAt && <p className="cloud-updated">雲端更新時間：{new Date(choice.updatedAt).toLocaleString('zh-TW')}</p>}<div className="sync-choice-options"><button onClick={() => onChoose('local')}><b>{choice.cloud ? '使用這台裝置的資料' : '上傳這台裝置的資料'}</b><span>{choice.local?.sets?.length || 0} 個單字集 · {localCount} 個單字</span><small>{choice.cloud ? '上傳此版本，取代雲端資料' : '雲端將保存這份資料供其他裝置同步'}</small></button>{choice.cloud && <button onClick={() => onChoose('cloud')}><b>使用雲端資料</b><span>{choice.cloud.sets?.length || 0} 個單字集 · {cloudCount} 個單字</span><small>下載此版本到這台裝置</small></button>}</div></section></div>;
}

function Sets({ data, currentSet, selectSet, setShowSetForm, showSetForm, addSet, updateSet, setData, setTab }) { function removeSet(id) { if (data.sets.length === 1) return; if (!confirm('確定要刪除這個單字集嗎？')) return; setData(p => ({ ...p, sets: p.sets.filter(s => s.id !== id), currentSetId: p.currentSetId === id ? p.sets.find(s => s.id !== id).id : p.currentSetId })); } return <><PageTitle eyebrow="資料管理" title="我的單字集" description="為不同考試、教材與學期建立獨立的複習空間。" action={<button className="primary-button" onClick={() => setShowSetForm(true)}><Icon name="plus" size={17} />新增單字集</button>} /><div className="set-tip"><Icon name="library" size={20} /><div><b>一個單字集，一個目標</b><p>多益、學校考試或自己的主題字彙都可以分開管理；每個單字集的複習進度也會獨立保存。</p></div></div>{showSetForm && <form className="new-set-form" onSubmit={addSet}><div><span className="eyebrow">NEW COLLECTION</span><h2>建立新的單字集</h2></div><label>單字集名稱<input name="name" required placeholder="例如：TOEIC 700 分核心字彙" autoFocus /></label><label>考試或用途<input name="exam" placeholder="例如：多益、學校期中" /></label><label>簡短描述<input name="description" placeholder="這組單字要用在哪裡？" /></label><div className="form-actions"><button type="button" className="ghost-button" onClick={() => setShowSetForm(false)}>取消</button><button className="primary-button">建立單字集</button></div></form>}<div className="set-grid">{data.sets.map(set => { const marked = set.cards.filter(c => c.marked).length; const mastered = set.cards.filter(c => c.streak >= 3).length; return <div className={`set-card ${currentSet.id === set.id ? 'selected' : ''}`} key={set.id}><div className="set-card-header"><span className={`set-dot ${set.accent}`} /><button className="icon-button" onClick={() => removeSet(set.id)} aria-label={`刪除 ${set.name}`}><Icon name="trash" size={17} /></button></div><button className="set-card-body" onClick={() => selectSet(set.id)}><span className="eyebrow">{set.exam}</span><h2>{set.name}</h2><p>{set.description}</p><div className="set-meta"><span>{set.cards.length} 個單字</span><span>{marked} 個不熟</span></div><div className="progress"><i style={{ width: `${set.cards.length ? (mastered / set.cards.length) * 100 : 0}%` }} /></div></button><div className="set-card-actions"><button onClick={() => { selectSet(set.id); setTab('review'); }}>開始複習 <Icon name="arrow" size={15} /></button><button onClick={() => { selectSet(set.id); setTab('import'); }}>加入單字</button></div></div>})}</div></> }

function ImportPage({ state, setState, onFile, onCommit, sets }) { return <><PageTitle eyebrow="資料匯入" title="加入新的單字" description="用 Excel 或 CSV 批次建立單字集，也可以把單字加進現有集合。" /><div className="import-layout"><div className="import-main"><div className="dropzone"><Icon name="upload" size={27} /><h2>拖曳檔案到這裡</h2><p>支援 .xlsx、.xls、.csv，第一個工作表會被讀取</p><label className="primary-button file-button">選擇檔案<input type="file" accept=".xlsx,.xls,.csv" onChange={e => onFile(e.target.files[0])} /></label><a className="text-button sample-link" href={`data:text/csv;charset=utf-8,word%2Cenglish_definition%2Cchinese_meaning%2Cpart_of_speech%2Ctags%0Aabandon%2Cto%20leave%20completely%2C%E6%94%BE%E6%A3%84%EF%BC%9B%E9%81%BA%E6%A3%84%2Cverb%2CTOEIC%20Unit%201%0Aaccurate%2Ccorrect%20and%20exact%2C%E6%AD%A3%E7%A2%BA%E7%9A%84%EF%BC%9Badjective%2Cadjective%2CTOEIC%20Unit%201`} download="wordly-template.csv"><Icon name="download" size={15} />下載 CSV 範例</a></div>{state.file && <div className="preview-card"><div className="preview-header"><div><span className="eyebrow">IMPORT PREVIEW</span><h2>{state.file.name}</h2></div><span className={state.errors.length ? 'error-badge' : 'success-badge'}>{state.errors.length ? `${state.errors.length} 個問題` : `${state.rows.length} 筆可匯入`}</span></div>{state.errors.length > 0 && <div className="error-list">{state.errors.map(e => <p key={e}>{e}</p>)}</div>}{state.rows.length > 0 && <div className="preview-table"><div className="table-head"><span>英文單字</span><span>英文解釋</span><span>中文意思</span></div>{state.rows.slice(0, 5).map((r, i) => <div className="word-row" key={i}><b>{r.word}</b><span>{r.english_definition}</span><span>{r.chinese_meaning}</span></div>)}{state.rows.length > 5 && <p className="more-rows">還有 {state.rows.length - 5} 筆……</p>}</div>}<div className="import-options"><label>單字集名稱<input value={state.name} onChange={e => setState(p => ({ ...p, name: e.target.value }))} placeholder="例如：TOEIC 高頻單字" /></label><label>考試／用途<input value={state.exam} onChange={e => setState(p => ({ ...p, exam: e.target.value }))} placeholder="例如：多益" /></label><label>匯入方式<select value={state.target} onChange={e => setState(p => ({ ...p, target: e.target.value }))}><option value="new">建立新的單字集</option>{sets.map(s => <option value={s.id} key={s.id}>加入「{s.name}」</option>)}</select></label></div><button className="primary-button" disabled={!state.rows.length || state.errors.length > 0} onClick={onCommit}>確認匯入 {state.rows.length} 個單字 <Icon name="arrow" size={16} /></button></div>}</div><aside className="format-card"><span className="eyebrow">FILE FORMAT</span><h2>欄位怎麼準備？</h2><p>前三個欄位是必要的，其餘欄位可以留白。</p><div className="field-list"><span><b>word</b><em>英文單字</em></span><span><b>english_definition</b><em>英文解釋</em></span><span><b>chinese_meaning</b><em>中文意思</em></span><span><b>part_of_speech</b><em>詞性（選填）</em></span><span><b>tags</b><em>考試範圍（選填）</em></span></div><div className="format-note"><Icon name="check" size={17} />同一單字可存在於不同單字集，進度分開計算。</div></aside></div></> }
function Empty({ title, text, action }) { return <div className="empty"><div className="empty-icon"><Icon name="library" size={23} /></div><h2>{title}</h2><p>{text}</p>{action}</div> }

createRoot(document.getElementById('root')).render(<App />);
