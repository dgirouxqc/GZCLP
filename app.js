/**
 * GZCLP - Interactive workout tracker (Android PWA)
 * Progression: T1 5x3+ → 6x2+ → 10x1+ → Retest | T2 3x10 → 3x8 → 3x6 → Reset | T3 3x15+ @25
 */

const STORAGE_KEY = 'gzclp-app';

// Banque de mouvements par défaut (T2 et T3)
const DEFAULT_EXERCISE_BANK = {
  t2: [
    'Squat', 'Bench Press', 'OHP', 'Deadlift',
    'Legs Up Bench', 'Close Grip Bench Press', 'Paused Bench', 'Incline Bench',
    'Front Squat', 'Barbell Row', 'Sumo Deadlift',
  ].map((name, i) => ({ id: `t2-${i}-${name.replace(/\s/g, '')}`, name })),
  t3: [
    'Lat Pulldown', 'DB Row', 'Bicep Curls', 'Cable Crunch', 'Cable Row', 'Calf Raises',
    'Chest Flyes', 'Chest-Supported Row', 'Close-Grip Pulldown', 'DB Batwing Row', 'DB Curls',
    'DB Hammer Curl', 'DB Seated Press', 'Dips (Weighted)', 'Dips (Assisted)', 'Dumbbell Pullover',
    'EZ Bar Curl', 'EZ Bar Curl (Reverse)', 'EZ Bar Pullover', 'Face Pulls (Cable)', 'Flat DB Bench',
    'Glute Pull Through', 'Goblet Squat', 'Good Mornings', 'Hammer Curl', 'Hip Thrust', 'Incline DB Bench',
    'Lateral Raises', 'Leg Curls', 'Leg Extensions', 'Leg Press', 'Lunges', 'Machine Pull-Over',
    'Machine Side Raise', 'Rack Pull', 'Rear Delt Flye', 'Reverse Curls', 'Romanian DL',
    'Seated DB Press', 'Shrugs', 'Side DB Raise', 'Skull Crusher', 'Split Squat', 'Step Ups',
    'Tricep Extension', 'Tricep Pushdowns', 'Upright Row', 'Weighted Hyperextensions',
  ].map((name, i) => ({ id: `t3-${i}-${name.replace(/\s/g, '')}`, name })),
};

// Default program (Day 1-4): T1, T2, T3 + t2opt, t3opt (1 + 3)
const DEFAULT_PROGRAM = [
  { t1: { id: 'squat', name: 'Squat', weight: 135, increment: 10 }, t2: { id: 'bench', name: 'Bench Press', weight: 95, increment: 5 }, t2opt: null, t3: { id: 'latPulldown', name: 'Lat Pulldown', weight: 30, increment: 5 }, t3opt: [null, null, null] },
  { t1: { id: 'ohp', name: 'OHP', weight: 95, increment: 5 }, t2: { id: 'deadlift', name: 'Deadlift', weight: 135, increment: 10 }, t2opt: null, t3: { id: 'dbRow', name: 'DB Row', weight: 20, increment: 5 }, t3opt: [null, null, null] },
  { t1: { id: 'bench', name: 'Bench Press', weight: 135, increment: 5 }, t2: { id: 'squat', name: 'Squat', weight: 95, increment: 5 }, t2opt: null, t3: { id: 'latPulldown', name: 'Lat Pulldown', weight: 30, increment: 5 }, t3opt: [null, null, null] },
  { t1: { id: 'deadlift', name: 'Deadlift', weight: 225, increment: 10 }, t2: { id: 'ohp', name: 'OHP', weight: 65, increment: 5 }, t2opt: null, t3: { id: 'dbRow', name: 'DB Row', weight: 20, increment: 5 }, t3opt: [null, null, null] },
];

