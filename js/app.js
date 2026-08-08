// ===========================
// LocalStorage Keys
// ===========================
const STORAGE_KEY = 'expenses_data';
const THEME_KEY   = 'theme_preference';
const BUDGET_KEY  = 'budget_amount';

// ===========================
// Application State
// ===========================
let transactions  = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let budget        = parseFloat(localStorage.getItem(BUDGET_KEY)) || 0;
let chartInstance = null;

// Simpan nilai saldo terakhir agar counting animation tahu dari mana mulai
let lastDisplayedBalance = null;

// ===========================
// DOM Elements
// ===========================
const transactionForm      = document.getElementById('transactionForm');
const itemNameInput        = document.getElementById('itemName');
const amountInput          = document.getElementById('amount');
const categorySelect       = document.getElementById('category');
const customCategoryGroup  = document.getElementById('customCategoryGroup');
const customCategoryInput  = document.getElementById('customCategory');
const totalBalanceEl       = document.getElementById('totalBalance');
const balanceDetailEl      = document.getElementById('balanceDetail');
const transactionListEl    = document.getElementById('transactionList');
const sortBySelect         = document.getElementById('sortBy');
const themeToggleBtn       = document.getElementById('themeToggle');
const budgetInput          = document.getElementById('budgetInput');
const setBudgetBtn         = document.getElementById('setBudgetBtn');
const budgetStatusEl       = document.getElementById('budgetStatus');

// ===========================
// Initialize App
// ===========================
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  if (budget > 0) {
    budgetInput.value      = budget;
    budgetStatusEl.textContent = `Anggaran aktif: Rp${budget.toLocaleString('id-ID')}`;
  }
  renderUI();
});

// ===========================
// Set Budget Handler
// ===========================
setBudgetBtn.addEventListener('click', () => {
  const val = parseFloat(budgetInput.value);
  if (isNaN(val) || val <= 0) {
    budgetStatusEl.textContent = '⚠️ Masukkan nominal anggaran yang valid.';
    return;
  }
  budget = val;
  localStorage.setItem(BUDGET_KEY, budget);
  budgetStatusEl.textContent = `✅ Anggaran disimpan: Rp${budget.toLocaleString('id-ID')}`;
  renderUI();
});

// ===========================
// Category Select Handler
// ===========================
categorySelect.addEventListener('change', (e) => {
  if (e.target.value === 'custom') {
    customCategoryGroup.classList.remove('hidden');
    customCategoryInput.required = true;
  } else {
    customCategoryGroup.classList.add('hidden');
    customCategoryInput.required = false;
  }
});

// ===========================
// Form Submit Handler
// ===========================
transactionForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const name   = itemNameInput.value.trim();
  const amount = parseFloat(amountInput.value);
  let category = categorySelect.value;

  if (category === 'custom') {
    category = customCategoryInput.value.trim();
    if (!category) return;

    const exists = Array.from(categorySelect.options).some(opt => opt.value === category);
    if (!exists) {
      const newOption = new Option(category, category);
      categorySelect.add(newOption, categorySelect.options[categorySelect.options.length - 1]);
    }
  }

  if (!name || isNaN(amount) || amount <= 0) {
    alert('Harap isi semua kolom dengan benar.');
    return;
  }

  const newTransaction = {
    id: Date.now(),
    name,
    amount,
    category,
    date: new Date().toISOString(),
    isNew: true   // Tandai sebagai item baru untuk animasi slide-in
  };

  transactions.push(newTransaction);
  saveAndRender();

  transactionForm.reset();
  customCategoryGroup.classList.add('hidden');
  categorySelect.value = 'Makanan';
});

// ===========================
// Save to LocalStorage & Render
// ===========================
function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  renderUI();
}

// ===========================
// Render All UI Elements
// ===========================
function renderUI() {
  renderBalance();
  renderList();
  renderChart();
}

// ===========================
// Counting Animation Helper
// Animasikan angka dari `from` ke `to` dalam `duration` ms
// ===========================
function animateCount(element, from, to, duration = 600) {
  const startTime  = performance.now();
  const isWarning  = to <= 0 && budget > 0;

  function tick(currentTime) {
    const elapsed  = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // Easing: ease-out cubic
    const eased    = 1 - Math.pow(1 - progress, 3);
    const current  = Math.round(from + (to - from) * eased);

    element.textContent = `Rp${current.toLocaleString('id-ID')}`;

    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      // Pastikan nilai akhir tepat
      element.textContent = `Rp${to.toLocaleString('id-ID')}`;
      // Terapkan/hapus class warning di akhir animasi
      if (isWarning) {
        element.classList.add('warning');
      } else {
        element.classList.remove('warning');
      }
    }
  }

  requestAnimationFrame(tick);
}

