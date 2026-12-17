'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BarChart3, Bell, Camera, Check, Droplets, Flame, History, ImagePlus, Leaf, Library, LoaderCircle, Plus, ScanLine, Search, ShieldCheck, Trash2, Utensils, Wheat, X, Zap } from 'lucide-react';
import { REFERENCE, sampleMealItems, toFoodItem } from '@/lib/catalog';
import { foodQuery } from '@/lib/food-labels';
import { buildDayPlan, nextFoodSlot, reminderText, samplePastMeals, slotDueNow, type Person } from '@/lib/plan';
import { fmt, scale } from '@/lib/scale';
import type { FoodItem, Meal, MealSource } from '@/lib/types';

const POPULAR = ['Rice', 'Dal', 'Roti', 'Curd', 'Egg', 'Chicken', 'Banana', 'Mango', 'Oats', 'Pizza', 'Pasta', 'Salmon', 'Chickpeas', 'Almonds', 'Grapes', 'Corn'];
const LIBRARY = REFERENCE.map((food) => toFoodItem(food));
const DEFAULT_PERSON: Person = { name: 'John Doe', age: 26, feet: 5, inches: 9, weightKg: 75, sex: 'male', activity: 'light' };

let modelPromise: Promise<{ classify: (img: HTMLImageElement, topk?: number) => Promise<Array<{ className: string; probability: number }>> }> | null = null;

function loadModel() {
  if (!modelPromise) {
    const pending = (async () => {
      const tf = await import('@tensorflow/tfjs');
      await tf.ready();
      const mobilenet = await import('@tensorflow-models/mobilenet');
      return mobilenet.load({ version: 2, alpha: 0.75 });
    })();
    pending.catch(() => { modelPromise = null; });
    modelPromise = pending;
  }
  return modelPromise;
}

function sum(items: FoodItem[], key: keyof FoodItem) {
  return items.reduce((total, item) => total + (Number(item[key]) || 0), 0);
}

function sourceText(source?: FoodItem['dataSource']) {
  if (source === 'usda') return 'USDA live';
  if (source === 'openfoodfacts') return 'Open Food Facts';
  if (source === 'usda-reference') return 'USDA reference';
  if (source === 'sample') return 'Sample';
  return 'Custom';
}

function mealTag(source: MealSource) {
  if (source === 'scan') return 'Plate scan';
  if (source === 'ai') return 'Vision AI';
  if (source === 'sample') return 'Sample';
  return 'Logged';
}