// Rep schemes: [stage 1, 2, 3] or retest
const SCHEMES = {
  t1: {
    default: [
      { sets: 5, reps: 3, amrap: true, totalTarget: 15 },
      { sets: 6, reps: 2, amrap: true, totalTarget: 12 },
      { sets: 10, reps: 1, amrap: true, totalTarget: 10 },
    ],
    modified: [
      { sets: 3, reps: 5, amrap: true, totalTarget: 15 },
      { sets: 4, reps: 3, amrap: true, totalTarget: 12 },
      { sets: 5, reps: 2, amrap: true, totalTarget: 10 },
    ],
  },
  t2: {
    default: [
      { sets: 3, reps: 10, amrap: false, totalTarget: 30 },
      { sets: 3, reps: 8, amrap: false, totalTarget: 24 },
      { sets: 3, reps: 6, amrap: false, totalTarget: 18 },
    ],
    modified: [
      { sets: 4, reps: 8, amrap: false, totalTarget: 32 },
      { sets: 4, reps: 6, amrap: false, totalTarget: 24 },
      { sets: 4, reps: 4, amrap: false, totalTarget: 16 },
    ],
  },
  t3: {
    default: { sets: 3, reps: 15, amrap: true, progressAt: 25 },
    modified: { sets: 4, reps: 12, amrap: true, progressAt: 18 },
  },
};

function createLiftFromBank(entry, tier) {
  const inc = tier === 2 ? 5 : 5;
  const weight = tier === 2 ? 65 : 20;
  return {
    id: entry.id,
    name: entry.name,
    weight,
    increment: inc,
    repScheme: 'default',
    ...(tier === 2 ? { stage: 1, stage1Weight: null } : {}),
  };
}

function getDefaultState() {
  const program = DEFAULT_PROGRAM.map((day) => ({
    t1: { ...day.t1, repScheme: 'default', stage: 1, stage1Weight: null },
    t2: { ...day.t2, repScheme: 'default', stage: 1, stage1Weight: null },
    t2opt: day.t2opt ?? null,
    t3: { ...day.t3, repScheme: 'default' },
    t3opt: Array.isArray(day.t3opt) ? day.t3opt : [null, null, null],
  }));
  return {
    settings: {
      units: 'kg',
      daysPerWeek: 3,
      microplates: false,
      barWeight: 20,
      amrapScheme: 'default',
    },
    exerciseBank: JSON.parse(JSON.stringify(DEFAULT_EXERCISE_BANK)),
    program,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    const def = getDefaultState();
    const program = (parsed.program && parsed.program.length === 4) ? parsed.program : def.program;
    const exerciseBank = parsed.exerciseBank && parsed.exerciseBank.t2 && parsed.exerciseBank.t3
      ? parsed.exerciseBank
      : def.exerciseBank;
    program.forEach((day) => {
      ['t1', 't2', 't3'].forEach((key) => {
        const lift = day[key];
        if (!lift) return;
        if (lift.stage === undefined) lift.stage = key === 't3' ? 1 : 1;
        if (lift.repScheme === undefined) lift.repScheme = 'default';
        if (key === 't2' && lift.stage1Weight === undefined) lift.stage1Weight = null;
      });
      if (day.t2opt === undefined) day.t2opt = null;
      if (!Array.isArray(day.t3opt) || day.t3opt.length < 3) day.t3opt = [null, null, null];
    });
    return {
      settings: { ...def.settings, ...parsed.settings },
      exerciseBank,
      program,
    };
  } catch {
    return getDefaultState();
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();

// --- Helpers ---
function getScheme(tier, stage, repScheme) {
  const t = tier === 1 ? 't1' : tier === 2 ? 't2' : 't3';
  if (t === 't3') return SCHEMES.t3[repScheme];
  return SCHEMES[t][repScheme][stage - 1];
}

function formatWeight(w) {
  if (state.settings.units === 'kg') return `${Math.round(w * 10) / 10} kg`;
  return `${w} lb`;
}

function parseWeightInput(val) {
  const n = parseFloat(String(val).replace(',', '.'));
  return isNaN(n) ? 0 : n;
}

// --- Progression logic ---
function applyT1Progression(lift, totalReps, amrapReps) {
  const scheme = getScheme(1, lift.stage, lift.repScheme);
  const target = scheme.totalTarget;
  const success = totalReps >= target;

  if (lift.stage === 'retest') {
    return { ...lift, stage: 1, weight: Math.round(lift.retestWeight * 0.85 * 10) / 10, retestWeight: undefined };
  }

  if (success) {
    const inc = typeof lift.increment === 'number' ? lift.increment : (state.settings.units === 'kg' ? 2.5 : 5);
    return { ...lift, weight: Math.round((lift.weight + inc) * 10) / 10 };
  }

  if (lift.stage < 3) {
    return { ...lift, stage: lift.stage + 1 };
  }

  return { ...lift, stage: 'retest' };
}

function applyT2Progression(lift, totalReps) {
  const scheme = getScheme(2, lift.stage, lift.repScheme);
  const target = scheme.totalTarget;
  const success = totalReps >= target;

  if (success) {
    const inc = typeof lift.increment === 'number' ? lift.increment : (state.settings.units === 'kg' ? 2.5 : 5);
    return { ...lift, weight: Math.round((lift.weight + inc) * 10) / 10, stage1Weight: lift.stage === 1 ? lift.weight : lift.stage1Weight };
  }

  if (lift.stage < 3) {
    return { ...lift, stage: lift.stage + 1, stage1Weight: lift.stage === 1 ? lift.weight : lift.stage1Weight };
  }

  const resetWeight = (lift.stage1Weight ?? lift.weight) + (state.settings.units === 'kg' ? 10 : 20);
  return { ...lift, stage: 1, weight: Math.round(resetWeight * 10) / 10, stage1Weight: null };
}

function applyT3Progression(lift, lastSetReps) {
  const scheme = SCHEMES.t3[lift.repScheme || 'default'];
  const need = scheme && scheme.progressAt ? scheme.progressAt : 25;
  if (lastSetReps >= need) {
    const inc = typeof lift.increment === 'number' ? lift.increment : (state.settings.units === 'kg' ? 2.5 : 5);
    return { ...lift, weight: Math.round((lift.weight + inc) * 10) / 10 };
  }
  return lift;
}

// --- UI: Tabs ---
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.tab).classList.add('active');
    if (tab.dataset.tab === 'program') renderProgramTable();
  });
});

