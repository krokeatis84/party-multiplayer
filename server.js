// Απλός server: σερβίρει τη σελίδα και διαχειρίζεται τα δωμάτια μέσω WebSocket.
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');

const DEFAULT_MS = 15000, REVEAL_MS = 5000;
const svg = (vb, body) => `<svg viewBox="${vb}" class="svgpic" role="img" aria-label="εικόνα">${body}</svg>`;
const CATEGORIES = {
  general: { name: 'Γενικές γνώσεις', qs: [
  { text: 'Ποια είναι η πρωτεύουσα της Αυστραλίας;', opts: ['Σίδνεϊ', 'Καμπέρα', 'Μελβούρνη', 'Περθ'], ok: 1 },
  { text: 'Ποιος πλανήτης λέγεται «κόκκινος πλανήτης»;', opts: ['Άρης', 'Δίας', 'Κρόνος', 'Αφροδίτη'], ok: 0 },
  { text: 'Ποιο είναι το ψηλότερο βουνό της Ελλάδας;', opts: ['Όλυμπος', 'Ταΰγετος', 'Παρνασσός', 'Ψηλορείτης'], ok: 0 },
  { text: 'Ποιος ζωγράφισε τη Μόνα Λίζα;', opts: ['Μιχαήλ Άγγελος', 'Ραφαήλ', 'Λεονάρντο ντα Βίντσι', 'Βαν Γκογκ'], ok: 2 },
  { text: 'Πόσες πλευρές έχει ένα εξάγωνο;', opts: ['5', '6', '7', '8'], ok: 1 },
  { text: 'Ποιο είναι το μεγαλύτερο νησί της Ελλάδας;', opts: ['Κρήτη', 'Εύβοια', 'Λέσβος', 'Ρόδος'], ok: 0 },
  { text: 'Ποιος είναι ο χημικός τύπος του νερού;', opts: ['CO2', 'H2O', 'O2', 'NaCl'], ok: 1 },
  { text: 'Σε ποια χώρα βρίσκεται ο Πύργος του Άιφελ;', opts: ['Ιταλία', 'Γαλλία', 'Ισπανία', 'Γερμανία'], ok: 1 },
  { text: 'Ποιο είναι το μεγαλύτερο ζώο του κόσμου;', opts: ['Ελέφαντας', 'Καρχαρίας', 'Γαλάζια φάλαινα', 'Καμηλοπάρδαλη'], ok: 2 },
  { text: 'Πότε έγιναν οι πρώτοι σύγχρονοι Ολυμπιακοί Αγώνες στην Αθήνα;', opts: ['1886', '1896', '1904', '1912'], ok: 1 },
  ] },
  science: { name: 'Φυσικές επιστήμες', qs: [
    { text: 'Ποιο αέριο χρειαζόμαστε για να αναπνέουμε;', opts: ['Άζωτο', 'Οξυγόνο', 'Υδρογόνο', 'Ήλιο'], ok: 1 },
    { text: 'Πόσους πλανήτες έχει το ηλιακό μας σύστημα;', opts: ['7', '8', '9', '10'], ok: 1 },
    { text: 'Ποιο είναι το σκληρότερο φυσικό υλικό;', opts: ['Χρυσός', 'Σίδηρος', 'Διαμάντι', 'Χαλαζίας'], ok: 2 },
    { text: 'Ποιο όργανο του σώματος αντλεί το αίμα;', opts: ['Πνεύμονες', 'Καρδιά', 'Ήπαρ', 'Νεφροί'], ok: 1 },
    { text: 'Σε πόσους βαθμούς Κελσίου βράζει το νερό (σε κανονική πίεση);', opts: ['50', '90', '100', '120'], ok: 2 },
    { text: 'Ποιος διατύπωσε τη θεωρία της σχετικότητας;', opts: ['Νεύτων', 'Αϊνστάιν', 'Γαλιλαίος', 'Δαρβίνος'], ok: 1 },
    { text: 'Ποιο είναι το χημικό σύμβολο του χρυσού;', opts: ['Ag', 'Au', 'Gd', 'Go'], ok: 1 },
    { text: 'Πώς λέγεται η διαδικασία με την οποία τα φυτά παράγουν τροφή από το φως;', opts: ['Φωτοσύνθεση', 'Αναπνοή', 'Πέψη', 'Ζύμωση'], ok: 0 },
    { text: 'Ποιος πλανήτης έχει τους πιο εμφανείς δακτυλίους;', opts: ['Άρης', 'Κρόνος', 'Ερμής', 'Ποσειδώνας'], ok: 1 },
    { text: 'Πόσα οστά έχει περίπου το σώμα ενός ενήλικα;', opts: ['106', '206', '306', '406'], ok: 1 },
    { text: 'Ποια είναι η μονάδα μέτρησης της δύναμης στο SI;', opts: ['Τζάουλ', 'Νιούτον', 'Βατ', 'Πασκάλ'], ok: 1 },
    { text: 'Ποιο είναι το πιο άφθονο αέριο στην ατμόσφαιρα της Γης;', opts: ['Οξυγόνο', 'Άζωτο', 'Διοξείδιο του άνθρακα', 'Αργό'], ok: 1 },
  ] },
  music: { name: 'Μουσική', qs: [
    { text: 'Πόσες χορδές έχει μια κλασική κιθάρα;', opts: ['4', '5', '6', '8'], ok: 2 },
    { text: 'Ποιος συνθέτης έγραψε τις «Τέσσερις Εποχές»;', opts: ['Βιβάλντι', 'Μπαχ', 'Μότσαρτ', 'Βέρντι'], ok: 0 },
    { text: 'Ποιος συνέθεσε τη μουσική της ταινίας «Ζορμπάς»;', opts: ['Μάνος Χατζιδάκις', 'Μίκης Θεοδωράκης', 'Βασίλης Τσιτσάνης', 'Μάνος Λοΐζος'], ok: 1 },
    { text: 'Ποιο συγκρότημα τραγούδησε το «Bohemian Rhapsody»;', opts: ['The Beatles', 'Queen', 'Led Zeppelin', 'Pink Floyd'], ok: 1 },
    { text: 'Σε ποια πόλη σχηματίστηκαν οι Beatles;', opts: ['Λονδίνο', 'Μάντσεστερ', 'Λίβερπουλ', 'Δουβλίνο'], ok: 2 },
    { text: 'Σε ποια κατηγορία οργάνων ανήκει το μπουζούκι;', opts: ['Έγχορδα', 'Πνευστά', 'Κρουστά', 'Πληκτροφόρα'], ok: 0 },
    { text: 'Ποιος αποκαλείται «βασιλιάς της ποπ»;', opts: ['Έλβις Πρίσλεϊ', 'Μάικλ Τζάκσον', 'Πρινς', 'Έλτον Τζον'], ok: 1 },
    { text: 'Πόσες διαφορετικές νότες έχει η κλίμακα «ντο, ρε, μι…» πριν ξαναρχίσει από το ντο;', opts: ['5', '6', '7', '8'], ok: 2 },
    { text: 'Ποιος συνέθεσε τη μουσική του Εθνικού Ύμνου της Ελλάδας;', opts: ['Μανώλης Καλομοίρης', 'Νικόλαος Μάντζαρος', 'Μάνος Χατζιδάκις', 'Παύλος Καρρέρ'], ok: 1 },
    { text: 'Ποια τραγουδίστρια ερμήνευσε το «Like a Virgin»;', opts: ['Μαντόνα', 'Σερ', 'Σίντι Λόπερ', 'Γουίτνεϊ Χιούστον'], ok: 0 },
    { text: 'Ποιο όργανο έχει κανονικά 88 πλήκτρα;', opts: ['Πιάνο', 'Βιολί', 'Φλογέρα', 'Τρομπέτα'], ok: 0 },
    { text: 'Σε ποια χώρα γεννήθηκε ο Μότσαρτ;', opts: ['Γερμανία', 'Αυστρία', 'Ιταλία', 'Ουγγαρία'], ok: 1 },
  ] },
  kids: { name: '🧒 Μικροί (χωρίς διάβασμα)', kids: true, rounds: 8, ms: 25000, qs: [
    { text: 'Ποιο ζώο κάνει μουουου;', opts: ['🐶', '🐱', '🐮', '🐑'], ok: 2 },
    { text: 'Ποιο ζώο κάνει γαβ γαβ;', opts: ['🐱', '🐶', '🐮', '🐸'], ok: 1 },
    { text: 'Ποιο ζώο κάνει νιάου;', opts: ['🐱', '🐶', '🐮', '🐑'], ok: 0 },
    { text: 'Ποιο ζώο έχει πολύ μεγάλη μύτη, την προβοσκίδα;', opts: ['🐇', '🐘', '🐟', '🐦'], ok: 1 },
    { text: 'Ποιο φρούτο είναι κίτρινο;', opts: ['🍓', '🍏', '🍌', '🍉'], ok: 2 },
    { text: 'Ποιο φρούτο είναι κόκκινο;', opts: ['🍌', '🍓', '🍋', '🍏'], ok: 1 },
    { text: 'Ποιο ζώο ζει μέσα στο νερό;', opts: ['🐱', '🐶', '🐟', '🐴'], ok: 2 },
    { text: 'Ποιο ζώο μπορεί να πετάξει;', opts: ['🐢', '🐷', '🐦', '🐮'], ok: 2 },
    { text: 'Ποιο από αυτά είναι ο ήλιος;', opts: ['☀️', '🌙', '☁️', '🌈'], ok: 0 },
    { text: 'Ποιο βλέπουμε στον ουρανό το βράδυ;', opts: ['🚗', '☀️', '🌙', '🐟'], ok: 2 },
    { text: 'Πόσα μήλα βλέπεις;', pic: '🍎🍎🍎', opts: ['1', '2', '3', '4'], ok: 2 },
    { text: 'Πόσα αστέρια βλέπεις;', pic: '⭐⭐', opts: ['1', '2', '3', '4'], ok: 1 },
    { text: 'Ποιο πάει πάνω στο νερό;', opts: ['🚗', '✈️', '🚢', '🚲'], ok: 2 },
    { text: 'Ποιο χρώμα έχει το γρασίδι;', opts: ['🟥', '🟦', '🟩', '🟨'], ok: 2 },
  ] },
  visual: { name: '👁️ Οπτικά κουίζ', qs: [
    { text: 'Ποιο σχήμα βλέπεις;', svg: svg('0 0 120 120', '<polygon points="60,10 110,100 10,100" fill="#ee4266"/>'), opts: ['Κύκλος', 'Τρίγωνο', 'Τετράγωνο', 'Ρόμβος'], ok: 1 },
    { text: 'Πόσες πλευρές έχει αυτό το σχήμα;', svg: svg('0 0 120 120', '<polygon points="60,8 105,34 105,86 60,112 15,86 15,34" fill="#3bceac"/>'), opts: ['5', '6', '7', '8'], ok: 1 },
    { text: 'Τι χρώμα είναι το σχήμα;', svg: svg('0 0 120 120', '<rect x="10" y="10" width="100" height="100" rx="14" fill="#7b2cbf"/>'), opts: ['Μωβ', 'Πορτοκαλί', 'Ροζ', 'Καφέ'], ok: 0 },
    { text: 'Τι ώρα δείχνει το ρολόι;', svg: svg('0 0 120 120', '<circle cx="60" cy="60" r="54" fill="#fff" stroke="#ffd23f" stroke-width="5"/><g font-size="14" font-family="Verdana" text-anchor="middle" fill="#14213d"><text x="60" y="24">12</text><text x="100" y="65">3</text><text x="60" y="106">6</text><text x="20" y="65">9</text></g><line x1="60" y1="60" x2="60" y2="30" stroke="#14213d" stroke-width="4" stroke-linecap="round"/><line x1="60" y1="60" x2="84" y2="60" stroke="#ee4266" stroke-width="6" stroke-linecap="round"/>'), opts: ['12:00', '3:00', '6:00', '9:00'], ok: 1 },
    { text: 'Ποια χώρα έχει αυτή τη σημαία;', svg: svg('0 0 27 18', '<rect width="27" height="18" fill="#0d5eaf"/><rect y="2" width="27" height="2" fill="#fff"/><rect y="6" width="27" height="2" fill="#fff"/><rect y="10" width="27" height="2" fill="#fff"/><rect y="14" width="27" height="2" fill="#fff"/><rect width="10" height="10" fill="#0d5eaf"/><rect x="4" width="2" height="10" fill="#fff"/><rect y="4" width="10" height="2" fill="#fff"/>'), opts: ['Ελλάδα', 'Κύπρος', 'Φινλανδία', 'Ισραήλ'], ok: 0 },
    { text: 'Ποια χώρα έχει αυτή τη σημαία;', svg: svg('0 0 30 20', '<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>'), opts: ['Κίνα', 'Ιαπωνία', 'Νότια Κορέα', 'Ινδία'], ok: 1 },
    { text: 'Ποια χώρα έχει αυτή τη σημαία;', svg: svg('0 0 30 20', '<rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce2b37"/>'), opts: ['Ιρλανδία', 'Ουγγαρία', 'Γαλλία', 'Ιταλία'], ok: 3 },
    { text: 'Ποια θέση έχει το διαφορετικό;', pic: '🍎🍎🍌🍎', opts: ['Πρώτη', 'Δεύτερη', 'Τρίτη', 'Τέταρτη'], ok: 2 },
    { text: 'Πόσα ψάρια βλέπεις;', pic: '🐟🐟🐟🐟🐟', opts: ['3', '4', '5', '6'], ok: 2 },
    { text: 'Ποιο συνεχίζει τη σειρά;', pic: '🔴🔵🔴🔵🔴❓', opts: ['🔴', '🔵', '🟢', '🟡'], ok: 1 },
    { text: 'Τι χρώμα βγαίνει αν ανακατέψουμε μπλε και κίτρινο;', pic: '🟦 + 🟨 = ❓', opts: ['Πορτοκαλί', 'Μωβ', 'Πράσινο', 'Καφέ'], ok: 2 },
    { text: 'Ποιο ζώο της θάλασσας είναι αυτό;', pic: '🐙', opts: ['Καλαμάρι', 'Χταπόδι', 'Μέδουσα', 'Αστερίας'], ok: 1 },
    { text: 'Ποιο ζώο είναι αυτό;', pic: '🦒', opts: ['Καμηλοπάρδαλη', 'Ζέβρα', 'Λάμα', 'Άλογο'], ok: 0 },
  ] },
  hangman: { name: '🔤 Κρεμάλα', type: 'hangman', rounds: 8, ms: 30000, words: [
    'ΜΗΛΟ', 'ΣΠΙΤΙ', 'ΓΑΤΑ', 'ΣΚΥΛΟΣ', 'ΗΛΙΟΣ', 'ΝΕΡΟ', 'ΨΑΡΙ', 'ΜΠΑΛΑ',
    'ΔΕΝΤΡΟ', 'ΠΟΡΤΑ', 'ΒΙΒΛΙΟ', 'ΣΧΟΛΕΙΟ', 'ΠΑΓΩΤΟ', 'ΚΑΡΟΤΟ', 'ΛΟΥΛΟΥΔΙ',
    'ΠΟΔΗΛΑΤΟ', 'ΘΑΛΑΣΣΑ', 'ΟΥΡΑΝΟΣ', 'ΚΑΡΕΚΛΑ', 'ΤΡΑΠΕΖΙ'
  ] },
};
const ROUNDS = 10;
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);


