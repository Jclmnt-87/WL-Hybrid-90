(function(){
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const store = {
    get(k, d){ try{ const v = localStorage.getItem(k); return v? JSON.parse(v): d; }catch{return d;} },
    set(k, v){ localStorage.setItem(k, JSON.stringify(v)); }
  };
  const APP_KEY = 'wlhybrid_data_v2_1';

  function applyTheme(t){ document.documentElement.classList.toggle('light', t==='light'); store.set('theme', t); }
  const savedTheme = store.get('theme', 'dark');
  applyTheme(savedTheme);
  $('#themeToggle').addEventListener('click', ()=> applyTheme(document.documentElement.classList.contains('light') ? 'dark' : 'light'));

  const state = store.get(APP_KEY, {
    cfg:{sn1:0,cj1:0,bs1:0,fs1:0,units:'lb',round:2.5,startDate:new Date().toISOString().slice(0,10),deload:'on',barWeight:45,plates:'45,35,25,10,5,2.5'},
    ui:{week:1,day:'1'},
    notes:{},
    links:{},
    cues:{},
    sets:{}
  });

  let PROG = null;
  async function loadProgram(){
    const res = await fetch('assets/program.json');
    PROG = await res.json();
    initUIFromProgram();
    renderProgramGrid();
    render();
  }

  function getPhase(week){
    if(week<=4) return {name:'Foundation',focus:'Volume / Technique',idx:1};
    if(week<=8) return {name:'Strength / Power',focus:'Intensity / Strength',idx:2};
    return {name:'Peak / Integration',focus:'Heavy Singles / Specificity',idx:3};
  }
  function stepInPhase(week){ const m=(week-1)%4+1; return m===4?3:m; }
  function linearWithin(low, high, step){ if(step<=1) return low; if(step>=3) return high; return Math.round((low+(high-low)*0.5)*10)/10; }
  function deloadFactor(week){ return (state.cfg.deload==='on' && (week===4 || week===8)) ? 0.9 : 1; }
  function phasePercent(cat, week){
    const ph=getPhase(week).idx, step=stepInPhase(week);
    const r=PROG.percentMap[cat] && PROG.percentMap[cat][ph-1];
    if(!r) return null;
    const base = linearWithin(r[0], r[1], step);
    return base * deloadFactor(week);
  }
  function roundTo(v, inc){ const r = Math.round(v / inc) * inc; return (String(inc).includes('.') ? Number(r.toFixed(1)) : Math.round(r)); }
  function pct(x, p){ return (x||0) * (p/100); }
  function units(){ return state.cfg.units || 'lb'; }

  function initUIFromProgram(){
    const daySel = $('#day');
    daySel.innerHTML = Object.keys(PROG.sessionTitles).map(k => `<option value="${k}">${k} — ${PROG.sessionTitles[k]}</option>`).join('');
    daySel.value = state.ui.day || '1';
  }

  function renderProgramGrid(){
    const grid = $('#programGrid'); grid.innerHTML='';
    for(let w=1; w<=12; w++){
      const ph = getPhase(w);
      const card = document.createElement('div'); card.className='week-card';
      card.innerHTML = `<h3>Week ${w} <span class="badge">${ph.name}</span></h3>`;
      for(let d=1; d<=5; d++){
        const title = PROG.sessionTitles[String(d)];
        const btn = document.createElement('div'); btn.className='day';
        btn.innerHTML = `<div>Day ${d}</div><div>${title}</div>`;
        btn.addEventListener('click', ()=>{ $('#week').value=w; $('#day').value=String(d); state.ui.week=w; state.ui.day=String(d); saveState(); render(); });
        card.appendChild(btn);
      }
      grid.appendChild(card);
    }
  }

  function currentWeek(){ return Math.min(12, Math.max(1, parseInt($('#week').value||'1',10))); }
  function loadBaseVal(baseKey){ return Number(state.cfg[baseKey]||0); }

  function render(){
    const wk = currentWeek();
    const day = $('#day').value;
    const ph = getPhase(wk);
    $('#phaseName').textContent = ph.name;
    $('#phaseFocus').textContent = ph.focus;

    const sess = PROG.sessions[day];
    const container = $('#session'); container.innerHTML='';

    sess.forEach((lift, idx) => {
      const wrap = document.createElement('div'); wrap.className='lift';

      const h = document.createElement('h4'); h.textContent = lift.name; wrap.appendChild(h);
      const pres = document.createElement('div'); pres.className='small'; pres.innerHTML = `<b>Prescription:</b> ${lift.sets}${lift.tip? ' • '+lift.tip:''}`; wrap.appendChild(pres);

      let cat = lift.cat || null;
      if(lift.variants){
        const sel = document.createElement('select');
        sel.innerHTML = lift.variants.map(v=>`<option value="${v}" ${v===cat?'selected':''}>${v.replace(/_/g,' ')}</option>`).join('');
        sel.addEventListener('change', ()=>{ cat = sel.value; render(); });
        const label = document.createElement('div'); label.className='small'; label.textContent = 'Variation:'; wrap.appendChild(label); wrap.appendChild(sel);
      }

      const cues = (state.cues[lift.name] || lift.cues || []).slice(0,5);
      if(cues.length){
        const cueWrap = document.createElement('div'); cueWrap.className='cues';
        cues.forEach(c => {
          const chip = document.createElement('div'); chip.className='cue'; chip.textContent=c;
          chip.addEventListener('click', ()=>{ chip.classList.toggle('active'); });
          cueWrap.appendChild(chip);
        });
        wrap.appendChild(cueWrap);
      }

      if(cat && lift.base){
        const baseNum = loadBaseVal(lift.base);
        const p = phasePercent(cat, wk);
        if(baseNum>0 && p){
          const inc = Number(state.cfg.round||2.5);
          const load = roundTo(pct(baseNum, p), inc);
          const loadEl = document.createElement('div'); loadEl.className='small';
          loadEl.innerHTML = `Load: <b>${load} ${units()}</b> @ <b>${p.toFixed(1)}%</b> of ${lift.base.toUpperCase()}`;
          wrap.appendChild(loadEl);

          const setsPart = String(lift.sets).split('x')[0].split('–');
          const setsMax = Number(setsPart[setsPart.length-1]) || 3;
          const setBox = document.createElement('div'); setBox.className='cues';
          for(let s=1; s<=setsMax; s++){
            const key = `w${wk}_d${day}_i${idx}_s${s}`;
            const box = document.createElement('input'); box.type='checkbox'; box.id=key;
            box.checked = !!state.sets[key];
            box.addEventListener('change', ()=>{ state.sets[key]=box.checked; saveState(); updateProgress(); });
            const lab = document.createElement('label'); lab.className='cue'; lab.setAttribute('for', key); lab.textContent = `Set ${s}`;
            setBox.appendChild(box); setBox.appendChild(lab);
          }
          wrap.appendChild(setBox);
        } else {
          const t = document.createElement('div'); t.className='small'; t.textContent = 'Enter 1RMs in Settings to see loads and sets.'; wrap.appendChild(t);
        }
      }

      container.appendChild(wrap);
    });

    const nkey = `w${wk}_d${day}_notes`; $('#notes').value = state.notes[nkey] || '';
    const lkey = `w${wk}_d${day}_link`; $('#videoLink').value = state.links[lkey] || '';

    updateProgress();
    saveState();
  }

  function updateProgress(){
    const wk = currentWeek();
    let done=0, total=5;
    for(let d=1; d<=5; d++){
      const hasAny = Object.keys(state.sets).some(k => k.startsWith(`w${wk}_d${d}_`) && state.sets[k]);
      if(hasAny) done++;
    }
    $('#progress').textContent = Math.round(done*100/total)+'%';
  }

  function saveState(){ store.set(APP_KEY, state); }
  $('#saveNotes').addEventListener('click', ()=>{ const wk=currentWeek(), d=$('#day').value; state.notes[`w${wk}_d${d}_notes`]=$('#notes').value; saveState(); alert('Notes saved.'); });
  $('#clearNotes').addEventListener('click', ()=>{ $('#notes').value=''; const wk=currentWeek(), d=$('#day').value; state.notes[`w${wk}_d${d}_notes`]=''; saveState(); updateProgress(); });
  $('#saveVideo').addEventListener('click', ()=>{ const wk=currentWeek(), d=$('#day').value; state.links[`w${wk}_d${d}_link`]=$('#videoLink').value; saveState(); alert('Link saved.'); });
  $('#openVideo').addEventListener('click', ()=>{ const wk=currentWeek(), d=$('#day').value; const url=state.links[`w${wk}_d${d}_link`]; if(url) window.open(url, '_blank'); });

  $('#deloadToggle').addEventListener('click', ()=>{
    const wk=currentWeek();
    const willDeload = (state.cfg.deload==='on' && (wk===4 || wk===8));
    alert(willDeload? 'This is a deload week: reduce intensity ~10% (already applied) and volume ~40% (consider fewer sets).':'This week is not set as a deload. You can toggle in Settings.');
  });

  $('#jumpToday').addEventListener('click', ()=>{
    const s = new Date((state.cfg.startDate||new Date().toISOString().slice(0,10))+'T00:00:00');
    const t = new Date();
    const diff = Math.floor((t - s)/86400000);
    const week = Math.min(12, Math.floor(diff/7)+1);
    const day = Math.min(5, Math.max(1, (diff%7)||1));
    $('#week').value=week; $('#day').value=String(day);
    state.ui.week=week; state.ui.day=String(day);
    saveState(); render();
  });

  function bindSettings(){
    $('#sn1').value = state.cfg.sn1;
    $('#cj1').value = state.cfg.cj1;
    $('#bs1').value = state.cfg.bs1;
    $('#fs1').value = state.cfg.fs1;
    $('#units').value = state.cfg.units;
    $('#round').value = state.cfg.round;
    $('#startDate').value = state.cfg.startDate;
    $('#deload').value = state.cfg.deload;
    $('#barWeight').value = state.cfg.barWeight;
    $('#plates').value = state.cfg.plates;
  }
  function saveSettings(){
    state.cfg.sn1 = Number($('#sn1').value||0);
    state.cfg.cj1 = Number($('#cj1').value||0);
    state.cfg.bs1 = Number($('#bs1').value||0);
    state.cfg.fs1 = Number($('#fs1').value||0);
    state.cfg.units = $('#units').value;
    state.cfg.round = Number($('#round').value||2.5);
    state.cfg.startDate = $('#startDate').value || new Date().toISOString().slice(0,10);
    state.cfg.deload = $('#deload').value;
    state.cfg.barWeight = Number($('#barWeight').value||45);
    state.cfg.plates = $('#plates').value;
    saveState(); alert('Settings saved.'); render();
  }
  function resetAll(){
    if(!confirm('Reset all app data on this device?')) return;
    localStorage.clear(); location.reload();
  }
  $('#saveSettings').addEventListener('click', saveSettings);
  $('#resetAll').addEventListener('click', resetAll);

  $('#week').addEventListener('change', ()=>{ state.ui.week=currentWeek(); saveState(); render(); });
  $('#day').addEventListener('change', ()=>{ state.ui.day=$('#day').value; saveState(); render(); });
  ['units','round','deload'].forEach(id => { const el=$('#'+id); if(el) el.addEventListener('change', render); });

  function pad(n){ return String(n).padStart(2,'0'); }
  function dtLocalISO(d){ return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'T'+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds()); }

  $('#buildRamp').addEventListener('click', ()=>{
    const top = Number($('#topSetLoad').value||0);
    if(!top) return alert('Enter a Top Set Load.');
    const scheme = $('#rampScheme').value.split(',').map(s=>s.trim());
    const bar = Number(state.cfg.barWeight || (units()==='kg'?20:45));
    const inc = Number(state.cfg.round||2.5);
    const rows = [];
    scheme.forEach(step => {
      if(step.toLowerCase()==='bar'){ rows.push({step:'bar', load:bar, reps:5}); }
      else {
        const p = Number(step); if(!isNaN(p)){
          rows.push({step: p+'%', load: roundTo(top*(p/100), inc), reps: (p>=90?2:(p>=80?3:5))});
        }
      }
    });
    rows.push({step:'top', load:top, reps:'as prescribed'});
    const table = document.createElement('table');
    table.innerHTML = '<thead><tr><th>Step</th><th>Load</th><th>Reps</th></tr></thead>';
    const tbody = document.createElement('tbody');
    rows.forEach(r=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${r.step}</td><td>${r.load} ${units()}</td><td>${r.reps}</td>`; tbody.appendChild(tr); });
    table.appendChild(tbody);
    $('#rampTable').innerHTML=''; $('#rampTable').appendChild(table);
  });

  function parsePlates(text){ return text.split(',').map(s=>Number(s.trim())).filter(x=>!isNaN(x)).sort((a,b)=>b-a); }
  function calcPlates(load, bar, plates){
    let perSide = (load - bar)/2;
    perSide = Math.max(perSide, 0);
    const out = [];
    for(const p of plates){
      while(perSide + 1e-6 >= p){
        out.push(p); perSide -= p;
      }
    }
    return {plates: out, remainder: Math.max(0, Math.round(perSide*1000)/1000)};
  }
  function renderPlateViz(){
    const load = Number($('#targetLoad').value||0);
    const bar = Number(state.cfg.barWeight || (units()==='kg'?20:45));
    const plates = parsePlates(state.cfg.plates || '');
    const el = $('#plateViz'); el.innerHTML='';
    if(!load || load<=bar){ el.textContent='Enter a load greater than bar weight.'; return; }
    const {plates:stack, remainder} = calcPlates(load, bar, plates);
    const left = document.createElement('div'); left.className='plate-stack';
    const right = document.createElement('div'); right.className='plate-stack';
    stack.forEach(p => {
      const plate = document.createElement('div'); plate.className='plate'; plate.style.height = (10 + Math.min(50, p))+'px';
      if(p<=5) plate.classList.add('small');
      left.appendChild(plate.cloneNode());
      right.appendChild(plate);
    });
    const caption = document.createElement('div'); caption.className='small'; caption.textContent = `Per-side: ${stack.join(', ')} ${units()}${remainder>0? '  •  Remainder: '+remainder+' '+units(): ''}`;
    el.appendChild(left); el.appendChild(right); el.appendChild(caption);
  }
  $('#calcPlates').addEventListener('click', renderPlateViz);

  $('#exportData').addEventListener('click', ()=>{
    const blob = new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
    const a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='wl_hybrid_backup.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
  });
  $('#importData').addEventListener('click', ()=>{
    const inp = $('#importFile');
    inp.onchange = e => {
      const f = e.target.files[0]; if(!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try{ const obj=JSON.parse(fr.result); Object.assign(state, obj); saveState(); alert('Import complete.'); render(); }
        catch{ alert('Invalid JSON.'); }
      };
      fr.readAsText(f);
    };
    inp.click();
  });

  $('#exportICS').addEventListener('click', ()=>{
    const s = new Date((state.cfg.startDate||new Date().toISOString().slice(0,10))+'T00:00:00');
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//WL Hybrid//EN'];
    function pad(n){return String(n).padStart(2,'0');}
    function fmt(d){return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'T'+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds());}
    function uid(){ try{ const a=new Uint8Array(8); crypto.getRandomValues(a); return Array.from(a).map(x=>x.toString(16).padStart(2,'0')).join(''); } catch { return String(Math.random()).slice(2);} }
    for(let w=1; w<=12; w++){
      for(let d=1; d<=5; d++){
        const offset = (w-1)*7 + (d-1);
        const sd = new Date(s.getTime()+offset*86400000); sd.setHours(17,0,0,0);
        const ed = new Date(sd.getTime()+90*60000);
        const title = PROG.sessionTitles[String(d)];
        lines.push('BEGIN:VEVENT','UID:'+uid(),'DTSTAMP:'+fmt(new Date()),'DTSTART:'+fmt(sd),'DTEND:'+fmt(ed),'SUMMARY:WL — Week '+w+' Day '+d+' — '+title,'END:VEVENT');
      }
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\n')], {type:'text/calendar'});
    const a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='wl_hybrid_12w.ics'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
  });

  $('#exportCSV').addEventListener('click', ()=>{
    const rows = [['week','day','exercise','set','completed','note','link']];
    for(let w=1; w<=12; w++){
      for(let d=1; d<=5; d++){
        const sess = PROG.sessions[String(d)];
        sess.forEach((lift, idx)=>{
          const setsPart = String(lift.sets).split('x')[0].split('–');
          const setsMax = Number(setsPart[setsPart.length-1]) || 3;
          for(let s=1; s<=setsMax; s++){
            const key = `w${w}_d${d}_i${idx}_s${s}`;
            const done = !!state.sets[key];
            rows.push([w,d,lift.name,s, done?'1':'0', state.notes[`w${w}_d${d}_notes`]||'', state.links[`w${w}_d${d}_link`]||'']);
          }
        });
      }
    }
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], {type:'text/csv'});
    const a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='wl_hybrid_log.csv'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
  });

  function bindSettings(){
    $('#sn1').value = state.cfg.sn1;
    $('#cj1').value = state.cfg.cj1;
    $('#bs1').value = state.cfg.bs1;
    $('#fs1').value = state.cfg.fs1;
    $('#units').value = state.cfg.units;
    $('#round').value = state.cfg.round;
    $('#startDate').value = state.cfg.startDate;
    $('#deload').value = state.cfg.deload;
    $('#barWeight').value = state.cfg.barWeight;
    $('#plates').value = state.cfg.plates;
  }

  $('#saveSettings').addEventListener('click', ()=>{
    state.cfg.sn1 = Number($('#sn1').value||0);
    state.cfg.cj1 = Number($('#cj1').value||0);
    state.cfg.bs1 = Number($('#bs1').value||0);
    state.cfg.fs1 = Number($('#fs1').value||0);
    state.cfg.units = $('#units').value;
    state.cfg.round = Number($('#round').value||2.5);
    state.cfg.startDate = $('#startDate').value || new Date().toISOString().slice(0,10);
    state.cfg.deload = $('#deload').value;
    state.cfg.barWeight = Number($('#barWeight').value||45);
    state.cfg.plates = $('#plates').value;
    store.set(APP_KEY, state); alert('Settings saved.'); render();
  });
  $('#resetAll').addEventListener('click', ()=>{ if(!confirm('Reset all app data on this device?')) return; localStorage.clear(); location.reload(); });

  $('#week').addEventListener('change', ()=>{ state.ui.week=Math.min(12, Math.max(1, parseInt($('#week').value||'1',10))); store.set(APP_KEY, state); render(); });
  $('#day').addEventListener('change', ()=>{ state.ui.day=$('#day').value; store.set(APP_KEY, state); render(); });
  ['units','round','deload'].forEach(id => { const el=$('#'+id); if(el) el.addEventListener('change', render); });

  $('#buildRamp').addEventListener('click', ()=>{
    const top = Number($('#topSetLoad').value||0);
    if(!top) return alert('Enter a Top Set Load.');
    const scheme = $('#rampScheme').value.split(',').map(s=>s.trim());
    const bar = Number(state.cfg.barWeight || (units()==='kg'?20:45));
    const inc = Number(state.cfg.round||2.5);
    const rows = [];
    scheme.forEach(step => {
      if(step.toLowerCase()==='bar'){ rows.push({step:'bar', load:bar, reps:5}); }
      else {
        const p = Number(step); if(!isNaN(p)){
          rows.push({step: p+'%', load: Math.round(top*(p/100)/inc)*inc, reps: (p>=90?2:(p>=80?3:5))});
        }
      }
    });
    rows.push({step:'top', load:top, reps:'as prescribed'});
    const table = document.createElement('table');
    table.innerHTML = '<thead><tr><th>Step</th><th>Load</th><th>Reps</th></tr></thead>';
    const tbody = document.createElement('tbody');
    rows.forEach(r=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${r.step}</td><td>${r.load} ${units()}</td><td>${r.reps}</td>`; tbody.appendChild(tr); });
    table.appendChild(tbody);
    $('#rampTable').innerHTML=''; $('#rampTable').appendChild(table);
  });

  function parsePlates(text){ return text.split(',').map(s=>Number(s.trim())).filter(x=>!isNaN(x)).sort((a,b)=>b-a); }
  function calcPlates(load, bar, plates){
    let perSide = (load - bar)/2;
    perSide = Math.max(perSide, 0);
    const out = [];
    for(const p of plates){
      while(perSide + 1e-6 >= p){
        out.push(p); perSide -= p;
      }
    }
    return {plates: out, remainder: Math.max(0, Math.round(perSide*1000)/1000)};
  }
  $('#calcPlates').addEventListener('click', ()=>{
    const load = Number($('#targetLoad').value||0);
    const bar = Number(state.cfg.barWeight || (units()==='kg'?20:45));
    const plates = parsePlates(state.cfg.plates || '');
    const el = $('#plateViz'); el.innerHTML='';
    if(!load || load<=bar){ el.textContent='Enter a load greater than bar weight.'; return; }
    const r = calcPlates(load, bar, plates);
    const left = document.createElement('div'); left.className='plate-stack';
    const right = document.createElement('div'); right.className='plate-stack';
    r.plates.forEach(p => {
      const plate = document.createElement('div'); plate.className='plate'; plate.style.height = (10 + Math.min(50, p))+'px';
      if(p<=5) plate.classList.add('small');
      left.appendChild(plate.cloneNode());
      right.appendChild(plate);
    });
    const caption = document.createElement('div'); caption.className='small'; caption.textContent = `Per-side: ${r.plates.join(', ')} ${units()}${r.remainder>0? '  •  Remainder: '+r.remainder+' '+units(): ''}`;
    el.appendChild(left); el.appendChild(right); el.appendChild(caption);
  });

  function bindSettings(){ /* bound above in this file */ }

  // Init
  $('#week').value = state.ui.week || 1;
  loadProgram();
})();