// --- UI: Day selector & workout ---
let currentDay = 1;

document.querySelectorAll('.day-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentDay = parseInt(btn.dataset.day, 10);
    document.querySelectorAll('.day-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderWorkout();
  });
});

function getDayLifts(day) {
  const out = [
    { lift: day.t1, tier: 1, slot: '' },
    { lift: day.t2, tier: 2, slot: '' },
  ];
  if (day.t2opt) out.push({ lift: day.t2opt, tier: 2, slot: 'opt' });
  out.push({ lift: day.t3, tier: 3, slot: '' });
  (day.t3opt || []).forEach((l, i) => { if (l) out.push({ lift: l, tier: 3, slot: `opt${i}` }); });
  return out;
}

function renderWorkout() {
  const day = state.program[currentDay - 1];
  const dayNames = { 1: 'Jour 1', 2: 'Jour 2', 3: 'Jour 3', 4: 'Jour 4' };
  const summaryParts = [`T1: ${day.t1.name}`, `T2: ${day.t2.name}`];
  if (day.t2opt) summaryParts.push(`T2: ${day.t2opt.name}`);
  summaryParts.push(`T3: ${day.t3.name}`);
  (day.t3opt || []).forEach((l) => { if (l) summaryParts.push(`T3: ${l.name}`); });

  document.getElementById('workoutSummary').innerHTML = `
    <strong>${dayNames[currentDay]}</strong><br>
    ${summaryParts.join(' · ')}
  `;

  const list = document.getElementById('exercisesList');
  list.innerHTML = '';

  getDayLifts(day).forEach(({ lift, tier, slot }) => {
    const tierKey = slot ? `${tier}${slot}` : String(tier);
    const card = document.createElement('div');
    card.className = `exercise-card tier-${tier}`;

    let targetText = '';
    let setsHtml = '';

    if (lift.stage === 'retest' && tier === 1) {
      targetText = 'Retest : trouve ton nouveau 5RM, puis entre le poids dans le champ ci‑dessous. La prochaine séance repartira à 85%.';
      setsHtml = `
        <div class="retest-notice">${targetText}</div>
        <div class="set-row">
          <label>5RM (poids)</label>
          <input type="number" step="0.5" data-day="${currentDay}" data-tier="${tierKey}" data-set="retest" placeholder="Poids 5RM" value="">
        </div>
      `;
    } else if (tier === 3) {
      const sch = SCHEMES.t3[lift.repScheme || 'default'];
      targetText = `${sch.sets}×${sch.reps}+ (dernière série AMRAP). Progresse si ≥ ${sch.progressAt} reps. Poids: ${formatWeight(lift.weight)}`;
      for (let s = 0; s < sch.sets; s++) {
        const isAmrap = s === sch.sets - 1;
        setsHtml += `
          <div class="set-row">
            <label>Série ${s + 1} ${isAmrap ? '(AMRAP)' : ''}</label>
            <input type="number" min="0" data-day="${currentDay}" data-tier="${tierKey}" data-set="${s}" class="reps-done" placeholder="reps" value="">
          </div>
        `;
      }
    } else {
      const sch = getScheme(tier, lift.stage, lift.repScheme);
      targetText = `${sch.sets}×${sch.reps}${sch.amrap ? '+' : ''} · Total cible: ${sch.totalTarget} reps · Poids: ${formatWeight(lift.weight)}`;
      for (let s = 0; s < sch.sets; s++) {
        const isAmrap = sch.amrap && s === sch.sets - 1;
        setsHtml += `
          <div class="set-row">
            <label>Série ${s + 1} ${isAmrap ? '(AMRAP)' : ''}</label>
            <input type="number" min="0" data-day="${currentDay}" data-tier="${tierKey}" data-set="${s}" class="reps-done" placeholder="reps" value="">
          </div>
        `;
      }
    }

    const label = slot ? `T${tier} (opt)` : `T${tier}`;
    card.innerHTML = `
      <div class="exercise-header">
        <span class="exercise-name">${lift.name}</span>
        <span class="exercise-tier t${tier}">${label}</span>
      </div>
      <div class="exercise-target">${lift.stage === 'retest' && tier === 1 ? '' : targetText}</div>
      <div class="sets-list">${setsHtml}</div>
    `;
    list.appendChild(card);
  });

  document.querySelectorAll('.day-btn').forEach((b) => {
    b.classList.toggle('active', parseInt(b.dataset.day, 10) === currentDay);
  });
}