const server = http.createServer((req, res) => {
  const htmlPath = fs.existsSync(path.join(__dirname, 'public', 'index.html'))
    ? path.join(__dirname, 'public', 'index.html')
    : path.join(__dirname, 'index.html');
  fs.readFile(htmlPath, (err, data) => {
    if (err) { res.writeHead(500); return res.end('Σφάλμα'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });
});
const wss = new WebSocketServer({ server });
const rooms = {};

const send = (ws, o) => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));
const newCode = () => { let c; do { c = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms[c]); return c; };

function push(room) {
  const list = [...room.players.values()];
  const ranked = [...list].sort((a, b) => b.score - a.score);
  const q = room.qs[room.q];
  const isHangman = room.gameType === 'hangman';
  const ms = ['question', 'hangman'].includes(room.state) ? Math.max(0, room.deadline - Date.now()) : 0;
  const pub = q && { text: q.text, opts: q.opts, pic: q.pic, svg: q.svg };
  const hangman = isHangman ? {
    mask: room.word.split('').map(ch => room.guessed.has(ch) ? ch : '_'),
    guessed: [...room.guessed], wrong: room.wrong, maxWrong: 6,
    answer: room.state === 'hangman-reveal' ? room.word : null,
    solved: room.state === 'hangman-reveal' ? !!room.solved : null
  } : null;
  const base = { state: room.state, gameType: room.gameType || 'quiz',
    n: room.q + 1, total: isHangman ? room.words.length : (room.qs.length || ROUNDS), cat: room.cat,
    kids: !!CATEGORIES[room.cat].kids, dur: room.ms,
    cats: Object.entries(CATEGORIES).map(([id, c]) => ({ id, name: c.name })),
    ms, q: pub, hangman, correct: room.state === 'reveal' ? q?.ok : null };
  const displayMessage = { t: 'h', code: room.code, ...base,
    displays: room.displays.size,
    players: ranked.map(p => ({ name: p.name, score: p.score, gain: p.gain, answered: p.ans !== null })) };
  room.displays.forEach(display => send(display, displayMessage));
  list.forEach((p, i) => send(p.ws, { t: 'p', ...base, name: p.name, score: p.score, gain: p.gain,
    leader: p === list[0], answered: p.ans !== null, ok: p.ans === q?.ok,
    rank: ranked.indexOf(p) + 1, feedback: p.feedback || null }));
}
function nextQuestion(room) {
  room.q++;
  if (room.q >= room.qs.length) { room.state = 'end'; return push(room); }
  room.state = 'question';
  room.deadline = Date.now() + room.ms;
  room.players.forEach(p => { p.ans = null; p.gain = 0; });
  room.timer = setTimeout(() => reveal(room), room.ms);
  push(room);
}