function shrinkImage(dataUrl: string) {
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const max = 420;
      const ratio = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(''); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

export default function Home() {
  const [tab, setTab] = useState<'overview' | 'library' | 'diary'>('overview');
  const [meals, setMeals] = useState<Meal[]>([]);
  const [ready, setReady] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [analysis, setAnalysis] = useState<FoodItem[] | null>(null);
  const [mealName, setMealName] = useState('Your meal');
  const [engine, setEngine] = useState('');
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [diaryQuery, setDiaryQuery] = useState('');
  const [diaryPane, setDiaryPane] = useState<'past' | 'future'>('past');
  const [profile, setProfile] = useState<Person>(DEFAULT_PERSON);
  const [personDraft, setPersonDraft] = useState<Person>(DEFAULT_PERSON);
  const [editingPerson, setEditingPerson] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [goal, setGoal] = useState(2000);
  const [goalDraft, setGoalDraft] = useState('2000');
  const [showManual, setShowManual] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [scanId, setScanId] = useState(0);
  const [vision, setVision] = useState(false);
  const [selectedFoodId, setSelectedFoodId] = useState(REFERENCE[0]?.id ?? 'rice');
  const [clock, setClock] = useState(() => new Date());
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLImageElement>(null);
  const analyzeRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    try {
      const saved = localStorage.getItem('nutriscan-meals');
      const parsed = saved ? JSON.parse(saved) as Meal[] : [];
      const storedMeals = Array.isArray(parsed) ? parsed.filter((meal) => meal && Array.isArray(meal.items)) : [];
      setMeals(storedMeals.length ? storedMeals : samplePastMeals(DEFAULT_PERSON));
      const storedGoal = Number(localStorage.getItem('nutriscan-goal'));
      if (storedGoal >= 800) {
        setGoal(storedGoal);
        setGoalDraft(String(storedGoal));
      }
      const storedPerson = localStorage.getItem('nutriscan-person');
      if (storedPerson) {
        const parsed = JSON.parse(storedPerson) as Person;
        if (parsed?.name && parsed.weightKg && parsed.age) {
          setProfile(parsed);
          setPersonDraft(parsed);
          setEditingPerson(false);
        }
      }
    } catch { /* keep the empty diary if storage is unreadable */ }
    setReady(true);
    fetch('/api/analyze').then((res) => res.json()).then((data) => setVision(Boolean(data.vision))).catch(() => {});
  }, []);

  useEffect(() => {
    if (!scanId) return;
    const timer = window.setTimeout(() => { void analyzeRef.current(); }, 80);
    return () => clearTimeout(timer);
  }, [scanId]);

  useEffect(() => {
    if (!resultOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setResultOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resultOpen]);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem('nutriscan-meals', JSON.stringify(meals)); } catch { /* storage full */ }
  }, [meals, ready]);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem('nutriscan-goal', String(goal)); } catch { /* storage full */ }
  }, [goal, ready]);

  useEffect(() => {
    if (!ready || !profile) return;
    try { localStorage.setItem('nutriscan-person', JSON.stringify(profile)); } catch { /* storage full */ }
  }, [profile, ready]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5200);
    return () => clearTimeout(timer);
  }, [notice]);

  const todayMeals = meals.filter((meal) => new Date(meal.createdAt).toDateString() === new Date().toDateString());
  const todayItems = todayMeals.flatMap((meal) => meal.items);
  const totals = {
    calories: sum(todayItems, 'calories'),
    protein: sum(todayItems, 'protein'),
    carbs: sum(todayItems, 'carbs'),
    fat: sum(todayItems, 'fat'),
    fiber: sum(todayItems, 'fiber'),
  };
  const week = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setHours(12, 0, 0, 0);
    day.setDate(day.getDate() - (6 - index));
    const calories = meals
      .filter((meal) => new Date(meal.createdAt).toDateString() === day.toDateString())
      .reduce((total, meal) => total + sum(meal.items, 'calories'), 0);
    return { label: day.toLocaleDateString('en-IN', { weekday: 'narrow' }), calories, today: index === 6 };
  }), [meals]);
  const filteredMeals = meals.filter((meal) => meal.name.toLowerCase().includes(diaryQuery.toLowerCase()));
  const dayPlan = useMemo(() => (profile ? buildDayPlan(profile) : null), [profile]);
  const nextFood = useMemo(() => (dayPlan ? nextFoodSlot(dayPlan.slots, clock) : null), [dayPlan, clock]);

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!dayPlan) return;
    const seen = new Set<string>();
    try {
      const saved = JSON.parse(localStorage.getItem('nutriscan-reminded') || '[]') as unknown;
      if (Array.isArray(saved)) saved.forEach((key) => seen.add(String(key)));
    } catch { /* ignore unreadable reminders */ }
    const tick = () => {
      const now = new Date();
      const slot = slotDueNow(dayPlan.slots, now);
      if (!slot) return;
      const key = `${now.toDateString()}|${slot.time}`;
      if (seen.has(key)) return;
      seen.add(key);
      try { localStorage.setItem('nutriscan-reminded', JSON.stringify([...seen].slice(-60))); } catch { /* storage full */ }
      setNotice(reminderText(slot));
    };
    tick();
    const timer = setInterval(tick, 15000);
    return () => clearInterval(timer);
  }, [dayPlan]);
  const pct = Math.min(100, goal ? (totals.calories / goal) * 100 : 0);
  const over = totals.calories > goal;
  const peak = Math.max(goal, ...week.map((day) => day.calories), 1);
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  function onFile(next?: File) {
    if (!next) return;
    if (!next.type.startsWith('image/')) { setError('Please choose an image file.'); return; }
    if (next.size > 8 * 1024 * 1024) { setError('Please choose an image smaller than 8 MB.'); return; }
    setError('');
    setFile(next);
    setAnalysis(null);
    const reader = new FileReader();
    reader.onload = () => {
      setAnalysis(null);
      setUnmatched([]);
      setError('');
      setMealName('Your meal');
      setEngine('');
      setPreview(String(reader.result || ''));
      setResultOpen(true);
      setScanId((current) => current + 1);
    };
    reader.readAsDataURL(next);
  }

  function closeResult() {
    setResultOpen(false);
    setShowManual(false);
  }

  async function runSearch(term = query) {
    const clean = term.trim();
    if (clean.length < 2) return;
    setQuery(clean);
    setTab('library');
    const local = REFERENCE.find((entry) => entry.aliases.some((alias) => alias.includes(clean.toLowerCase())) || entry.name.toLowerCase().includes(clean.toLowerCase()));
    if (local) { setSelectedFoodId(local.id); setError(''); return; }
    setSearching(true);
    setError('');
    try {
      const res = await fetch(`/api/nutrition?q=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed.');
      const named = LIBRARY.find((item) => (data.items || []).some((hit: FoodItem) => hit.name === item.name));
      if (named) setSelectedFoodId(named.id);
      else if (!data.items?.length) setError(data.notice || 'No foods matched.');
      else setSelectedFoodId(LIBRARY[0].id);
      if (data.notice && data.items?.length) setNotice(data.notice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearching(false);
    }
  }

  async function analyze() {
    const img = previewRef.current;
    if (!preview || !img) { setError('Add a food photo first.'); return; }
    setLoading(true);
    setError('');
    setUnmatched([]);
    try {
      if (!img.complete || !img.naturalWidth) {
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Could not read that photo.'));
        });
      }
      let guesses: Array<{ name: string; query: string; confidence: number }> = [];
      if (!vision) {
        setPhase('Loading the open-source vision model');
        const model = await loadModel();
        setPhase('Reading the plate on this device');
        const predictions = await model.classify(img, 8);
        guesses = predictions.flatMap((prediction) => {
          const query = foodQuery(prediction.className);
          if (!query) return [];
          return [{ name: prediction.className.split(',')[0], query, confidence: prediction.probability }];
        }).slice(0, 4);
        if (!guesses.length) {
          const seen = predictions[0]?.className?.split(',')[0];
          throw new Error(seen ? `This looks like “${seen}”, not a clear food. Search the dish name instead.` : 'No food stood out. Search the dish name instead.');
        }
        setPhase('Matching USDA nutrition');
      } else {
        setPhase('Naming the plate, then checking USDA');
      }
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vision ? { image: preview, guesses } : { guesses }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      setAnalysis(data.items);
      setMealName(data.mealName || 'Your meal');
      setEngine(data.engine || 'mobilenet+usda');
      setUnmatched(data.unmatched || []);
      setNotice(data.engine === 'openai+usda' ? 'Named with vision. Calories checked against USDA.' : 'Read on this device. Calories come from USDA.');
      setTab('overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that photo.');
    } finally {
      setLoading(false);
      setPhase('');
    }
  }
  analyzeRef.current = analyze;

  function addFood(item: FoodItem) {
    setAnalysis((current) => [...(current || []), { ...item, id: `${item.id}-${Date.now()}` }]);
    setMealName((current) => current === 'Your meal' ? item.name : current);
    if (!engine) setEngine('library');
    setTab('overview');
    setResultOpen(true);
    setNotice(`${item.name} added. Change the grams if the portion looks different.`);
  }

  function updateItem(id: string, field: 'name' | 'portion', value: string) {
    setAnalysis((current) => current?.map((item) => item.id === id ? { ...item, [field]: value } : item) || null);
  }

  function updateGrams(id: string, value: string) {
    const grams = Math.max(0, Number(value) || 0);
    setAnalysis((current) => current?.map((item) => {
      if (item.id !== id) return item;
      if (!item.per100) return { ...item, grams };
      return { ...item, grams, ...scale(item.per100, grams) };
    }) || null);
  }

  function updateCalories(id: string, value: string) {
    setAnalysis((current) => current?.map((item) => item.id === id ? { ...item, calories: Math.max(0, Number(value) || 0), per100: undefined } : item) || null);
  }

  function addManual() {
    if (!manualName.trim() || !manualCalories) return;
    addFood({
      id: `manual-${Date.now()}`,
      name: manualName.trim(),
      portion: '1 serving',
      grams: 100,
      calories: Number(manualCalories),
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      dataSource: 'manual',
    });
    setShowManual(false);
    setManualName('');
    setManualCalories('');
  }

  function loadSample() {
    setAnalysis(sampleMealItems().map((item) => ({ ...item, id: `${item.id}-${Date.now()}` })));
    setMealName('Rice, dal and curd');
    setEngine('sample');
    setUnmatched([]);
    setError('');
    setTab('overview');
    setResultOpen(true);
    setNotice('Sample plate loaded from USDA reference values.');
  }

  function savePerson() {
    const name = personDraft.name.trim();
    if (name.length < 2) { setProfileError('Add the person’s name.'); return; }
    if (personDraft.age < 16 || personDraft.age > 80) { setProfileError('Age needs to be between 16 and 80 for this plan.'); return; }
    if (personDraft.feet < 4 || personDraft.feet > 7 || personDraft.inches < 0 || personDraft.inches > 11) { setProfileError('Enter height as feet and inches, like 5 ft and 9 in.'); return; }
    if (personDraft.weightKg < 35 || personDraft.weightKg > 200) { setProfileError('Enter weight in kilograms.'); return; }
    const next: Person = { ...personDraft, name, age: Math.round(personDraft.age), feet: Math.round(personDraft.feet), inches: Math.round(personDraft.inches), weightKg: Math.round(personDraft.weightKg) };
    setProfile(next);
    setPersonDraft(next);
    setEditingPerson(false);
    setProfileError('');
    setNotice(`Future day ready for ${next.name}.`);
  }

  async function saveMeal() {
    if (!analysis?.length) return;
    if (sum(analysis, 'calories') <= 0) { setError('Add calories before saving this meal.'); return; }
    const image = preview ? await shrinkImage(preview) : '';
    const source: MealSource = engine === 'sample' ? 'sample' : engine === 'openai+usda' ? 'ai' : engine === 'mobilenet+usda' ? 'scan' : 'manual';
    const meal: Meal = {
      id: `meal-${Date.now()}`,
      name: mealName.trim() || 'Meal',
      createdAt: new Date().toISOString(),
      image: image || undefined,
      items: analysis,
      source,
    };
    setMeals((current) => [meal, ...current]);
    setAnalysis(null);
    setPreview('');
    setFile(null);
    setResultOpen(false);
    setEngine('');
    setUnmatched([]);
    setNotice('Meal saved on this device.');
  }

  const macroCards = [
    { label: 'Protein', value: totals.protein.toFixed(1), unit: 'g', foot: 'of 60 g', progress: Math.min(100, totals.protein / 60 * 100), icon: <Zap size={15} />, tone: 'violet' },
    { label: 'Carbs', value: totals.carbs.toFixed(1), unit: 'g', foot: 'of 250 g', progress: Math.min(100, totals.carbs / 250 * 100), icon: <Wheat size={15} />, tone: 'sky' },
    { label: 'Fat', value: totals.fat.toFixed(1), unit: 'g', foot: 'of 70 g', progress: Math.min(100, totals.fat / 70 * 100), icon: <Droplets size={15} />, tone: 'amber' },
    { label: 'Fiber', value: totals.fiber.toFixed(1), unit: 'g', foot: 'of 28 g', progress: Math.min(100, totals.fiber / 28 * 100), icon: <Leaf size={15} />, tone: 'lime' },
  ];

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Leaf size={20} /></div><div className="brand-name">nutriscan<span>.ai</span></div></div>
      <nav className="nav">
        <button className={tab === 'overview' ? 'nav-btn active' : 'nav-btn'} onClick={() => setTab('overview')}><BarChart3 size={18} /> Overview</button>
        <button className={tab === 'library' ? 'nav-btn active' : 'nav-btn'} onClick={() => setTab('library')}><Library size={18} /> Food library</button>
        <button className={tab === 'diary' ? 'nav-btn active' : 'nav-btn'} onClick={() => setTab('diary')}><History size={18} /> Diary</button>
      </nav>
      <div className="side-note">
        <div className="live-row"><span className="dot" /> Free sources live</div>
        <b>Real nutrition, not a guess.</b>
        <p>USDA FoodData Central, Open Food Facts, and MobileNet running in your browser.</p>
      </div>
      <div className="side-foot"><div className="avatar">P</div><div className="who"><b>Personal plate</b><span>Saved on this device</span></div></div>
    </aside>

    <section className="main">
      <header className="topbar">
        <div className="crumb">NutriScan <span>/</span> {tab === 'overview' ? 'Overview' : tab === 'library' ? 'Food library' : 'Diary'}</div>
        <div className="top-meta">
          <span className="pill"><span className="dot" /> {todayMeals.length} meal{todayMeals.length === 1 ? '' : 's'} today</span>
          <button className="icon-btn" aria-label="Notifications" onClick={() => setNotice('You are all caught up.')}><Bell size={18} /></button>
        </div>
      </header>

      <div className="content">
        {tab === 'overview' && <>
          <section className="hero-grid">
            <div className="hero-copy">
              <div className="kicker"><span className="dot" /> {hello.toUpperCase()}</div>
              <h1 className="display">See the plate.<br /><em>In numbers.</em></h1>
              <p className="lede">Snap a meal or search a food. The photo stays on this device unless a vision key is configured. Calories come from public food databases.</p>
              <div className="macros">
                {macroCards.map((card) => <article key={card.label} className="macro">
                  <div className="macro-top"><span>{card.label}</span><span className={`macro-icon ${card.tone}`}>{card.icon}</span></div>
                  <div className="macro-val">{card.value}<small>{card.unit}</small></div>
                  <div className="macro-foot">{card.foot}</div>
                  <div className="macro-track"><i style={{ width: `${card.progress}%` }} /></div>
                </article>)}
              </div>
            </div>
            <div className="ring-card">
              <div className={over ? 'ring hot' : 'ring'} style={{ '--p': `${pct}%` } as CSSProperties}>
                <div className="ring-core">
                  <Flame size={18} color="#d6ff4a" />
                  <strong>{Math.round(goal ? totals.calories / goal * 100 : 0)}<small>%</small></strong>
                  <span>percent of goal</span>
                </div>
              </div>
              <label className="goal-row">Goal
                <input aria-label="Daily calorie goal" type="number" min={800} max={8000} value={goalDraft} onChange={(event) => setGoalDraft(event.target.value)} onBlur={() => {
                  const next = Math.round(Number(goalDraft));
                  if (next >= 800 && next <= 8000) setGoal(next);
                  else setGoalDraft(String(goal));
                }} />
                kcal
              </label>
              <p className="left-line">{over ? `${fmt(totals.calories - goal)} kcal over goal` : `${fmt(goal - totals.calories)} kcal still open`}</p>
            </div>
          </section>

          <section className="split">
            <div className="panel">
              <div className="panel-head">
                <div><h2>Scan the plate</h2><p>{vision ? 'Vision naming plus USDA calories' : 'MobileNet on this device, then USDA calories'}</p></div>
                <span className="badge">{vision ? 'VISION + USDA' : 'ON DEVICE'}</span>
              </div>
              <input ref={fileRef} hidden type="file" accept="image/*" onChange={(event) => { onFile(event.target.files?.[0]); event.currentTarget.value = ''; }} />
              <input ref={cameraRef} hidden type="file" accept="image/*" capture="environment" onChange={(event) => { onFile(event.target.files?.[0]); event.currentTarget.value = ''; }} />
              <div
                className={`stage${preview ? ' over' : ''}${dragOver ? ' over' : ''}${loading ? ' hot' : ''}`}
                onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => { event.preventDefault(); setDragOver(false); onFile(event.dataTransfer.files?.[0]); }}
                onClick={() => { if (preview) setResultOpen(true); }}
              >
                {preview ? <img ref={previewRef} className="preview-img" src={preview} alt="Meal to scan" /> : <div className="upload-copy">
                  <div className="plate" aria-hidden="true"><i /><i /><i /><i /></div>
                  <b>Drop a meal photo</b>
                  <span>JPG, PNG or WEBP · up to 8 MB</span>
                </div>}
                {loading && <div className="scanline" />}
                {phase && <span className="stage-status pill">{phase}</span>}
                {preview && <div className="veil"><span><Check size={14} /> {analysis ? 'Result ready' : 'Photo ready'}</span><button className="icon-btn" aria-label="Remove photo" onClick={(event) => { event.stopPropagation(); setPreview(''); setFile(null); setAnalysis(null); setResultOpen(false); }}><X size={16} /></button></div>}
              </div>
              {error && tab === 'overview' && !resultOpen && <div className="warn">{error}</div>}
              <div className="row-actions">
                <button className="btn primary" disabled={!preview || loading} onClick={() => { setResultOpen(true); void analyze(); }}>{loading ? <><LoaderCircle className="spin" size={16} /> Reading</> : <><ScanLine size={16} /> Read plate</>}</button>
                <button className="btn ghost" onClick={() => fileRef.current?.click()}><ImagePlus size={16} /> Upload</button>
                <button className="btn ghost" onClick={() => cameraRef.current?.click()}><Camera size={16} /> Camera</button>
                <button className="btn ghost" onClick={loadSample}>Sample plate</button>
              </div>
              <form className="search-inline" onSubmit={(event) => { event.preventDefault(); void runSearch(); }}>
                <Search size={16} />
                <input value={query} placeholder="Or name it — dal, roti, mango, egg" onChange={(event) => setQuery(event.target.value)} />
                <button className="btn primary" type="submit" disabled={searching}>{searching ? 'Searching' : 'Search'}</button>
              </form>
              <p className="quiet"><ShieldCheck size={14} /> {file ? 'This photo is not uploaded for the on-device scan.' : 'Estimates are informational, not medical advice.'}</p>
            </div>

            <div className="panel">
              <div className="panel-head"><div><h2>This week</h2><p>Calories logged on this device</p></div></div>
              <div className="week-meta"><span>{fmt(week.reduce((total, day) => total + day.calories, 0))} kcal</span><span>goal {fmt(goal)}</span></div>
              <div className="bars">
                {week.map((day) => <div key={day.label + day.calories} className={day.today ? 'col today' : 'col'}>
                  <span>{day.calories ? fmt(day.calories) : ''}</span>
                  <div className="track"><i style={{ height: `${Math.max(8, (day.calories / peak) * 100)}%` }} /></div>
                  <b>{day.label}</b>
                </div>)}
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div><h2>Today</h2><p>Meals saved since midnight</p></div></div>
            {todayMeals.length ? <div>{todayMeals.slice(0, 4).map((meal) => <MealRow key={meal.id} meal={meal} onDelete={(id) => { setMeals((current) => current.filter((row) => row.id !== id)); setNotice('Meal removed.'); }} />)}</div> : <div className="empty"><Utensils size={18} /> Nothing logged yet. Scan a plate or search the library.</div>}
          </section>
        </>}

        {tab === 'library' && <section className="discover">
          <div className="search-hero">
            <div className="kicker">USDA REFERENCE</div>
            <h1>{LIBRARY.length} meals.<br />Ready to log.</h1>
            <p className="lede">The first meal is already selected. Tap another to switch, then add it to the plate.</p>
          </div>
          {error && <div className="warn">{error}</div>}
          <div className="pills">{POPULAR.map((name) => {
            const match = REFERENCE.find((entry) => entry.aliases.includes(name.toLowerCase()) || entry.name.toLowerCase().includes(name.toLowerCase()));
            return <button key={name} className={match?.id === selectedFoodId ? 'pill-btn on' : 'pill-btn'} onClick={() => match && setSelectedFoodId(match.id)}>{name}</button>;
          })}</div>
          <div className="hit-grid">{LIBRARY.map((hit) => {
            const selected = hit.id === selectedFoodId;
            return <article key={hit.id} className={selected ? 'hit selected' : 'hit'} onClick={() => setSelectedFoodId(hit.id)}>
              <div className="hit-kicker">{selected ? 'Selected' : sourceText(hit.dataSource)}</div>
              <h3>{hit.name}</h3>
              <div className="hit-kcal">{fmt(hit.calories)}<small>kcal</small></div>
              <p>{hit.portion} · {hit.grams} g · P {hit.protein.toFixed(1)} · C {hit.carbs.toFixed(1)} · F {hit.fat.toFixed(1)}</p>
              <button className="btn primary" onClick={() => addFood(hit)}>{selected ? 'Add selected meal' : 'Add to plate'}</button>
            </article>;
          })}</div>
        </section>}

        {tab === 'diary' && <section className="panel">
          <div className="panel-head">
            <div><h2>Food diary</h2><p>{diaryPane === 'past' ? `${meals.length} meal${meals.length === 1 ? '' : 's'} already logged` : 'A day built from body details'}</p></div>
            {diaryPane === 'past' && <form className="search-inline" onSubmit={(event) => event.preventDefault()}>
              <Search size={16} />
              <input value={diaryQuery} placeholder="Search meals" onChange={(event) => setDiaryQuery(event.target.value)} />
            </form>}
          </div>
          <div className="subtabs">
            <button className={diaryPane === 'past' ? 'subtab on' : 'subtab'} onClick={() => setDiaryPane('past')}>Past diary</button>
            <button className={diaryPane === 'future' ? 'subtab on' : 'subtab'} onClick={() => setDiaryPane('future')}>Future diary</button>
          </div>
          {diaryPane === 'past' ? (filteredMeals.length ? filteredMeals.map((meal) => <MealRow key={meal.id} meal={meal} onDelete={(id) => { setMeals((current) => current.filter((row) => row.id !== id)); setNotice('Meal removed.'); }} />) : <div className="empty"><History size={18} /> No meals found.</div>) : (
            !profile || editingPerson ? <form className="profile-form" onSubmit={(event) => { event.preventDefault(); savePerson(); }}>
              <p className="hint">Start with the person. The day plan uses age, height, and weight to suggest foods, clock times, and water.</p>
              <label className="field">Name<input value={personDraft.name} placeholder="John Doe" onChange={(event) => setPersonDraft({ ...personDraft, name: event.target.value })} /></label>
              <div className="field-row">
                <label className="field">Age<input type="number" min={16} max={80} value={personDraft.age} onChange={(event) => setPersonDraft({ ...personDraft, age: Number(event.target.value) })} /></label>
                <label className="field">Weight (kg)<input type="number" min={35} max={200} value={personDraft.weightKg} onChange={(event) => setPersonDraft({ ...personDraft, weightKg: Number(event.target.value) })} /></label>
              </div>
              <div className="field-row">
                <label className="field">Height (ft)<input type="number" min={4} max={7} value={personDraft.feet} onChange={(event) => setPersonDraft({ ...personDraft, feet: Number(event.target.value) })} /></label>
                <label className="field">Height (in)<input type="number" min={0} max={11} value={personDraft.inches} onChange={(event) => setPersonDraft({ ...personDraft, inches: Number(event.target.value) })} /></label>
              </div>
              <div className="choice-row">
                <button type="button" className={personDraft.sex === 'male' ? 'choice on' : 'choice'} onClick={() => setPersonDraft({ ...personDraft, sex: 'male' })}>Male</button>
                <button type="button" className={personDraft.sex === 'female' ? 'choice on' : 'choice'} onClick={() => setPersonDraft({ ...personDraft, sex: 'female' })}>Female</button>
              </div>
              <div className="choice-row">
                <button type="button" className={personDraft.activity === 'desk' ? 'choice on' : 'choice'} onClick={() => setPersonDraft({ ...personDraft, activity: 'desk' })}>Desk day</button>
                <button type="button" className={personDraft.activity === 'light' ? 'choice on' : 'choice'} onClick={() => setPersonDraft({ ...personDraft, activity: 'light' })}>Light movement</button>
                <button type="button" className={personDraft.activity === 'active' ? 'choice on' : 'choice'} onClick={() => setPersonDraft({ ...personDraft, activity: 'active' })}>Active day</button>
              </div>
              {profileError && <p className="warn">{profileError}</p>}
              <button className="btn primary" type="submit">Build future day</button>
            </form> : dayPlan && profile && <div className="future">
              <div className="future-head">
                <div>
                  <b>{profile.name}</b>
                  <span>{profile.age} yrs · {profile.feet} ft {profile.inches} in · {profile.weightKg} kg</span>
                </div>
                <button className="btn ghost" onClick={() => setEditingPerson(true)}>Edit details</button>
              </div>
              <div className="future-stats">
                <article><Flame size={16} /><strong>{fmt(dayPlan.calories)}</strong><span>kcal suggested</span></article>
                <article><Droplets size={16} /><strong>{fmt(dayPlan.waterMl)}</strong><span>ml water</span></article>
              </div>
              <div className="timeline">
                {dayPlan.slots.map((slot) => {
                  const [hour, minute] = slot.time.split(':').map(Number);
                  const passed = hour * 60 + minute < clock.getHours() * 60 + clock.getMinutes();
                  const upcoming = nextFood?.time === slot.time && nextFood.title === slot.title;
                  return <article key={slot.time + slot.title} className={`slot${upcoming ? ' next' : ''}${passed ? ' done' : ''}`}>
                  <time>{slot.time}</time>
                  <div>
                    <b>{slot.title}{upcoming ? <span className="next-pill">Next</span> : null}</b>
                    {slot.waterMl ? <p>{fmt(slot.waterMl)} ml</p> : <ul>{slot.foods?.map((food) => <li key={food.name}>{food.name} · {food.grams} g · {fmt(food.calories)} kcal</li>)}</ul>}
                  </div>
                  <em>{slot.waterMl ? 'Water' : `${fmt(slot.foods?.reduce((total, food) => total + food.calories, 0) || 0)} kcal`}</em>
                </article>;
                })}
              </div>
              <div className="result-actions">
                <button className="btn ghost" onClick={() => { setGoal(dayPlan.calories); setGoalDraft(String(dayPlan.calories)); setNotice('Daily goal updated from this plan.'); }}>Use {fmt(dayPlan.calories)} kcal as goal</button>
              </div>
              <p className="hint">Portions come from USDA reference values. Water is 35 ml per kg. This is a general day plan, not medical advice.</p>
            </div>
          )}
        </section>}

        <footer className="footer">
          <span>© 2026 NutriScan AI</span>
          <span>USDA FoodData Central · Open Food Facts · MobileNet</span>
          <button onClick={() => setNotice('Nutrition figures are estimates for general information, not medical advice.')}><ShieldCheck size={14} /> Safety</button>
        </footer>
      </div>
    </section>
    {resultOpen && <div className="modal-back" onClick={closeResult}>
      <div className={preview ? 'modal has-photo' : 'modal'} role="dialog" aria-modal="true" aria-label="Plate result" onClick={(event) => event.stopPropagation()}>
        {preview && <div className={`modal-photo${loading ? ' hot' : ''}`}>
          <img src={preview} alt="Selected meal" />
          {loading && <div className="scanline" />}
          {phase && <span className="stage-status pill">{phase}</span>}
        </div>}
        <div className="modal-body">
          <div className="panel-head">
            <div>
              <div className="kicker">PLATE</div>
              <input className="meal-title" aria-label="Meal name" value={mealName} onChange={(event) => setMealName(event.target.value)} />
            </div>
            <button className="icon-btn" aria-label="Close results" onClick={closeResult}><X size={16} /></button>
          </div>
          {loading && !analysis && <p className="hint">Reading this photo. The calories will appear here.</p>}
          {error && <div className="warn">{error}</div>}
          {analysis && <>
            <div className="totals">
              <div><span className="macro-foot">Estimated energy</span><strong>{fmt(sum(analysis, 'calories'))}<small> kcal</small></strong></div>
              <div className="chips">
                <span className="chip p">P {sum(analysis, 'protein').toFixed(1)} g</span>
                <span className="chip c">C {sum(analysis, 'carbs').toFixed(1)} g</span>
                <span className="chip f">F {sum(analysis, 'fat').toFixed(1)} g</span>
                <span className="chip fi">Fiber {sum(analysis, 'fiber').toFixed(1)} g</span>
              </div>
            </div>
            <div className="foods">
              {analysis.map((item) => <article key={item.id} className="food">
                <div className="food-main">
                  <input aria-label="Food name" value={item.name} onChange={(event) => updateItem(item.id, 'name', event.target.value)} />
                  <input className="portion" aria-label="Portion" value={item.portion} onChange={(event) => updateItem(item.id, 'portion', event.target.value)} />
                  <div className="chips">
                    <span className="src-pill">{sourceText(item.dataSource)}</span>
                    {item.confidence ? <span className="src-pill">{Math.round(item.confidence * 100)}% match</span> : null}
                  </div>
                </div>
                <label className="grams">Grams
                  <input aria-label={`Grams of ${item.name}`} type="number" min={0} value={item.grams} onChange={(event) => updateGrams(item.id, event.target.value)} />
                </label>
                <label className="food-kcal">Calories
                  <input aria-label={`Calories of ${item.name}`} type="number" min={0} value={item.calories} onChange={(event) => updateCalories(item.id, event.target.value)} />
                </label>
                <div className="mini-macros"><span>P {item.protein.toFixed(1)}</span><span>C {item.carbs.toFixed(1)}</span><span>F {item.fat.toFixed(1)}</span></div>
                <button className="icon-x" aria-label={`Remove ${item.name}`} onClick={() => setAnalysis((current) => {
                  const next = current?.filter((row) => row.id !== item.id) || [];
                  return next.length ? next : null;
                })}><X size={16} /></button>
              </article>)}
            </div>
            {!!unmatched.length && <p className="warn">Also seen, without a nutrition match: {unmatched.join(', ')}.</p>}
            <div className="result-actions">
              <button className="btn ghost" onClick={() => setShowManual((open) => !open)}><Plus size={16} /> Custom calories</button>
              <button className="btn primary" onClick={saveMeal}><Check size={16} /> Save meal</button>
            </div>
            {showManual && <div className="manual-row">
              <input placeholder="Food name" value={manualName} onChange={(event) => setManualName(event.target.value)} />
              <input placeholder="Calories" type="number" value={manualCalories} onChange={(event) => setManualCalories(event.target.value)} />
              <button className="btn primary" onClick={addManual}>Add</button>
            </div>}
            <p className="hint">Change grams and the calories rescale from the per-100 g record. These figures are estimates, not a lab test or medical advice.</p>
          </>}
          {!analysis && !loading && preview && <div className="result-actions"><button className="btn primary" onClick={() => void analyze()}><ScanLine size={16} /> Read plate</button></div>}
        </div>
      </div>
    </div>}
    {notice && <div className="toast"><Check size={16} />{notice}</div>}
  </main>;
}

function MealRow({ meal, onDelete }: { meal: Meal; onDelete: (id: string) => void }) {
  return <div className="meal">
    <div className="thumb">{meal.image ? <img src={meal.image} alt="" /> : '🥗'}</div>
    <div className="meal-copy"><b>{meal.name}</b><span>{new Date(meal.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {meal.items.length} foods</span></div>
    <div className="kcal-col"><b>{fmt(sum(meal.items, 'calories'))} kcal</b><span>estimated</span></div>
    <span className={`tag ${meal.source}`}>{mealTag(meal.source)}</span>
    <button className="icon-x" aria-label={`Delete ${meal.name}`} onClick={() => onDelete(meal.id)}><Trash2 size={16} /></button>
  </div>;
}
