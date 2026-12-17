'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Apple, ArrowDownRight, ArrowUpRight, BarChart3, Bell, Camera, Check, ChevronDown, CircleHelp, Clock3, Flame, HeartPulse, History, ImagePlus, Leaf, LoaderCircle, Plus, ScanLine, Search, Settings2, ShieldCheck, Sparkles, Target, Trash2, Upload, Utensils, WandSparkles, X, Zap } from 'lucide-react';
import type { FoodItem, Meal } from '@/lib/types';

const starter: FoodItem[] = [
  { id: 'rice', name: 'Steamed rice', portion: '1 medium bowl', grams: 160, calories: 208, protein: 4.3, carbs: 45, fat: 0.4, fiber: 0.6 },
  { id: 'dal', name: 'Toor dal', portion: '¾ cup', grams: 150, calories: 174, protein: 9.5, carbs: 24, fat: 4.2, fiber: 6.5 },
  { id: 'veg', name: 'Mixed vegetable poriyal', portion: '½ cup', grams: 90, calories: 105, protein: 2.8, carbs: 12, fat: 5.2, fiber: 3.4 },
  { id: 'curd', name: 'Plain curd', portion: '½ cup', grams: 100, calories: 61, protein: 3.5, carbs: 4.7, fat: 3.3, fiber: 0 }
];
const demoMeals: Meal[] = [{ id: 'demo-1', name: 'South Indian lunch', createdAt: new Date().toISOString(), items: starter, source: 'sample' }];
const sum = (items: FoodItem[], key: keyof FoodItem) => items.reduce((a, b) => a + (Number(b[key]) || 0), 0);
const fmt = (n: number) => Math.round(n).toLocaleString('en-IN');

