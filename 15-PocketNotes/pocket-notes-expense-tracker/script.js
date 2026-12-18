const $ = (id) => document.getElementById(id);

const palette = [
  '#d9784d', '#8b9b78', '#e9c66f', '#b88eaa', '#7895a0',
  '#c59c70', '#a9b99b', '#8d8274', '#d6a28e'
];

const icons = {
  'Food & drink': '☕',
  Transport: '↗',
  Shopping: '✳',
  Bills: '▤',
  Health: '✚',
  Fun: '♫',
  Education: '✎',
  Salary: '↙',
  Other: '·'
};

let tx = JSON.parse(localStorage.getItem('pocketNotesTransactions') || '[]');
let type = 'expense';
let filter = 'all';
let offset = 0;
let all = false;

const today = new Date();

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const currentMonth = () => {
  const d = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const money = (n) => 'Rs ' + Math.round(n).toLocaleString('en-PK');

const safe = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&',
    '<': '<',
    '>': '>',
    '"': '"',
    "'": '''
  }[c]));

$('date').value = iso(today);

function update() {
  const m = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const key = currentMonth();
  const label = m.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const list = tx.filter((t) => t.date.startsWith(key));

  const inc = list
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const exp = list
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  $('monthLabel').textContent = label;
  $('spendPeriod').textContent = label;
  $('todayLabel').textContent = today
    .toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })
    .toUpperCase();

  $('balance').textContent = money(inc - exp);
  $('income').textContent = money(inc);
  $('expense').textContent = money(exp);

  drawDonut(list, exp);
  drawBars();
  drawTx();
}

function drawDonut(list, total) {
  const cats = {};
  list
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      cats[t.category] = (cats[t.category] || 0) + t.amount;
    });

  const entries = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  let pos = 0;

  const parts = entries.map(([c, v], i) => {
    const start = pos;
    pos += total ? (v / total) * 100 : 0;
    return `${palette[i % palette.length]} ${start}% ${pos}%`;
  });

  $('donut').style.background = parts.length
    ? `conic-gradient(${parts.join(',')})`
    : 'conic-gradient(#e9e3d7 0 100%)';

  $('donutTotal').textContent =
    total >= 1e6
      ? (total / 1e6).toFixed(1) + 'm'
      : total >= 1000
      ? (total / 1000).toFixed(1) + 'k'
      : String(Math.round(total));

  $('legend').innerHTML = entries.length
    ? entries
        .slice(0, 5)
        .map(([c, v]) => {
          const idx = entries.findIndex((x) => x[0] === c);
          const color = palette[idx % palette.length];
          const pct = Math.round((v / total) * 100);
          return `<div class="legend-row"><i class="legend-swatch" style="background:${color}"></i>${safe(c)}<strong>${pct}%</strong></div>`;
        })
        .join('')
    : '<div class="empty-note">Add an expense to see your categories.</div>';
}

function drawBars() {
  const days = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const rows = tx.filter((t) => t.date === iso(d));

    days.push({
      day: d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2),
      in: rows.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0),
      out: rows.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0)
    });
  }

  const max = Math.max(1, ...days.flatMap((d) => [d.in, d.out]));

  $('weeklyBars').innerHTML = days
    .map((d) => {
      const inHeight = Math.max(3, (d.in / max) * 94);
      const outHeight = Math.max(3, (d.out / max) * 94);
      return `<div class="day-col"><div class="bar-pair"><i class="bar income" style="height:${inHeight}px"></i><i class="bar expense" style="height:${outHeight}px"></i></div><small>${d.day}</small></div>`;
    })
    .join('');
}

function drawTx() {
  let rows = tx
    .filter((t) => t.date.startsWith(currentMonth()) && (filter === 'all' || t.type === filter))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  if (!all) rows = rows.slice(0, 5);

  if (!rows.length) {
    $('transactionList').innerHTML =
      '<div class="empty-state"><div class="empty-illustration">✳</div><b>Your page is still blank.</b><p>Add your first transaction and watch your money story take shape.</p><button class="text-btn" id="emptyAdd">＋ Add your first one</button></div>';
    $('emptyAdd').onclick = open;
    return;
  }

  $('transactionList').innerHTML = rows
    .map((t) => {
      const dateText = new Date(t.date + 'T12:00:00').toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'short'
      });
      const sign = t.type === 'income' ? '+' : '−';
      const amountClass = t.type === 'income' ? 'positive' : 'negative';

      return `<div class="transaction-row"><div class="tx-icon">${icons[t.category] || '·'}</div><div><div class="tx-name">${safe(t.description)}</div><div class="tx-meta">${safe(t.category)} · ${dateText}</div>${t.note ? `<div class="tx-note">${safe(t.note)}</div>` : ''}</div><div class="tx-amount ${amountClass}">${sign}${money(t.amount)}</div></div>`;
    })
    .join('');
}

function open() {
  $('modalBackdrop').classList.add('open');
  setTimeout(() => $('description').focus(), 30);
}

function close() {
  $('modalBackdrop').classList.remove('open');
}

$('openModal').onclick = open;
$('closeModal').onclick = close;
$('modalBackdrop').onclick = (e) => {
  if (e.target === $('modalBackdrop')) close();
};

document.onkeydown = (e) => {
  if (e.key === 'Escape') close();
};

document.querySelectorAll('.type-btn').forEach((btn) => {
  btn.onclick = () => {
    type = btn.dataset.type;
    document.querySelectorAll('.type-btn').forEach((x) => x.classList.toggle('active', x === btn));
    $('category').value = type === 'income' ? 'Salary' : 'Food & drink';
  };
});

$('transactionForm').onsubmit = (e) => {
  e.preventDefault();
  const amount = Number($('amount').value);
  if (amount <= 0) return;

  tx.push({
    id: Date.now(),
    type,
    description: $('description').value.trim(),
    amount,
    date: $('date').value,
    category: $('category').value,
    note: $('note').value.trim()
  });

  localStorage.setItem('pocketNotesTransactions', JSON.stringify(tx));
  $('transactionForm').reset();
  $('date').value = iso(today);

  type = 'expense';
  document.querySelectorAll('.type-btn').forEach((btn, i) => btn.classList.toggle('active', i === 0));
  $('category').value = 'Food & drink';

  close();
  update();
};

document.querySelectorAll('.filter').forEach((btn) => {
  btn.onclick = () => {
    filter = btn.dataset.filter;
    all = false;
    document.querySelectorAll('.filter').forEach((x) => x.classList.toggle('active', x === btn));
    drawTx();
  };
});

$('viewAll').onclick = () => {
  all = !all;
  $('viewAll').textContent = all ? 'Show less ↗' : 'View all ↗';
  drawTx();
};

$('prevMonth').onclick = () => {
  offset--;
  all = false;
  update();
};

$('nextMonth').onclick = () => {
  if (offset < 0) {
    offset++;
    all = false;
    update();
  }
};

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.nav-item').forEach((x) => x.classList.toggle('active', x === btn));
    if (b.dataset.view === 'transactions') {
      $('transactionSection').scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
});

update();
