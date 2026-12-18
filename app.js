/**
 * Professional Scientific Calculator - Core Engine
 * Supports standard arithmetic, trigonometry, logarithms, power/roots, brackets, history, and complex mathematics.
 */

document.addEventListener('DOMContentLoaded', () => {
  initCalculator();
});

let currentExpression = '';
let calculationHistory = [];
let memoryValue = 0;
let angleMode = 'DEG'; // 'DEG' or 'RAD'

function initCalculator() {
  const display = document.getElementById('calcDisplay');
  const historyList = document.getElementById('calcHistoryList');
  const buttons = document.querySelectorAll('.calc-btn');

  if (!display) return;

  // Load history from localStorage if available
  try {
    const saved = localStorage.getItem('calc_history');
    if (saved) calculationHistory = JSON.parse(saved);
  } catch(e) {}
  renderHistory();

  buttons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const action = btn.dataset.action;
      const value = btn.dataset.value;

      if (action) {
        handleAction(action);
      } else if (value !== undefined) {
        appendValue(value);
      }
    });
  });

  // Keyboard Support
  document.addEventListener('keydown', (e) => {
    if (e.key >= '0' && e.key <= '9' || e.key === '.' || e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/' || e.key === '(' || e.key === ')') {
      appendValue(e.key);
      e.preventDefault();
    } else if (e.key === 'Enter' || e.key === '=') {
      calculateResult();
      e.preventDefault();
    } else if (e.key === 'Backspace') {
      currentExpression = currentExpression.slice(0, -1);
      updateDisplay();
      e.preventDefault();
    } else if (e.key.toLowerCase() === 'c') {
      clearAll();
      e.preventDefault();
    }
  });
}

function appendValue(val) {
  currentExpression += val;
  updateDisplay();
}

function handleAction(action) {
  switch (action) {
    case 'clear':
      clearAll();
      break;
    case 'backspace':
      currentExpression = currentExpression.slice(0, -1);
      updateDisplay();
      break;
    case 'calculate':
      calculateResult();
      break;
    case 'sin':
    case 'cos':
    case 'tan':
    case 'asin':
    case 'acos':
    case 'atan':
    case 'log':
    case 'ln':
    case 'sqrt':
    case 'cbrt':
    case 'factorial':
      applyAdvancedFunction(action);
      break;
    case 'toggle-sign':
      if (currentExpression) {
        if (currentExpression.startsWith('-')) {
          currentExpression = currentExpression.substring(1);
        } else {
          currentExpression = '-' + currentExpression;
        }
        updateDisplay();
      }
      break;
    case 'angle-mode':
      angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
      const btn = document.getElementById('angleModeBtn');
      if (btn) btn.textContent = angleMode;
      break;
    case 'memory-clear':
      memoryValue = 0;
      showNotification('Memory Cleared');
      break;
    case 'memory-recall':
      currentExpression += memoryValue;
      updateDisplay();
      break;
    case 'memory-add':
      try {
        memoryValue += evaluateExpression(currentExpression || '0');
        showNotification('Added to Memory: ' + memoryValue);
      } catch(e) {}
      break;
    case 'memory-subtract':
      try {
        memoryValue -= evaluateExpression(currentExpression || '0');
        showNotification('Subtracted from Memory: ' + memoryValue);
      } catch(e) {}
      break;
    case 'clear-history':
      calculationHistory = [];
      try { localStorage.removeItem('calc_history'); } catch(e){}
      renderHistory();
      break;
    default:
      break;
  }
}

function clearAll() {
  currentExpression = '';
  updateDisplay();
}

function updateDisplay() {
  const display = document.getElementById('calcDisplay');
  if (display) {
    display.value = currentExpression || '0';
    display.scrollLeft = display.scrollWidth;
  }
}

function applyAdvancedFunction(fn) {
  if (!currentExpression) currentExpression = '0';
  currentExpression = `${fn}(${currentExpression})`;
  updateDisplay();
}