export default function Home() {
  const [meals, setMeals] = useState<Meal[]>(demoMeals);
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [analysis, setAnalysis] = useState<FoodItem[] | null>(null);
  const [mealName, setMealName] = useState('Your meal');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [goal, setGoal] = useState(2000);
  const [search, setSearch] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('nutriscan-meals');
      if (saved) setMeals(JSON.parse(saved));
    } catch {}
  }, []);
  useEffect(() => { try { localStorage.setItem('nutriscan-meals', JSON.stringify(meals)); } catch {} }, [meals]);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 2800); return () => clearTimeout(t); }, [notice]);
  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);

  const todayMeals = meals.filter(m => new Date(m.createdAt).toDateString() === new Date().toDateString());
  const todayItems = todayMeals.flatMap(m => m.items);
  const totals = { calories: sum(todayItems, 'calories'), protein: sum(todayItems, 'protein'), carbs: sum(todayItems, 'carbs'), fat: sum(todayItems, 'fat'), fiber: sum(todayItems, 'fiber') };
  const filteredMeals = useMemo(() => meals.filter(m => m.name.toLowerCase().includes(search.toLowerCase())), [meals, search]);

  function onFile(f?: File) {
    if (!f) return;
    if (!f.type.startsWith('image/')) { setError('Please choose an image file.'); return; }
    if (f.size > 8 * 1024 * 1024) { setError('Please choose an image smaller than 8 MB.'); return; }
    setError(''); setFile(f); setAnalysis(null);
    const reader = new FileReader();
    reader.onload = () => { setPreview(String(reader.result || '')); };
    reader.readAsDataURL(f);
  }
  async function analyze() {
    if (!preview) { setError('Upload a food photo first.'); return; }
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: preview }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      if (!data.items?.length) throw new Error('No food items were identified. Try a clearer photo.');
      setAnalysis(data.items); setMealName(data.mealName || 'Your meal');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not analyze image.'); }
    finally { setLoading(false); }
  }
  function useDemo() {
    setAnalysis(starter.map((x, i) => ({ ...x, id: `sample-${Date.now()}-${i}` })));
    setMealName('South Indian lunch'); setError(''); setNotice('Sample analysis loaded. Values are illustrative.');
  }
  function saveMeal() {
    if (!analysis?.length) return;
    const meal: Meal = { id: `meal-${Date.now()}`, name: mealName, createdAt: new Date().toISOString(), image: preview || undefined, items: analysis, source: file ? 'ai' : 'sample' };
    setMeals(old => [meal, ...old]); setAnalysis(null); setPreview(''); setFile(null); setNotice('Meal saved to your food diary.');
  }
  function updateItem(id: string, field: keyof FoodItem, value: string) {
    setAnalysis(old => old?.map(item => item.id === id ? { ...item, [field]: field === 'name' || field === 'portion' ? value : Math.max(0, Number(value) || 0) } : item) || null);
  }
  function addManual() {
    if (!manualName.trim() || !manualCalories) return;
    const item: FoodItem = { id: `manual-${Date.now()}`, name: manualName.trim(), portion: '1 serving', grams: 100, calories: Number(manualCalories), protein: 0, carbs: 0, fat: 0, fiber: 0 };
    setAnalysis(old => [...(old || []), item]); setMealName('Custom meal'); setShowManual(false); setManualName(''); setManualCalories(''); setNotice('Food item added. You can edit its macros.');
  }
  function deleteMeal(id: string) { setMeals(old => old.filter(m => m.id !== id)); setNotice('Meal removed from history.'); }

  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Leaf size={21}/></div><span>nutriscan<span className="brand-ai">.ai</span></span></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">
        <button className={activeTab === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('overview')}><BarChart3 size={18}/> Overview</button>
        <button className={activeTab === 'history' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('history')}><History size={18}/> Food diary</button>
      </nav>
      <div className="sidebar-card"><div className="sidebar-card-icon"><Sparkles size={17}/></div><b>Small steps, big impact.</b><p>Build a healthier relationship with the food you eat.</p><div className="mini-progress"><span/></div><small>Your wellness journey starts here</small></div>
      <div className="sidebar-bottom"><div className="avatar">P</div><div className="user-info"><b>Personal workspace</b><span>Free plan · Local demo</span></div><Settings2 size={17} className="muted-icon"/></div>
    </aside>

    <section className="main-area">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> {activeTab === 'overview' ? 'Overview' : 'Food diary'}</div><div className="top-actions"><span className="today-pill"><span className="live-dot"/> Today, {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span><button className="icon-btn" aria-label="Notifications" onClick={() => setNotice('You are all caught up!')}><Bell size={18}/></button><div className="avatar small">P</div></div></header>
      <div className="content">
        {activeTab === 'overview' ? <>
          <div className="page-heading"><div><div className="eyebrow"><span/> YOUR DAILY WELLNESS</div><h1>Good food. <span>Good mood.</span></h1><p className="subtitle">A little more insight into what’s on your plate.</p></div><button className="date-button"><Clock3 size={15}/> Today <ChevronDown size={15}/></button></div>
          <section className="hero-card"><div className="hero-copy"><div className="hero-kicker"><Sparkles size={14}/> YOUR AI NUTRITION COMPANION</div><h2>Every meal tells<br/>a <em>healthier story.</em></h2><p>Snap a photo of your food and let AI uncover the nutrition behind every bite.</p><button className="hero-button" onClick={() => inputRef.current?.click()}><Camera size={17}/> Scan your meal <span>→</span></button><div className="hero-foot"><ShieldCheck size={14}/> Estimates are informational, not medical advice</div></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="food-plate"><div className="plate-food rice-food"/><div className="plate-food greens-food"/><div className="plate-food tomato-food"/><div className="plate-food dal-food"/><div className="plate-food roti-food"/></div><div className="floating-tag tag-protein"><span className="tag-dot green-dot"/><b>Protein</b><strong>22g</strong></div><div className="floating-tag tag-calories"><Flame size={14}/><b>Energy</b><strong>548 kcal</strong></div><div className="sparkle s-one">✳</div><div className="sparkle s-two">✦</div></div></section>

          <section className="stats-grid"><Stat icon={<Flame size={18}/>} label="Calories consumed" value={fmt(totals.calories)} unit="kcal" color="orange" foot={`${Math.max(0, goal - totals.calories).toLocaleString('en-IN')} kcal left of ${goal.toLocaleString('en-IN')}`} progress={Math.min(100, totals.calories / goal * 100)}/><Stat icon={<Zap size={18}/>} label="Protein" value={totals.protein.toFixed(1)} unit="g" color="purple" foot="Daily intake" progress={Math.min(100, totals.protein / 60 * 100)}/><Stat icon={<WandSparkles size={18}/>} label="Carbohydrates" value={totals.carbs.toFixed(1)} unit="g" color="blue" foot="Daily intake" progress={Math.min(100, totals.carbs / 250 * 100)}/><Stat icon={<HeartPulse size={18}/>} label="Healthy fats" value={totals.fat.toFixed(1)} unit="g" color="green" foot="Daily intake" progress={Math.min(100, totals.fat / 70 * 100)}/></section>

          <div className="dashboard-grid"><section className="panel scan-panel"><div className="panel-heading"><div><h3>Scan your food</h3><p>Upload a meal photo to get started</p></div><span className="ai-badge"><Sparkles size={12}/> AI POWERED</span></div>
            <input ref={inputRef} type="file" accept="image/*" hidden onChange={e => onFile(e.target.files?.[0])}/>
            {!preview ? <div className="upload-zone" onClick={() => inputRef.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => {e.preventDefault(); onFile(e.dataTransfer.files?.[0]);}}><div className="upload-icon"><ImagePlus size={23}/></div><b>Drop your meal photo here</b><span>or click to browse from your device</span><small>JPG, PNG or WEBP · Max 8 MB</small></div> : <div className="preview-wrap"><img src={preview} alt="Selected meal"/><div className="preview-overlay"><span><Check size={14}/> Photo ready</span><button onClick={() => {setPreview('');setFile(null);setAnalysis(null);}} aria-label="Remove image"><X size={16}/></button></div></div>}
            {error && <div className="error-text">{error}</div>}
            <div className="scan-actions"><button className="primary-button" disabled={!preview || loading} onClick={analyze}>{loading ? <><LoaderCircle className="spin" size={17}/> Analyzing...</> : <><ScanLine size={17}/> Analyze with AI</>}</button><button className="text-button" onClick={useDemo}>Try sample meal</button></div>
            <div className="privacy-note"><ShieldCheck size={14}/> Your photo is sent securely for analysis and isn't saved to a public gallery.</div>
          </section>
          <section className="panel goal-panel"><div className="panel-heading"><div><h3>Daily nutrition goal</h3><p>Make progress at your own pace</p></div><button className="more-btn" onClick={() => {const n = window.prompt('Set your daily calorie goal', String(goal)); if (n && Number(n) > 0) setGoal(Number(n));}}>•••</button></div><div className="goal-ring-wrap"><div className="goal-ring" style={{'--progress': `${Math.min(100, totals.calories / goal * 100)}%`} as React.CSSProperties}><div><Flame size={19}/><strong>{Math.round(totals.calories / goal * 100)}<small>%</small></strong><span>completed</span></div></div></div><div className="goal-legend"><div><span className="legend-dot consumed"/> <span>Consumed</span><b>{fmt(totals.calories)} kcal</b></div><div><span className="legend-dot remaining"/> <span>Remaining</span><b>{fmt(Math.max(0, goal - totals.calories))} kcal</b></div></div><div className="goal-tip"><Leaf size={16}/><span>Consistency matters more than perfection. Keep listening to your body.</span></div></section></div>

          {analysis && <section className="panel results-panel"><div className="panel-heading"><div><div className="eyebrow"><span/> ANALYSIS RESULTS</div><h3 className="result-title">{mealName}</h3><p>Review the detected foods and adjust portions before saving.</p></div><button className="close-results" onClick={() => setAnalysis(null)}><X size={17}/></button></div><div className="nutrition-total"><div><span>Estimated energy</span><strong>{fmt(sum(analysis, 'calories'))} <small>kcal</small></strong></div><div className="macro-chips"><span className="protein-chip">P {sum(analysis,'protein').toFixed(1)}g</span><span className="carb-chip">C {sum(analysis,'carbs').toFixed(1)}g</span><span className="fat-chip">F {sum(analysis,'fat').toFixed(1)}g</span></div></div><div className="food-table-wrap"><table className="food-table"><thead><tr><th>FOOD ITEM</th><th>PORTION</th><th>CALORIES</th><th>PROTEIN</th><th>CARBS</th><th>FAT</th></tr></thead><tbody>{analysis.map(item => <tr key={item.id}><td><input className="table-input name-input" value={item.name} onChange={e => updateItem(item.id,'name',e.target.value)}/></td><td><input className="table-input" value={item.portion} onChange={e => updateItem(item.id,'portion',e.target.value)}/></td><td><input className="table-input numeric" type="number" value={item.calories} onChange={e => updateItem(item.id,'calories',e.target.value)}/></td><td>{item.protein.toFixed(1)}g</td><td>{item.carbs.toFixed(1)}g</td><td>{item.fat.toFixed(1)}g</td></tr>)}</tbody></table></div><div className="result-actions"><button className="secondary-button" onClick={() => setShowManual(!showManual)}><Plus size={16}/> Add food item</button><button className="primary-button" onClick={saveMeal}><Check size={16}/> Save to food diary</button></div>{showManual && <div className="manual-form"><input placeholder="Food name" value={manualName} onChange={e=>setManualName(e.target.value)}/><input placeholder="Calories" type="number" value={manualCalories} onChange={e=>setManualCalories(e.target.value)}/><button className="primary-button" onClick={addManual}>Add</button></div>}<p className="disclaimer">Nutrition values are estimates. Image-based portion and ingredient recognition can be inaccurate; verify items and serving sizes. Not intended for diagnosis or medical treatment.</p></section>}

          <section className="panel recent-panel"><div className="panel-heading"><div><h3>Recent meals</h3><p>Your latest food diary entries</p></div><button className="view-all" onClick={() => setActiveTab('history')}>View all <span>→</span></button></div>{todayMeals.length ? <div className="recent-list">{todayMeals.slice(0,3).map(meal => <MealRow key={meal.id} meal={meal} onDelete={deleteMeal}/>)}</div> : <div className="empty-state"><Utensils size={22}/><span>No meals logged yet. Scan your first meal above.</span></div>}</section>
        </> : <>
          <div className="page-heading"><div><div className="eyebrow"><span/> YOUR FOOD JOURNAL</div><h1>Food <span>diary.</span></h1><p className="subtitle">A little history of the choices you make every day.</p></div><button className="primary-button" onClick={() => {setActiveTab('overview');inputRef.current?.click();}}><Plus size={16}/> Add meal</button></div>
          <section className="panel history-panel"><div className="panel-heading"><div><h3>All meals</h3><p>{meals.length} entries saved on this device</p></div><div className="search-box"><Search size={16}/><input placeholder="Search meals..." value={search} onChange={e=>setSearch(e.target.value)}/></div></div>{filteredMeals.length ? <div className="recent-list">{filteredMeals.map(meal => <MealRow key={meal.id} meal={meal} onDelete={deleteMeal}/>)}</div> : <div className="empty-state"><History size={22}/><span>No meals found.</span></div>}</section>
        </>}
        <footer className="footer"><span>© 2026 NutriScan AI</span><span><ShieldCheck size={13}/> Your nutrition, your journey.</span><button onClick={() => setNotice('NutriScan provides general nutrition estimates, not medical advice.') }><CircleHelp size={14}/> Help & safety</button></footer>
      </div>
    </section>
    {notice && <div className="toast"><Check size={16}/>{notice}</div>}
  </main>;
}

