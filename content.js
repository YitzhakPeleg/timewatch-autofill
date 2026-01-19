// TimeWatch Auto-Fill Content Script

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'autoFill') {
    autoFill(request.config)
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // Keep channel open for async response
  }
});

async function autoFill(config) {
  const {
    companyId, employeeId,
    periodYear, periodMonth,
    startYear, startMonth, startDay,
    endYear, endMonth, endDay,
    entryTime, exitTime, addVariance, varianceMinutes
  } = config;

  // Use provided IDs or try to detect from page
  let company = companyId;
  let employee = employeeId;

  if (!company || !employee) {
    const detected = detectUserInfoFromPage();
    if (detected) {
      company = company || detected.companyId;
      employee = employee || detected.employeeId;
    }
  }

  if (!company || !employee) {
    return { success: false, error: 'לא נמצא מידע משתמש - נא למלא מספר חברה ומספר עובד' };
  }

  // Build the edit page URL
  const editUrl = `https://c.timewatch.co.il/punch/editwh.php?month=${periodMonth}&year=${periodYear}&teamldr=${employee}&empl_name=${company}`;

  // Check if we're already on the right page
  const currentUrl = window.location.href;
  if (!currentUrl.includes('editwh.php') ||
      !currentUrl.includes(`month=${periodMonth}`) ||
      !currentUrl.includes(`year=${periodYear}`)) {
    // Navigate to the correct page
    window.location.href = editUrl;
    return { success: true, message: 'מנווט לדף העריכה... לחץ שוב אחרי שהדף נטען' };
  }

  // We're on the edit page - get CSRF token
  await sleep(500);

  // Try to open a day modal to get CSRF token
  const dayRow = document.querySelector('tr.whtr, tr[onclick], .day-row');
  if (dayRow) {
    dayRow.click();
    await sleep(800);
  }

  let csrfToken = document.querySelector('input[name="csrf_token"]')?.value;

  if (!csrfToken) {
    const modalForm = document.querySelector('#modalForm');
    csrfToken = modalForm?.querySelector('input[name="csrf_token"]')?.value;
  }

  if (!csrfToken) {
    return { success: false, error: 'לא נמצא CSRF token - נסה לרענן את הדף' };
  }

  // Get job value
  const jobSelect = document.querySelector('select[name="job"]');
  const job = jobSelect?.value || '';

  // Close modal
  const closeBtn = document.querySelector('.close, .btn-close, button[data-dismiss="modal"]');
  if (closeBtn) {
    closeBtn.click();
    await sleep(300);
  }

  // Use the date range from config
  const startDate = new Date(startYear, startMonth - 1, startDay);
  const endDate = new Date(endYear, endMonth - 1, endDay);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Collect unfilled working days
  const workingDays = [];
  const currentDate = new Date(startDate);

  while (currentDate <= endDate && currentDate < today) {
    const dayOfWeek = currentDate.getDay();

    // Sunday (0) to Thursday (4) are working days in Israel
    if (dayOfWeek >= 0 && dayOfWeek <= 4) {
      const isFilled = checkIfDateFilledOnPage(currentDate.getDate());

      if (!isFilled) {
        workingDays.push(new Date(currentDate));
      }
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  if (workingDays.length === 0) {
    return { success: true, message: 'כל הימים כבר מולאו!', filledDays: 0 };
  }

  // Fill each day
  let filledDays = 0;
  const jdStr = `${periodYear}-${String(periodMonth).padStart(2, '0')}-01`;

  for (const date of workingDays) {
    try {
      const dateStr = formatDate(date);

      // Calculate times with optional variance
      let [entryHour, entryMin] = entryTime.split(':').map(Number);
      let [exitHour, exitMin] = exitTime.split(':').map(Number);

      if (addVariance && varianceMinutes > 0) {
        const entryVariance = Math.floor(Math.random() * (varianceMinutes * 2 + 1)) - varianceMinutes;
        const exitVariance = Math.floor(Math.random() * (varianceMinutes * 2 + 1)) - varianceMinutes;

        entryMin += entryVariance;
        if (entryMin < 0) { entryMin += 60; entryHour--; }
        if (entryMin >= 60) { entryMin -= 60; entryHour++; }

        exitMin += exitVariance;
        if (exitMin < 0) { exitMin += 60; exitHour--; }
        if (exitMin >= 60) { exitMin -= 60; exitHour++; }
      }

      const formData = new URLSearchParams({
        e: employee,
        tl: employee,
        c: company,
        d: dateStr,
        jd: jdStr,
        nextdate: '',
        atypehidden: '0',
        inclcontracts: '1',
        job: job,
        allowabsence: '3',
        allowremarks: '1',
        csrf_token: csrfToken,
        ehh0: String(entryHour).padStart(2, '0'),
        emm0: String(entryMin).padStart(2, '0'),
        xhh0: String(exitHour).padStart(2, '0'),
        xmm0: String(exitMin).padStart(2, '0'),
        task0: '0',
        taskdescr0: '',
        what0: '1',
        ehh1: '', emm1: '', xhh1: '', xmm1: '', task1: '0', taskdescr1: '', what1: '1',
        ehh2: '', emm2: '', xhh2: '', xmm2: '', task2: '0', taskdescr2: '', what2: '1',
        ehh3: '', emm3: '', xhh3: '', xmm3: '', task3: '0', taskdescr3: '', what3: '1',
        ehh4: '', emm4: '', xhh4: '', xmm4: '', task4: '0', taskdescr4: '', what4: '1',
        excuse: '0',
        teken: '',
        remark: ''
      });

      const response = await fetch('https://c.timewatch.co.il/punch/editwh3.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: formData.toString(),
        credentials: 'include'
      });

      if (response.ok) {
        filledDays++;
        console.log(`Filled: ${dateStr} - ${entryHour}:${String(entryMin).padStart(2, '0')} to ${exitHour}:${String(exitMin).padStart(2, '0')}`);
      }

      await sleep(300);
    } catch (err) {
      console.error(`Error filling ${date}:`, err);
    }
  }

  // Refresh page to show updates
  if (filledDays > 0) {
    setTimeout(() => window.location.reload(), 1000);
  }

  return { success: true, filledDays, message: `הושלם! מולאו ${filledDays} ימים` };
}

function detectUserInfoFromPage() {
  // Method 1: From URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  let companyId = urlParams.get('empl_name');
  let employeeId = urlParams.get('teamldr');

  if (companyId && employeeId) {
    return { companyId, employeeId };
  }

  // Method 2: From JavaScript variables in page (ixempl, ixemplee)
  const pageText = document.documentElement.innerHTML;

  const ixemplMatch = /ixempl\s*=\s*["']?(\d+)["']?/.exec(pageText);
  const ixempleeMatch = /ixemplee\s*=\s*["']?(\d+)["']?/.exec(pageText);

  if (ixemplMatch) companyId = ixemplMatch[1];
  if (ixempleeMatch) employeeId = ixempleeMatch[1];

  if (companyId && employeeId) {
    return { companyId, employeeId };
  }

  // Method 3: From links on page
  const links = document.querySelectorAll('a[href*="editwh.php"]');
  for (const link of links) {
    const href = link.getAttribute('href') || '';
    const params = new URLSearchParams(href.split('?')[1] || '');
    if (params.get('empl_name')) companyId = params.get('empl_name');
    if (params.get('teamldr')) employeeId = params.get('teamldr');
  }

  if (companyId && employeeId) {
    return { companyId, employeeId };
  }

  return null;
}

function checkIfDateFilledOnPage(dayNumber) {
  const rows = document.querySelectorAll('tr');

  for (const row of rows) {
    const cells = row.querySelectorAll('td');
    if (cells.length < 3) continue;

    const firstCellText = cells[0]?.textContent?.trim();
    const dayMatch = firstCellText?.match(/^(\d{1,2})/);

    if (dayMatch && Number.parseInt(dayMatch[1], 10) === dayNumber) {
      for (const cell of cells) {
        if (cell.textContent.match(/\d{1,2}:\d{2}/)) {
          return true;
        }
      }
    }
  }

  return false;
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