function factorial(n) {
  if (n < 0) return NaN;
  if (n === 0 || n === 1) return 1;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function evaluateExpression(exprStr) {
  let parsed = exprStr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\^/g, '**')
    .replace(/π/g, 'Math.PI')
    .replace(/e/g, 'Math.E');

  // Convert trigonometric functions based on angle mode
  const toRad = angleMode === 'DEG' ? '(Math.PI/180)*' : '';
  const fromRad = angleMode === 'DEG' ? '(180/Math.PI)*' : '';

  parsed = parsed.replace(/sin\(([^)]+)\)/g, (match, p1) => `Math.sin(${toRad}(${p1}))`);
  parsed = parsed.replace(/cos\(([^)]+)\)/g, (match, p1) => `Math.cos(${toRad}(${p1}))`);
  parsed = parsed.replace(/tan\(([^)]+)\)/g, (match, p1) => `Math.tan(${toRad}(${p1}))`);
  
  parsed = parsed.replace(/asin\(([^)]+)\)/g, (match, p1) => `${fromRad}Math.asin(${p1})`);
  parsed = parsed.replace(/acos\(([^)]+)\)/g, (match, p1) => `${fromRad}Math.acos(${p1})`);
  parsed = parsed.replace(/atan\(([^)]+)\)/g, (match, p1) => `${fromRad}Math.atan(${p1})`);

  parsed = parsed.replace(/log\(([^)]+)\)/g, (match, p1) => `Math.log10(${p1})`);
  parsed = parsed.replace(/ln\(([^)]+)\)/g, (match, p1) => `Math.log(${p1})`);
  parsed = parsed.replace(/sqrt\(([^)]+)\)/g, (match, p1) => `Math.sqrt(${p1})`);
  parsed = parsed.replace(/cbrt\(([^)]+)\)/g, (match, p1) => `Math.cbrt(${p1})`);
  parsed = parsed.replace(/factorial\(([^)]+)\)/g, (match, p1) => `factorial(${p1})`);

  // Evaluate safely
  const result = Function('factorial', `return (${parsed});`)(factorial);
  return result;
}

function calculateResult() {
  if (!currentExpression) return;
  try {
    const res = evaluateExpression(currentExpression);
    if (isNaN(res) || !isFinite(res)) {
      throw new Error('Invalid calculation');
    }

    const formattedResult = Number(res.toFixed(10)).toString();
    
    // Save to history
    calculationHistory.unshift({
      expression: currentExpression,
      result: formattedResult,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    });
    if (calculationHistory.length > 50) calculationHistory.pop();
    
    try {
      localStorage.setItem('calc_history', JSON.stringify(calculationHistory));
    } catch(e) {}

    renderHistory();
    currentExpression = formattedResult;
    updateDisplay();
  } catch (err) {
    alert('Calculation Error: ' + err.message);
  }
}

function renderHistory() {
  const historyList = document.getElementById('calcHistoryList');
  if (!historyList) return;

  if (calculationHistory.length === 0) {
    historyList.innerHTML = '<div class="text-xs text-gray-400 p-4 text-center">No calculation history yet</div>';
    return;
  }

  historyList.innerHTML = calculationHistory.map((item, idx) => `
    <div class="p-3 bg-slate-800/60 border border-slate-700/50 rounded-xl hover:border-cyan-500/50 transition cursor-pointer" onclick="loadHistoryItem(${idx})">
      <div class="flex justify-between text-[11px] text-gray-400 font-mono mb-1">
        <span>${item.time}</span>
        <span class="text-cyan-400">=&gt;</span>
      </div>
      <div class="text-xs text-gray-300 font-mono truncate mb-0.5">${item.expression}</div>
      <div class="text-sm font-semibold text-white font-mono">${item.result}</div>
    </div>
  `).join('');
}

function loadHistoryItem(index) {
  const item = calculationHistory[index];
  if (item) {
    currentExpression = item.result;
    updateDisplay();
  }
}

function showNotification(msg) {
  const notif = document.createElement('div');
  notif.className = 'fixed bottom-5 right-5 bg-cyan-600 text-white text-xs px-4 py-2 rounded-xl shadow-lg z-50 font-mono transition animate-bounce';
  notif.textContent = msg;
  document.body.appendChild(notif);
  setTimeout(() => notif.remove(), 2000);
}