function Stat({icon,label,value,unit,color,foot,progress}:{icon:React.ReactNode;label:string;value:string;unit:string;color:string;foot:string;progress:number}) { return <div className="stat-card"><div className="stat-top"><span className={`stat-icon ${color}`}>{icon}</span><span className="stat-label">{label}</span><ArrowUpRight size={15} className="stat-arrow"/></div><div className="stat-value">{value}<small>{unit}</small></div><div className="stat-foot">{foot}</div><div className="stat-track"><span className={color} style={{width:`${progress}%`}}/></div></div>; }
function MealRow({meal,onDelete}:{meal:Meal;onDelete:(id:string)=>void}) { const calories=sum(meal.items,'calories'); return <div className="meal-row"><div className="meal-thumb">{meal.image ? <img src={meal.image} alt=""/> : <div className="meal-emoji">🥗</div>}</div><div className="meal-info"><b>{meal.name}</b><span>{new Date(meal.createdAt).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})} · {meal.items.length} food items</span></div><div className="meal-calories"><b>{fmt(calories)} kcal</b><span>estimated</span></div><span className={`source-tag ${meal.source}`}>{meal.source === 'ai' ? 'AI scan' : meal.source === 'sample' ? 'Sample' : 'Manual'}</span><button className="delete-btn" onClick={()=>onDelete(meal.id)} aria-label="Delete meal"><Trash2 size={16}/></button></div>; }
