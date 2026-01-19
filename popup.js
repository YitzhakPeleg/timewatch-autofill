// Calculate target month based on today's date
function getTargetMonth() {
  const today = new Date();
  const day = today.getDate();
  const month = today.getMonth(); // 0-indexed
  const year = today.getFullYear();

  // If we're on the 1st-20th, target the previous TimeWatch month
  if (day <= 20) {
    if (month === 0) {
      return { month: 12, year: year - 1 };
    }
    return { month: month, year: year };
  }

  // Otherwise target current TimeWatch month
  return { month: month + 1, year: year };
}

// Calculate date range from period (month spans 19th to 18th of next month)
function getDateRangeFromPeriod(month, year) {
  const startYear = year;
  const startMonth = month;
  const startDay = 19;

  let endYear = year;
  let endMonth = month + 1;
  if (endMonth > 12) {
    endMonth = 1;
    endYear = year + 1;
  }
  const endDay = 18;

  return { startYear, startMonth, startDay, endYear, endMonth, endDay };
}

// Update date range when period changes
function updateDateRange() {
  const periodYear = Number.parseInt(document.getElementById('periodYear').value, 10);
  const periodMonth = Number.parseInt(document.getElementById('periodMonth').value, 10);

  if (periodYear && periodMonth) {
    const range = getDateRangeFromPeriod(periodMonth, periodYear);
    document.getElementById('startYear').value = range.startYear;
    document.getElementById('startMonth').value = range.startMonth;
    document.getElementById('startDay').value = range.startDay;
    document.getElementById('endYear').value = range.endYear;
    document.getElementById('endMonth').value = range.endMonth;
    document.getElementById('endDay').value = range.endDay;
  }
}

// Initialize period display
function initializePeriod() {
  const target = getTargetMonth();

  document.getElementById('periodYear').value = target.year;
  document.getElementById('periodMonth').value = target.month;

  updateDateRange();
}

// Listen for period changes
document.getElementById('periodYear').addEventListener('change', updateDateRange);
document.getElementById('periodMonth').addEventListener('change', updateDateRange);

// Fill button click handler
document.getElementById('fillBtn').addEventListener('click', async () => {
  const btn = document.getElementById('fillBtn');
  const status = document.getElementById('status');

  const companyId = document.getElementById('companyId').value.trim();
  const employeeId = document.getElementById('employeeId').value.trim();

  if (!companyId || !employeeId) {
    status.className = 'error';
    status.textContent = 'נא למלא מספר חברה ומספר עובד';
    return;
  }

  const config = {
    companyId,
    employeeId,
    periodYear: Number.parseInt(document.getElementById('periodYear').value, 10),
    periodMonth: Number.parseInt(document.getElementById('periodMonth').value, 10),
    startYear: Number.parseInt(document.getElementById('startYear').value, 10),
    startMonth: Number.parseInt(document.getElementById('startMonth').value, 10),
    startDay: Number.parseInt(document.getElementById('startDay').value, 10),
    endYear: Number.parseInt(document.getElementById('endYear').value, 10),
    endMonth: Number.parseInt(document.getElementById('endMonth').value, 10),
    endDay: Number.parseInt(document.getElementById('endDay').value, 10),
    entryTime: document.getElementById('entryTime').value,
    exitTime: document.getElementById('exitTime').value,
    addVariance: document.getElementById('addVariance').checked,
    varianceMinutes: Number.parseInt(document.getElementById('varianceMinutes').value, 10)
  };

  // Save settings
  chrome.storage.local.set({ timewatchConfig: config });
  document.getElementById('savedIndicator').textContent = '(נשמר)';

  btn.disabled = true;
  btn.textContent = 'ממלא...';
  status.className = 'info';
  status.textContent = 'מתחיל...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.url?.includes('c.timewatch.co.il')) {
      status.className = 'error';
      status.textContent = 'נא לפתוח את אתר TimeWatch קודם';
      btn.disabled = false;
      btn.textContent = 'מלא נוכחות';
      return;
    }

    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'autoFill',
      config
    });

    if (response.success) {
      status.className = 'success';
      status.textContent = response.message || `הושלם! מולאו ${response.filledDays} ימים`;
    } else {
      status.className = 'error';
      status.textContent = response.error || 'שגיאה במילוי';
    }
  } catch (err) {
    status.className = 'error';
    status.textContent = 'שגיאה: ' + err.message;
  }

  btn.disabled = false;
  btn.textContent = 'מלא נוכחות';
});

// Load saved settings
chrome.storage.local.get(['timewatchConfig'], (result) => {
  if (result.timewatchConfig) {
    const config = result.timewatchConfig;
    if (config.companyId) {
      document.getElementById('companyId').value = config.companyId;
      document.getElementById('savedIndicator').textContent = '(נשמר)';
    }
    if (config.employeeId) {
      document.getElementById('employeeId').value = config.employeeId;
    }
    document.getElementById('entryTime').value = config.entryTime || '09:00';
    document.getElementById('exitTime').value = config.exitTime || '18:00';
    document.getElementById('addVariance').checked = config.addVariance !== false;
    document.getElementById('varianceMinutes').value = config.varianceMinutes || 15;
  }

  // Always initialize period to current target
  initializePeriod();
});

// Try to auto-detect from current tab URL
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const url = tabs[0]?.url || '';
  if (url.includes('c.timewatch.co.il')) {
    const params = new URLSearchParams(url.split('?')[1] || '');
    const empl = params.get('empl_name');
    const team = params.get('teamldr');

    if (empl && !document.getElementById('companyId').value) {
      document.getElementById('companyId').value = empl;
    }
    if (team && !document.getElementById('employeeId').value) {
      document.getElementById('employeeId').value = team;
    }
  }
});