function reveal(room) {
  if (room.state !== 'question') return;
  clearTimeout(room.timer);
  room.state = 'reveal';
  const q = room.qs[room.q];
  room.players.forEach(p => {
    p.gain = p.ans === q.ok ? 500 + Math.round(500 * (1 - Math.min(p.time, room.ms) / room.ms)) : 0;
    p.score += p.gain;
  });
  push(room);
  room.timer = setTimeout(() => nextQuestion(room), REVEAL_MS);
}


function nextHangmanWord(room) {
  room.q++;
  if (room.q >= room.words.length) { room.state = 'end'; return push(room); }
  room.state = 'hangman';
  room.word = room.words[room.q];
  room.guessed = new Set();
  room.wrong = 0;
  room.lastGuesser = null;
  room.deadline = Date.now() + room.ms;
  room.players.forEach(p => { p.ans = null; p.gain = 0; p.feedback = null; });
  room.timer = setTimeout(() => finishHangmanWord(room, false), room.ms);
  push(room);
}
function finishHangmanWord(room, solved) {
  if (room.state !== 'hangman') return;
  clearTimeout(room.timer);
  room.state = 'hangman-reveal';
  room.solved = solved;
  if (solved && room.lastGuesser) {
    const p = room.players.get(room.lastGuesser);
    if (p) { p.gain += 300; p.score += 300; }
  }
  push(room);
  room.timer = setTimeout(() => nextHangmanWord(room), REVEAL_MS);
}
function guessHangman(room, id, rawLetter) {
  if (room.state !== 'hangman') return;
  const p = room.players.get(id);
  if (!p) return;
  const letter = String(rawLetter || '').toLocaleUpperCase('el-GR').trim();
  if (!/^[Α-ΩΆΈΉΊΌΎΏ]$/.test(letter) || room.guessed.has(letter)) return;
  room.guessed.add(letter);
  const ok = room.word.includes(letter);
  p.feedbackSeq = (p.feedbackSeq || 0) + 1;
  p.feedback = { id: p.feedbackSeq, ok, letter };
  if (ok) {
    p.gain = 100; p.score += 100; room.lastGuesser = id;
    if ([...room.word].every(ch => room.guessed.has(ch))) return finishHangmanWord(room, true);
  } else {
    p.gain = 0; room.wrong++;
    if (room.wrong >= 6) return finishHangmanWord(room, false);
  }
  push(room);
}