function processLiftAfterWorkout(dayIndex, day, tierKey, getLift, setLift) {
  const lift = getLift();
  if (!lift) return;
  const isT1 = tierKey === '1';
  const isT2 = tierKey === '2' || tierKey === '2opt';
  const isT3 = tierKey === '3' || tierKey.startsWith('3opt');

  if (isT1 && lift.stage === 'retest') {
    const input = document.querySelector(`input[data-day="${currentDay}"][data-tier="1"][data-set="retest"]`);
    const val = parseWeightInput(input?.value);
    if (val > 0) setLift({ ...lift, stage: 1, weight: Math.round(val * 0.85 * 10) / 10, retestWeight: undefined });
    return;
  }

  if (isT3) {
    const sch = SCHEMES.t3[lift.repScheme || 'default'];
    const lastInput = document.querySelector(`input[data-day="${currentDay}"][data-tier="${tierKey}"][data-set="${sch.sets - 1}"]`);
    const lastReps = parseInt(lastInput?.value || '0', 10);
    setLift(applyT3Progression(lift, lastReps));
    return;
  }

  if (isT2) {
    const scheme = getScheme(2, lift.stage, lift.repScheme);
    let total = 0;
    for (let s = 0; s < scheme.sets; s++) {
      const input = document.querySelector(`input[data-day="${currentDay}"][data-tier="${tierKey}"][data-set="${s}"]`);
      total += parseInt(input?.value || '0', 10);
    }
    setLift(applyT2Progression(lift, total));
    return;
  }

  if (isT1) {
    const scheme = getScheme(1, lift.stage, lift.repScheme);
    let total = 0;
    let amrapReps = 0;
    for (let s = 0; s < scheme.sets; s++) {
      const input = document.querySelector(`input[data-day="${currentDay}"][data-tier="1"][data-set="${s}"]`);
      const reps = parseInt(input?.value || '0', 10);
      total += reps;
      if (scheme.amrap && s === scheme.sets - 1) amrapReps = reps;
    }
    setLift(applyT1Progression(lift, total, amrapReps));
  }
}

