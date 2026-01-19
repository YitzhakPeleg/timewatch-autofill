# TimeWatch Auto-Fill Chrome Extension

A Chrome extension to automatically fill attendance logs on TimeWatch (c.timewatch.co.il).

## Features

- Auto-detects your employee and company IDs from the TimeWatch page
- Fills attendance for all working days (Sunday-Thursday) in a period
- Configurable entry/exit times with random variance option
- Shows the exact date range that will be filled
- Skips already-filled days
- Saves your settings

## Installation

1. Download or clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable **Developer mode** (toggle in top-right)
4. Click **Load unpacked**
5. Select the folder containing the extension files

## Usage

1. Log in to TimeWatch (c.timewatch.co.il)
2. Click the extension icon in your toolbar
3. Fill in your Company ID and Employee ID (auto-detected if on TimeWatch page)
4. Adjust the period and date range if needed
5. Set your entry/exit times
6. Click **מלא נוכחות** (Fill Attendance)

## Configuration

- **מספר חברה (Company ID)**: Your company number in TimeWatch
- **מספר עובד (Employee ID)**: Your employee number
- **חודש (Period)**: The TimeWatch month to fill (runs from 19th to 18th)
- **מתאריך / עד תאריך (Date Range)**: Exact dates to fill
- **כניסה / יציאה (Entry/Exit)**: Your work hours
- **שונות אקראית (Random Variance)**: Adds ±minutes to avoid identical timestamps

## How TimeWatch Months Work

TimeWatch uses a non-standard month definition:
- "December 2025" = December 19, 2025 → January 18, 2026
- The extension automatically calculates the correct date range

## Files

- `manifest.json` - Extension configuration
- `popup.html` - Extension popup UI
- `popup.js` - Popup logic
- `content.js` - Content script that interacts with TimeWatch
- `icon*.png` - Extension icons

## License

MIT