wss.on('connection', ws => {
  let room = null, id = null, isHost = false;
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'host') {
      const code = newCode();
      room = rooms[code] = { code, displays: new Set([ws]), players: new Map(), state: 'lobby', q: -1, cat: 'general', qs: [], ms: DEFAULT_MS, gameType: 'quiz' };
      isHost = true; push(room);
    } else if (m.t === 'display-join') {
      const r = rooms[String(m.code || '').trim()];
      if (!r) return send(ws, { t: 'err', msg: 'Δεν βρέθηκε δωμάτιο με αυτόν τον κωδικό.' });
      room = r; isHost = true; r.displays.add(ws); push(r);
    } else if (m.t === 'join') {
      const r = rooms[String(m.code).trim()];
      const name = String(m.name || '').trim().slice(0, 16);
      if (!r) return send(ws, { t: 'err', msg: 'Δεν βρέθηκε δωμάτιο με αυτόν τον κωδικό.' });
      if (!name) return send(ws, { t: 'err', msg: 'Γράψε ένα όνομα.' });
      if (r.state !== 'lobby') return send(ws, { t: 'err', msg: 'Το παιχνίδι έχει ήδη ξεκινήσει.' });
      if (r.players.size >= 12) return send(ws, { t: 'err', msg: 'Το δωμάτιο είναι γεμάτο.' });
      room = r; id = Symbol();
      r.players.set(id, { ws, name, score: 0, gain: 0, ans: null, time: 0, feedback: null, feedbackSeq: 0 });
      push(r);
    } else if (m.t === 'start' && room && !isHost) {
      const first = room.players.keys().next().value;
      if (id !== first || !['lobby', 'end'].includes(room.state)) return;
      const cat = CATEGORIES[room.cat]; room.ms = cat.ms || DEFAULT_MS;
      room.gameType = cat.type || 'quiz';
      room.qs = cat.qs ? shuffle(cat.qs).slice(0, cat.rounds || ROUNDS) : [];
      room.words = cat.words ? shuffle(cat.words).slice(0, cat.rounds || 8) : [];
      room.q = -1; room.players.forEach(p => { p.score = 0; p.gain = 0; p.feedback = null; });
      if (room.gameType === 'hangman') nextHangmanWord(room); else nextQuestion(room);
    } else if (m.t === 'cat' && room && !isHost) {
      const first = room.players.keys().next().value;
      if (id === first && ['lobby', 'end'].includes(room.state) && CATEGORIES[m.id]) { room.cat = m.id; push(room); }
    } else if (m.t === 'guess-letter' && room && !isHost) {
      guessHangman(room, id, m.letter);
    } else if (m.t === 'answer' && room && !isHost && room.state === 'question') {
      const p = room.players.get(id);
      if (!p || p.ans !== null || ![0, 1, 2, 3].includes(m.i)) return;
      p.ans = m.i; p.time = room.ms - (room.deadline - Date.now());
      p.feedbackSeq = (p.feedbackSeq || 0) + 1;
      p.feedback = { id: p.feedbackSeq, ok: p.ans === room.qs[room.q].ok };
      if ([...room.players.values()].every(x => x.ans !== null)) reveal(room); else push(room);
    }
  });
  ws.on('close', () => {
    if (!room) return;
    if (isHost) { room.displays.delete(ws); }
    else { room.players.delete(id); if (room.players.size === 0 && room.state !== 'lobby') { clearTimeout(room.timer); room.state = 'lobby'; room.q = -1; } push(room); }
  });
});

server.listen(process.env.PORT || 3000, () => console.log('Έτοιμο στο http://localhost:' + (process.env.PORT || 3000)));