document.getElementById('finishWorkout').addEventListener('click', () => {
  const dayIndex = currentDay - 1;
  const day = state.program[dayIndex];

  processLiftAfterWorkout(dayIndex, day, '1', () => day.t1, (v) => { state.program[dayIndex].t1 = v; });
  processLiftAfterWorkout(dayIndex, day, '2', () => day.t2, (v) => { state.program[dayIndex].t2 = v; });
  processLiftAfterWorkout(dayIndex, day, '2opt', () => day.t2opt, (v) => { state.program[dayIndex].t2opt = v; });
  processLiftAfterWorkout(dayIndex, day, '3', () => day.t3, (v) => { state.program[dayIndex].t3 = v; });
  processLiftAfterWorkout(dayIndex, day, '3opt0', () => (day.t3opt && day.t3opt[0]) ? day.t3opt[0] : null, (v) => { if (!state.program[dayIndex].t3opt) state.program[dayIndex].t3opt = [null, null, null]; state.program[dayIndex].t3opt[0] = v; });
  processLiftAfterWorkout(dayIndex, day, '3opt1', () => (day.t3opt && day.t3opt[1]) ? day.t3opt[1] : null, (v) => { if (!state.program[dayIndex].t3opt) state.program[dayIndex].t3opt = [null, null, null]; state.program[dayIndex].t3opt[1] = v; });
  processLiftAfterWorkout(dayIndex, day, '3opt2', () => (day.t3opt && day.t3opt[2]) ? day.t3opt[2] : null, (v) => { if (!state.program[dayIndex].t3opt) state.program[dayIndex].t3opt = [null, null, null]; state.program[dayIndex].t3opt[2] = v; });

  saveState(state);
  showToast('Séance enregistrée. Poids et étapes mis à jour.');
  renderWorkout();
});

