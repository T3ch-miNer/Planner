// Builds a believable demo planner around the current date.
function samplePlanner(today, h) { // h: {add(date, days), monday(date)}
  const out = [];
  let n = 0;
  const rec = (k, o) => { const r = { id: k + '-s' + (++n), k, o: n, ...o }; out.push(r); return r; };
  const mon = h.monday(today);
  const nowHour = Math.max(17, new Date().getHours()); // the demo day always looks lived in
  const past = (d, hr) => d < today || (d === today && hr <= nowHour);

  // time, title, minutes, stays at its time, travel minutes
  const tpl = [['08:00', 'Slow wake-up & stretch', 30], ['08:30', 'Breakfast on the balcony', 30], ['09:30', 'Reply to messages', 30], ['10:00', 'Content planning', 90], ['13:00', 'Lunch with the team', 60, 1, 15], ['14:00', 'Deep work', 90], ['16:00', 'Tea break', 15], ['18:00', 'Evening walk', 45], ['19:00', 'Call Mum', 30], ['20:00', 'Cook dinner', 60], ['22:00', 'Sleep', 60, 1]].map(([t, n, dur, fixed, trav]) => ({ t, n, dur, fixed: !!fixed, trav: trav || 0 }));
  out.push({ id: 'settings', k: 'settings', name: '', word: 'Steady', cur: 'INR', goal: 6, income: 85000, budget: 60000, tpl });

  const [north, studio, admin] = ['Client: Northwind', 'Content studio', 'Admin'].map(n => rec('proj', { n }).id);
  const work = [
    [['Northwind kick-off call', north, 3], ['Draft project brief', north, 2], ['Weekly planning', admin, 2]],
    [['Review moodboard', north, 2], ['Write newsletter intro', studio, 2], ['Update expense sheet', admin, 1]],
    [['Send first concepts', north, 3], ['Edit video script', studio, 2], ['Clear inbox', admin, 1]],
    [['Client feedback call', north, 3], ['Schedule next week’s posts', studio, 2]],
    [['Final revisions', north, 3], ['Film two short videos', studio, 2], ['Weekly review', admin, 2]],
    [['Reply to client feedback', north, 3], ['Send invoice', admin, 1]],
    [['Plan the week ahead', admin, 2]]];
  const life = [['Do a load of laundry', 'home'], ['Book a haircut', 'personal'], ['Water the plants', 'home'], ['Pick up the parcel', 'personal'], ['Tidy the kitchen', 'home'], ['Call Mum', 'personal'], ['Change the sheets', 'home']];
  const moves = [['Strength training', 45], ['Easy run', 30], ['Yoga flow', 30], ['Strength training', 45], ['Pilates', 35], ['Morning yoga', 30], ['Long walk', 60]];

  const steps = [['am', '08:00', 'Drink a glass of water'], ['am', '08:05', 'Make the bed'], ['am', '08:15', 'Cleanse & moisturise'], ['am', '08:20', 'Sunscreen'], ['am', '08:30', 'Five-minute stretch'], ['am', '08:40', 'Gratitude journal'], ['am', '09:20', 'Sunlight on the balcony'], ['pm', '18:30', 'Tidy the desk'], ['pm', '20:30', 'Phone on charge, out of reach'], ['pm', '21:00', 'Double cleanse'], ['pm', '21:05', 'Serum & night cream'], ['pm', '21:25', 'Journal one page'], ['pm', '21:35', 'Read ten pages']].map(([part, t, n]) => rec('step', { part, t, n }));
  const supps = [['Vitamin D3', '1 tablet', '09:00'], ['Omega-3', '1 capsule', '13:00'], ['Magnesium', '1 tablet', '21:00']].map(([n, dose, t]) => rec('supp', { n, dose, t }));
  const habits = [['Read 10 pages', '#f0b893'], ['Walk 8,000 steps', '#8da585'], ['No phone in bed', '#d9a0a6'], ['Journal', '#d98e4a'], ['Sugar-free day', '#e58872']].map(([n, c]) => rec('habit', { n, c }));

  for (let i = 0; i < 14; i++) {
    const d = h.add(mon, i - 7), w = i % 7;
    work[w].forEach(([n, proj, prio], j) => rec('task', { n, d, t: ['10:00', '14:00', '16:00'][j], cat: 'work', proj, prio, top: j < 3, done: past(d, [10, 14, 16][j]) && (i + j) % 6 !== 4 }));
    rec('task', { n: life[w][0], d, t: '17:00', cat: life[w][1], done: past(d, 17) && i % 5 !== 3 });
    rec('workout', { n: moves[w][0], min: moves[w][1], t: '08:30', d, done: past(d, 9) && i % 8 !== 6 });
    if (d > today) continue;
    const on = (list, seed) => Object.fromEntries(list.filter((r, j) => past(d, +(r.t || '12').slice(0, 2)) && (j * 3 + i + seed) % 7 !== 2).map(r => [r.id, 1]));
    out.push({
      id: 'day-' + d, k: 'day', d, label: ['', 'Studio day', '', '', '', 'Home day', 'Rest day'][w],
      water: d < today ? 4 + i % 3 : Math.min(6, Math.max(0, Math.floor((nowHour - 7) / 2.5))), goal: 6,
      mood: d < today || nowHour > 8 ? [4, 3, 4, 3, 5, 4, 4][w] : 0, energy: d < today || nowHour > 8 ? [3, 3, 4, 2, 4, 4, 5][w] : 0,
      supp: on(supps, 1), steps: on(steps, 3), habits: d < today ? on(habits, 0) : {}, focus: d < today ? i % 3 : 0,
      blocks: tpl.map((b, j) => ({ ...b, id: 'b' + j, done: d < today && (i + j) % 9 !== 5 })) // today's blocks start unticked, so “I overslept” has something to move
    });
  }
  // Earlier moods, so the Year page has some colour.
  for (let d = today.slice(0, 4) + '-01-01', i = 0; d < h.add(mon, -7); d = h.add(d, 1), i++) if (i % 11 !== 6) out.push({ id: 'day-' + d, k: 'day', d, mood: [4, 3, 5, 4, 2, 4, 3, 5, 4, 1, 3, 4, 5][(i * 7 + (i >> 3)) % 13], energy: 3 });
  [3, 4, 3, 5, 4, 6].forEach((c, i) => { for (let j = 0; j < c; j++) rec('workout', { n: moves[j][0], min: moves[j][1], t: '08:30', d: h.add(mon, (i - 7) * 7 + j), done: true }); });
  rec('task', { n: 'Refresh portfolio case study', d: '', t: '', cat: 'work', proj: studio, prio: 1, done: false });
  rec('task', { n: 'Renew domain name', d: '', t: '', cat: 'work', proj: admin, prio: 2, done: false });

  [[0, '17:30', 'Coffee with Riya', 'personal'], [1, '11:00', 'Northwind check-in', 'work'], [2, '12:00', 'Family video call', 'personal'], [4, '10:00', 'Dentist appointment', 'selfcare'], [6, '14:00', 'Farmers’ market', 'home'], [9, '09:00', 'Pilates workshop', 'fitness']].forEach(([a, t, n, cat]) => rec('event', { d: h.add(today, a), t, n, cat }));

  [['Avocados', '3', 0], ['Cherry tomatoes', '500 g', 0], ['Spinach', '2 bunches', 0, 1], ['Bananas', '6', 0, 1], ['Paneer', '200 g', 1], ['Oat milk', '2', 1], ['Greek yoghurt', '1 tub', 1, 1], ['Chickpeas', '2 tins', 2], ['Olive oil', '1', 2], ['Rolled oats', '1 kg', 2, 1], ['Washing-up liquid', '1', 3], ['Candles', '2', 3]].forEach(([n, q, c, x]) => rec('groc', { n, q, cat: ['Produce', 'Dairy', 'Pantry', 'Other'][c], done: !!x }));
  const m = {};
  [['Oats & banana', 'Chickpea salad', 'Dal, rice & greens'], ['Yoghurt bowl', 'Leftover dal wrap', 'Veggie stir-fry'], ['Smoothie', 'Paneer wrap', 'Tomato soup & toast'], ['Oats & berries', 'Quinoa bowl', 'Pasta primavera'], ['Eggs on toast', 'Lentil soup', 'Dinner out'], ['Pancakes', 'Market salad', 'Homemade pizza'], ['Avocado toast', 'Brunch at home', 'Khichdi']].forEach((r, i) => r.forEach((v, j) => { m[i + '-' + j] = v; }));
  out.push({ id: 'meal-' + mon, k: 'meal', m });

  [['Ideas for the balcony', 'Fairy lights along the railing\nTwo folding chairs, one small table\nHerbs: basil, mint, coriander\n\nCheck the weekend market for terracotta pots.'], ['Weekly reflection', 'What went well: finished the first concepts early and kept evenings free.\n\nWhat to change: fewer calls before lunch.'], ['Gift ideas', 'Mum: linen scarf, a framed family photo\nSam: pour-over coffee set\nRiya: a plant for the new flat']].forEach(([n, x], i) => rec('note', { n, x, at: Date.now() - i * 864e5 }));

  const month = today.slice(0, 8), dom = +today.slice(8);
  [['Yoga class pack', 2200, 'Health', 24], ['Farmers’ market', 860, 'Food', 22], ['Cab to client', 410, 'Transport', 20], ['Desk lamp', 1499, 'Home', 18], ['Cinema tickets', 720, 'Fun', 15], ['Dinner with Sam', 1650, 'Food', 13], ['Linen shirt', 1899, 'Shopping', 10], ['Pharmacy', 680, 'Health', 8], ['Metro card top-up', 500, 'Transport', 5], ['Weekly groceries', 2450, 'Food', 3]].forEach(([n, a, cat, day]) => rec('exp', { n, a, cat, d: month + String(Math.min(day, dom)).padStart(2, '0') }));
  [['Rent', 22000, 3], ['Electricity', 1840, 8], ['Internet', 999, 12], ['Music subscription', 119, 18], ['Gym membership', 1500, 25], ['Phone plan', 599, 28]].forEach(([n, a, day]) => rec('bill', { n, a, day, paid: day <= dom ? { [today.slice(0, 7)]: 1 } : {} }));

  const goal = (n, days, c, ms, done, p) => rec('goal', { n, d: h.add(today, days), c, p, ms: ms.map((n, i) => ({ id: 'm' + i, n, done: i < done })) });
  goal('Run a 10K', 96, '#8da585', ['Run 3 km without stopping', 'Run 5 km', 'Run 7 km', 'Finish a 10K race'], 3, 75);
  goal('Launch my portfolio site', 45, '#d98e4a', ['Choose five projects', 'Write case studies', 'Design pages', 'Publish'], 2, 50);
  goal('Read 24 books', 180, '#f0b893', ['6 books', '12 books', '18 books', '24 books'], 1, 25);
  goal('Build a six-month safety fund', 240, '#e58872', ['Open a savings account', 'One month saved', 'Three months saved', 'Six months saved', 'Set up auto-transfer'], 3, 60);

  [['A slow week by the sea', '🌊', 'h', 0], ['Focus. Discipline. Consistency.', '', 'w', 0, 1], ['A home full of plants', '🌿', '', 1], ['Strong and rested', '🏃‍♀️', '', 2], ['More books, less scrolling', '📚', '', 3], ['I have time for what matters.', '', '', 0, 1], ['Unhurried mornings', '☕️', 'w', 4], ['Work I am proud of', '✨', 'w', 5]].forEach(([n, e, size, bg, words]) => rec('vision', { n, e, size, bg, words: !!words }));
  return out;
}