// ===========================
// Render Sisa Saldo
// ===========================
function renderBalance() {
  const totalSpent = transactions.reduce((acc, curr) => acc + curr.amount, 0);
  const remaining  = budget - totalSpent;

  // Jalankan counting animation dari nilai terakhir ke nilai baru
  const from = lastDisplayedBalance !== null ? lastDisplayedBalance : remaining;
  lastDisplayedBalance = remaining;

  animateCount(totalBalanceEl, from, remaining, 700);

  // Update class warning segera (sebelum animasi selesai) agar tidak berkedip di akhir
  if (remaining <= 0 && budget > 0) {
    totalBalanceEl.classList.add('warning');
  } else {
    totalBalanceEl.classList.remove('warning');
  }

  balanceDetailEl.innerHTML =
    `Total Pengeluaran: <strong>Rp${totalSpent.toLocaleString('id-ID')}</strong>` +
    ` &nbsp;|&nbsp; Modal: <strong>Rp${budget.toLocaleString('id-ID')}</strong>`;
}

// ===========================
// Render Daftar Transaksi
// ===========================
function renderList() {
  transactionListEl.innerHTML = '';

  let sorted      = [...transactions];
  const sortBy    = sortBySelect.value;

  if (sortBy === 'highest') {
    sorted.sort((a, b) => b.amount - a.amount);
  } else if (sortBy === 'lowest') {
    sorted.sort((a, b) => a.amount - b.amount);
  } else {
    sorted.sort((a, b) => b.id - a.id); // Terbaru
  }

  if (sorted.length === 0) {
    transactionListEl.innerHTML =
      '<p style="text-align:center; color: var(--text-muted); padding:20px;">Belum ada transaksi.</p>';
    return;
  }

  sorted.forEach((item, index) => {
    const div = document.createElement('div');
    div.className = 'transaction-item';

    // Tambahkan class new-item untuk animasi slide-in pada item terbaru
    if (item.isNew) {
      div.classList.add('new-item');
      // Hapus flag isNew setelah animasi agar tidak muncul lagi saat sort ulang
      item.isNew = false;
      // Delay animasi agar item berurutan masuk satu per satu (opsional untuk item pertama)
      div.style.animationDelay = '0s';
    }

    div.innerHTML = `
      <div class="item-info">
        <h4>${escapeHTML(item.name)}</h4>
        <div class="amount">Rp${item.amount.toLocaleString('id-ID')}</div>
        <span class="item-badge" data-category="${escapeHTML(item.category)}">${escapeHTML(item.category)}</span>
      </div>
      <button class="btn-delete" onclick="deleteTransaction(${item.id})">Hapus</button>
    `;
    transactionListEl.appendChild(div);
  });

  // Simpan kembali agar flag isNew=false tersimpan
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

// ===========================
// Hapus Transaksi
// ===========================
window.deleteTransaction = function(id) {
  transactions = transactions.filter(item => item.id !== id);
  saveAndRender();
};

// Sort Event Listener
sortBySelect.addEventListener('change', renderList);

// ===========================
// Render Chart.js
// ===========================
function renderChart() {
  const ctx = document.getElementById('spendingChart').getContext('2d');

  const categoryTotals = {};
  transactions.forEach(t => {
    categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
  });

  const labels = Object.keys(categoryTotals);
  const data   = Object.values(categoryTotals);

  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: labels.length ? labels : ['Tidak Ada Data'],
      datasets: [{
        data: data.length ? data : [1],
        backgroundColor: labels.length
          ? ['#10b981', '#8b5cf6', '#f43f5e', '#f59e0b', '#0ea5e9', '#ec4899']
          : ['#e2e8f0']
      }]
    },
    options: {
      responsive: true,
      animation: { duration: 600, easing: 'easeInOutQuart' },
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: getComputedStyle(document.body).getPropertyValue('--text-color'),
            padding: 16,
            font: { size: 13 }
          }
        }
      }
    }
  });
}

// ===========================
// Toggle Tema (Mode Gelap/Terang)
// ===========================
themeToggleBtn.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const targetTheme  = currentTheme === 'dark' ? 'light' : 'dark';
  setTheme(targetTheme);
});

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  themeToggleBtn.textContent = theme === 'dark' ? '☀️ Mode Terang' : '🌙 Mode Gelap';
  if (chartInstance) renderChart();
}

function initTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
  setTheme(savedTheme);
}

// ===========================
// Helper: Escape HTML (cegah XSS)
// ===========================
function escapeHTML(str) {
  return str.replace(/[&<>'"]/g,
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}