// --- Program table ---
function renderProgramTable() {
  const tbody = document.getElementById('programTableBody');
  tbody.innerHTML = '';

  const dayNames = ['Jour 1', 'Jour 2', 'Jour 3', 'Jour 4'];
  const bank = state.exerciseBank || { t2: [], t3: [] };

  state.program.forEach((day, di) => {
    const rows = [
      { dayName: dayNames[di], lift: day.t1, tier: 1, key: 't1' },
      { dayName: '', lift: day.t2, tier: 2, key: 't2' },
      { dayName: '', lift: null, tier: 2, key: 't2opt', opt: true, optTier: 't2' },
      { dayName: '', lift: day.t3, tier: 3, key: 't3' },
      { dayName: '', lift: null, tier: 3, key: 't3opt0', opt: true, optTier: 't3', optIndex: 0 },
      { dayName: '', lift: null, tier: 3, key: 't3opt1', opt: true, optTier: 't3', optIndex: 1 },
      { dayName: '', lift: null, tier: 3, key: 't3opt2', opt: true, optTier: 't3', optIndex: 2 },
    ];

    rows.forEach((r) => {
      if (r.opt) {
        const current = r.key === 't2opt' ? day.t2opt : (day.t3opt && day.t3opt[r.optIndex]);
        const row = document.createElement('tr');
        const select = document.createElement('select');
        select.dataset.day = String(di);
        select.dataset.key = r.key;
        select.dataset.optTier = r.optTier;
        if (r.optIndex !== undefined) select.dataset.optIndex = String(r.optIndex);
        const opt0 = document.createElement('option');
        opt0.value = '';
        opt0.textContent = '— Aucun';
        select.appendChild(opt0);
        bank[r.optTier].forEach((entry) => {
          const opt = document.createElement('option');
          opt.value = entry.id;
          opt.textContent = entry.name;
          if (current && current.id === entry.id) opt.selected = true;
          select.appendChild(opt);
        });
        const repScheme = current ? `
          <select data-day="${di}" data-key="${r.key}" data-field="repScheme">
            <option value="default" ${current.repScheme === 'default' ? 'selected' : ''}>Défaut</option>
            <option value="modified" ${current.repScheme === 'modified' ? 'selected' : ''}>Modifié</option>
          </select>
        ` : '';
        const weight = current ? `<input type="number" step="0.5" data-day="${di}" data-key="${r.key}" data-field="weight" value="${current.weight}">` : '';
        const inc = current ? `<input type="number" step="0.5" min="0" data-day="${di}" data-key="${r.key}" data-field="increment" value="${current.increment}">` : '';
        row.innerHTML = `
          <td>${r.dayName}</td>
          <td class="opt-cell"><span class="opt-label">Opt T${r.tier}</span> ${select.outerHTML}</td>
          <td>T${r.tier}</td>
          <td>${repScheme}</td>
          <td>${weight}</td>
          <td>${inc}</td>
        `;
        tbody.appendChild(row);
        const optSelect = row.querySelector('.opt-cell select');
        if (optSelect) {
          optSelect.value = (current && current.id) ? current.id : '';
          optSelect.addEventListener('change', () => {
            const dayIdx = parseInt(optSelect.dataset.day, 10);
            const val = optSelect.value;
            if (r.key === 't2opt') {
              if (!val) state.program[dayIdx].t2opt = null;
              else { const entry = bank.t2.find((e) => e.id === val); if (entry) state.program[dayIdx].t2opt = createLiftFromBank(entry, 2); }
            } else {
              if (!state.program[dayIdx].t3opt) state.program[dayIdx].t3opt = [null, null, null];
              const idx = parseInt(optSelect.dataset.optIndex, 10);
              if (!val) state.program[dayIdx].t3opt[idx] = null;
              else { const entry = bank.t3.find((e) => e.id === val); if (entry) state.program[dayIdx].t3opt[idx] = createLiftFromBank(entry, 3); }
            }
            saveState(state);
            renderProgramTable();
          });
        }
        row.querySelectorAll('input, select').forEach((el) => {
          if (!el.dataset.key) return;
          el.addEventListener('change', () => {
            const dayIdx = parseInt(el.dataset.day, 10);
            const key = el.dataset.key;
            let liftState = key === 't2opt' ? state.program[dayIdx].t2opt : state.program[dayIdx].t3opt && state.program[dayIdx].t3opt[parseInt(key.replace('t3opt', ''), 10)];
            if (!liftState) return;
            if (el.dataset.field === 'weight') liftState.weight = parseWeightInput(el.value);
            if (el.dataset.field === 'increment') liftState.increment = parseWeightInput(el.value) || 5;
            if (el.dataset.field === 'repScheme') liftState.repScheme = el.value;
            saveState(state);
          });
        });
        return;
      }

      const lift = r.key === 't2opt' ? day.t2opt : r.key.startsWith('t3opt') ? (day.t3opt && day.t3opt[r.optIndex]) : day[r.key];
      if (!lift) return;

      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${r.dayName}</td>
        <td>${lift.name}</td>
        <td>T${r.tier}</td>
        <td>
          <select data-day="${di}" data-key="${r.key}" data-field="repScheme">
            <option value="default" ${lift.repScheme === 'default' ? 'selected' : ''}>Défaut</option>
            <option value="modified" ${lift.repScheme === 'modified' ? 'selected' : ''}>Modifié</option>
          </select>
        </td>
        <td><input type="number" step="0.5" data-day="${di}" data-key="${r.key}" data-field="weight" value="${lift.weight}"></td>
        <td><input type="number" step="0.5" min="0" data-day="${di}" data-key="${r.key}" data-field="increment" value="${lift.increment}"></td>
      `;
      tbody.appendChild(row);

      row.querySelectorAll('input, select').forEach((el) => {
        el.addEventListener('change', () => {
          const dayIdx = parseInt(el.dataset.day, 10);
          const key = el.dataset.key;
          let liftState;
          if (key === 't2opt') liftState = state.program[dayIdx].t2opt;
          else if (key === 't3opt0' || key === 't3opt1' || key === 't3opt2') {
            const i = parseInt(key.replace('t3opt', ''), 10);
            liftState = state.program[dayIdx].t3opt && state.program[dayIdx].t3opt[i];
          } else liftState = state.program[dayIdx][key];
          if (!liftState) return;
          if (el.dataset.field === 'weight') liftState.weight = parseWeightInput(el.value);
          if (el.dataset.field === 'increment') liftState.increment = parseWeightInput(el.value) || 5;
          if (el.dataset.field === 'repScheme') liftState.repScheme = el.value;
          saveState(state);
        });
      });
    });
  });

  renderBankLists();
}

function renderBankLists() {
  const bank = state.exerciseBank || { t2: [], t3: [] };
  const listT2 = document.getElementById('bankListT2');
  const listT3 = document.getElementById('bankListT3');
  if (!listT2 || !listT3) return;
  listT2.innerHTML = bank.t2.map((e) => `<li>${e.name}</li>`).join('');
  listT3.innerHTML = bank.t3.map((e) => `<li>${e.name}</li>`).join('');
}

function addMovementToBank() {
  const tierSelect = document.getElementById('addMovementTier');
  const nameInput = document.getElementById('addMovementName');
  const tier = tierSelect.value;
  const name = (nameInput.value || '').trim();
  if (!name) {
    showToast('Entre un nom de mouvement.');
    return;
  }
  const bank = state.exerciseBank;
  const id = `${tier}-custom-${Date.now()}-${name.replace(/\s/g, '')}`;
  if (bank[tier].some((e) => e.name.toLowerCase() === name.toLowerCase())) {
    showToast('Ce mouvement est déjà dans la banque.');
    return;
  }
  bank[tier].push({ id, name });
  nameInput.value = '';
  saveState(state);
  renderProgramTable();
  showToast(`« ${name} » ajouté à la banque T${tier === 't2' ? '2' : '3'}.`);
}

document.getElementById('resetProgram').addEventListener('click', () => {
  if (confirm('Réinitialiser tous les poids et schémas aux valeurs par défaut ?')) {
    state.program = getDefaultState().program;
    saveState(state);
    renderProgramTable();
    showToast('Programme réinitialisé.');
  }
});

// --- Settings ---
function bindSettings() {
  const opts = state.settings;
  const set = (id, key, type = 'value') => {
    const el = document.getElementById(id);
    if (!el) return;
    el[type] = opts[key];
    el.addEventListener('change', () => {
      if (key === 'units') opts.units = el.value;
      if (key === 'daysPerWeek') opts.daysPerWeek = parseInt(el.value, 10);
      if (key === 'microplates') opts.microplates = el.value === 'yes';
      if (key === 'barWeight') opts.barWeight = parseInt(el.value, 10);
      if (key === 'amrapScheme') opts.amrapScheme = el.value;
      saveState(state);
    });
  };
  set('settingUnits', 'units');
  set('settingDays', 'daysPerWeek');
  set('settingMicroplates', 'microplates');
  set('settingBarWeight', 'barWeight');
  set('settingAmrapScheme', 'amrapScheme');

  document.getElementById('settingUnits').value = opts.units;
  document.getElementById('settingDays').value = String(opts.daysPerWeek);
  document.getElementById('settingMicroplates').value = opts.microplates ? 'yes' : 'no';
  document.getElementById('settingBarWeight').value = String(opts.barWeight);
  document.getElementById('settingAmrapScheme').value = opts.amrapScheme;
}

// --- Toast ---
function showToast(msg) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

// --- Banque: ajouter mouvement ---
document.getElementById('addMovementBtn').addEventListener('click', addMovementToBank);

// --- Init ---
bindSettings();
renderWorkout();
