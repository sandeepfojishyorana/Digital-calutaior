import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Copy,
  RotateCcw,
  Share2,
  Sparkles,
} from 'lucide-react';
import {
  calculateAge,
  calculateDateDifference,
  formatDisplayDate,
  getLocalTodayString,
  modifyDate,
} from '../engines/dateEngine';
import { AppSettings } from '../types/calculator';

interface DateAgeViewProps {
  settings: AppSettings;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

type SubMode = 'age' | 'diff' | 'modify';

export const DateAgeView: React.FC<DateAgeViewProps> = ({ settings, onNotify }) => {
  const [subMode, setSubMode] = useState<SubMode>('age');

  // Age Calculator State
  const [dobInput, setDobInput] = useState<string>('');
  const [targetDateInput, setTargetDateInput] = useState<string>(() => getLocalTodayString());
  const [hasCalculatedAge, setHasCalculatedAge] = useState<boolean>(false);

  // Date Difference State
  const [startDateInput, setStartDateInput] = useState<string>(() => getLocalTodayString());
  const [endDateInput, setEndDateInput] = useState<string>(() => getLocalTodayString());

  // Add / Subtract Date State
  const [baseDateInput, setBaseDateInput] = useState<string>(() => getLocalTodayString());
  const [modAmount, setModAmount] = useState<string>('30');
  const [modUnit, setModUnit] = useState<'days' | 'weeks' | 'months' | 'years'>('days');
  const [modOperation, setModOperation] = useState<'add' | 'subtract'>('add');

  const ageResult = calculateAge(dobInput, targetDateInput);
  const diffResult = calculateDateDifference(startDateInput, endDateInput);

  const handleCalculateAge = () => {
    if (!dobInput) {
      onNotify('Please select Date Of Birth', 'error');
      return;
    }
    if (!ageResult) {
      onNotify('Date Of Birth cannot be after Today\'s Date', 'error');
      return;
    }
    setHasCalculatedAge(true);
  };

  const handleClearAge = () => {
    setDobInput('');
    setTargetDateInput(getLocalTodayString());
    setHasCalculatedAge(false);
  };

  const modResultDate = modifyDate(
    baseDateInput,
    parseFloat(modAmount) || 0,
    modUnit,
    modOperation
  );

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      onNotify(`${label} copied to clipboard`, 'success');
    } catch {
      onNotify('Clipboard unavailable', 'error');
    }
  };

  const shareText = async (txt: string) => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Digital Calculator Pro — Date & Age Result',
          text: txt,
        });
        onNotify('Shared successfully', 'success');
      } catch {
        // user cancelled share
      }
    } else {
      await copyText(txt, 'Result');
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-mode Switcher */}
      <div className="neu-surface rounded-3xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl neu-inset w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSubMode('age')}
            className={`flex-1 sm:flex-none min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-all ${
              subMode === 'age'
                ? 'bg-orange-500 text-white shadow'
                : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            Age Calculator
          </button>
          <button
            type="button"
            onClick={() => setSubMode('diff')}
            className={`flex-1 sm:flex-none min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-all ${
              subMode === 'diff'
                ? 'bg-orange-500 text-white shadow'
                : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            Date Difference
          </button>
          <button
            type="button"
            onClick={() => setSubMode('modify')}
            className={`flex-1 sm:flex-none min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-all ${
              subMode === 'modify'
                ? 'bg-orange-500 text-white shadow'
                : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            Add / Subtract Date
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl neu-inset">
            <CalendarIcon className="w-3.5 h-3.5 text-orange-500" />
            <span>{settings.language === 'hi' ? 'तारीख उपकरण' : 'Date Engine'}</span>
          </span>
        </div>
      </div>

      {/* SUB-MODE 1: AGE CALCULATOR */}
      {subMode === 'age' && (
        <div className="max-w-xl mx-auto">
          <div className="neu-surface rounded-3xl p-5 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                Age Calculator
              </h2>
              {hasCalculatedAge && ageResult && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        `Age: ${ageResult.years} Years, ${ageResult.months} Months, ${ageResult.days} Days | Total: ${ageResult.totalMonths.toLocaleString()} Months, ${ageResult.totalWeeks.toLocaleString()} Weeks, ${ageResult.totalDays.toLocaleString()} Days, ${ageResult.totalHours.toLocaleString()} Hours, ${ageResult.totalMinutes.toLocaleString()} Minutes, ${ageResult.totalSeconds.toLocaleString()} Seconds`,
                        'Age Details'
                      )
                    }
                    aria-label="Copy age"
                    className="min-h-[36px] min-w-[36px] rounded-full neu-key flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void shareText(
                        `Age: ${ageResult.years} Years, ${ageResult.months} Months, ${ageResult.days} Days (${ageResult.totalDays.toLocaleString()} Days / ${ageResult.totalMinutes.toLocaleString()} Minutes / ${ageResult.totalSeconds.toLocaleString()} Seconds)`
                      )
                    }
                    aria-label="Share age"
                    className="min-h-[36px] min-w-[36px] rounded-full neu-key flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Outlined Floating-Label Date Inputs (matching screenshot) */}
            <div className="space-y-4 pt-1">
              <div className="relative rounded-xl border border-slate-400/70 dark:border-slate-600 bg-white/70 dark:bg-slate-900/55 px-4 min-h-[54px] flex items-center justify-between focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                {dobInput && (
                  <span className="absolute -top-2.5 left-3 px-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 rounded">
                    Date Of Birth
                  </span>
                )}
                <span
                  className={`text-sm sm:text-base font-medium ${
                    dobInput
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {dobInput ? formatDisplayDate(dobInput) : 'Date Of Birth'}
                </span>
                <CalendarIcon className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 pointer-events-none" />
                <input
                  type="date"
                  aria-label="Date Of Birth"
                  value={dobInput}
                  max={targetDateInput || undefined}
                  onChange={(e) => setDobInput(e.target.value)}
                  onClick={(e) => {
                    try {
                      (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
                    } catch {
                      // ignore unsupported browsers
                    }
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              <div className="relative rounded-xl border border-slate-400/70 dark:border-slate-600 bg-white/70 dark:bg-slate-900/55 px-4 min-h-[54px] flex items-center justify-between focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                <span className="absolute -top-2.5 left-3 px-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 rounded">
                  Today&apos;s Date
                </span>
                <span className="text-sm sm:text-base font-medium text-slate-900 dark:text-white">
                  {targetDateInput ? formatDisplayDate(targetDateInput) : 'Select Date'}
                </span>
                <CalendarIcon className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 pointer-events-none" />
                <input
                  type="date"
                  aria-label="Today's Date"
                  value={targetDateInput}
                  onChange={(e) => setTargetDateInput(e.target.value)}
                  onClick={(e) => {
                    try {
                      (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
                    } catch {
                      // ignore unsupported browsers
                    }
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>

            {/* Calculate & Clear Buttons */}
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCalculateAge}
                className="min-h-[48px] px-12 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-base shadow-lg shadow-blue-600/25 cursor-pointer transition-all"
              >
                Calculate
              </button>
              {hasCalculatedAge && (
                <button
                  type="button"
                  onClick={handleClearAge}
                  className="min-h-[36px] px-5 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Results Section */}
            {hasCalculatedAge && ageResult && (
              <div className="space-y-4 pt-1">
                {/* Centered Results Divider */}
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
                  <span className="text-sm sm:text-base font-bold text-blue-600 dark:text-blue-400">
                    Results
                  </span>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
                </div>

                {ageResult.isTodayBirthday && (
                  <div className="p-3 rounded-2xl bg-orange-500/10 border border-orange-500/30 text-xs font-bold text-orange-600 dark:text-orange-400 flex items-center justify-center gap-2">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>Happy Birthday! Today is the birthday!</span>
                  </div>
                )}

                {/* Screenshot-matched Age & Next Birthday Card */}
                <div className="rounded-2xl bg-blue-50/90 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-500/30 p-4 sm:p-5 space-y-4">
                  <div className="space-y-2.5">
                    <div className="text-center text-sm sm:text-base font-bold text-blue-600 dark:text-blue-400">
                      Age
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                      <div className="rounded-xl bg-white/95 dark:bg-slate-900/80 border border-blue-200/70 dark:border-blue-500/25 py-2 px-2 text-center font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white shadow-xs">
                        {ageResult.years} {ageResult.years === 1 ? 'Year' : 'Years'}
                      </div>
                      <div className="rounded-xl bg-white/95 dark:bg-slate-900/80 border border-blue-200/70 dark:border-blue-500/25 py-2 px-2 text-center font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white shadow-xs">
                        {ageResult.months} {ageResult.months === 1 ? 'Month' : 'Months'}
                      </div>
                      <div className="rounded-xl bg-white/95 dark:bg-slate-900/80 border border-blue-200/70 dark:border-blue-500/25 py-2 px-2 text-center font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white shadow-xs">
                        {ageResult.days} {ageResult.days === 1 ? 'Day' : 'Days'}
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-dashed border-blue-300 dark:border-blue-500/40" />

                  <div className="space-y-2.5">
                    <div className="text-center text-sm sm:text-base font-bold text-blue-600 dark:text-blue-400">
                      Next Birthday
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                      <div className="rounded-xl bg-white/95 dark:bg-slate-900/80 border border-blue-200/70 dark:border-blue-500/25 py-2 px-2 text-center text-xs sm:text-sm font-semibold text-slate-900 dark:text-white shadow-xs truncate">
                        {ageResult.nextBirthdayWeekday}
                      </div>
                      <div className="rounded-xl bg-white/95 dark:bg-slate-900/80 border border-blue-200/70 dark:border-blue-500/25 py-2 px-2 text-center font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white shadow-xs">
                        {ageResult.nextBirthdayMonths}{' '}
                        {ageResult.nextBirthdayMonths === 1 ? 'Month' : 'Months'}
                      </div>
                      <div className="rounded-xl bg-white/95 dark:bg-slate-900/80 border border-blue-200/70 dark:border-blue-500/25 py-2 px-2 text-center font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white shadow-xs">
                        {ageResult.nextBirthdayDays}{' '}
                        {ageResult.nextBirthdayDays === 1 ? 'Day' : 'Days'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Full Project Time Units Breakdown (Months, Weeks, Days, Hours, Minutes, Seconds, Birth Day & Next Birthday Date) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="neu-inset rounded-xl p-3 text-center">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Months</div>
                    <div className="font-mono-tabular text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {ageResult.totalMonths.toLocaleString()}
                    </div>
                  </div>
                  <div className="neu-inset rounded-xl p-3 text-center">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Weeks</div>
                    <div className="font-mono-tabular text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {ageResult.totalWeeks.toLocaleString()}
                    </div>
                  </div>
                  <div className="neu-inset rounded-xl p-3 text-center">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Days</div>
                    <div className="font-mono-tabular text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {ageResult.totalDays.toLocaleString()}
                    </div>
                  </div>
                  <div className="neu-inset rounded-xl p-3 text-center">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Hours</div>
                    <div className="font-mono-tabular text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {ageResult.totalHours.toLocaleString()}
                    </div>
                  </div>
                  <div className="neu-inset rounded-xl p-3 text-center">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Minutes</div>
                    <div className="font-mono-tabular text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {ageResult.totalMinutes.toLocaleString()}
                    </div>
                  </div>
                  <div className="neu-inset rounded-xl p-3 text-center">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Seconds</div>
                    <div className="font-mono-tabular text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {ageResult.totalSeconds.toLocaleString()}
                    </div>
                  </div>
                  <div className="neu-inset rounded-xl p-3 text-center">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Birth Weekday</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                      {ageResult.birthDayOfWeek}
                    </div>
                  </div>
                  <div className="neu-inset rounded-xl p-3 text-center">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Next Birthday Date</div>
                    <div className="text-xs font-bold text-blue-600 dark:text-blue-400 mt-1">
                      {formatDisplayDate(ageResult.nextBirthdayDate)}
                    </div>
                  </div>
                  <div className="neu-inset rounded-xl p-3 text-center col-span-2 sm:col-span-1">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Days Left</div>
                    <div className="text-xs font-bold text-orange-600 dark:text-orange-400 mt-1">
                      {ageResult.daysUntilNextBirthday.toLocaleString()} days
                    </div>
                  </div>
                </div>
              </div>
            )}

            {hasCalculatedAge && !ageResult && (
              <p className="text-xs text-center text-red-500">
                Please select a valid date of birth not after Today&apos;s Date.
              </p>
            )}
          </div>
        </div>
      )}

      {/* SUB-MODE 2: DATE DIFFERENCE */}
      {subMode === 'diff' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-5">
            <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-orange-500" />
                <span>Date Difference Calculator</span>
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDateInput}
                    onChange={(e) => setStartDateInput(e.target.value)}
                    className="w-full min-h-[48px] px-4 rounded-2xl neu-inset text-sm font-semibold text-slate-900 dark:text-white bg-transparent focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={endDateInput}
                    onChange={(e) => setEndDateInput(e.target.value)}
                    className="w-full min-h-[48px] px-4 rounded-2xl neu-inset text-sm font-semibold text-slate-900 dark:text-white bg-transparent focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStartDateInput(getLocalTodayString());
                      setEndDateInput(getLocalTodayString());
                    }}
                    className="min-h-[40px] px-4 rounded-full neu-key-secondary text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Difference Results
              </h3>

              {diffResult ? (
                <div className="space-y-4">
                  <div className="neu-inset rounded-2xl p-4 text-center space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                      Duration Between Dates
                    </div>
                    <div className="text-2xl font-bold font-mono-tabular text-orange-600 dark:text-orange-400">
                      {diffResult.years} Years, {diffResult.months} Months, {diffResult.days} Days
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="neu-inset rounded-xl p-3 text-center">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Months</div>
                      <div className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {diffResult.totalMonths.toLocaleString()}
                      </div>
                    </div>
                    <div className="neu-inset rounded-xl p-3 text-center">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Weeks</div>
                      <div className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {diffResult.totalWeeks.toLocaleString()}
                      </div>
                    </div>
                    <div className="neu-inset rounded-xl p-3 text-center">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Days</div>
                      <div className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {diffResult.totalDays.toLocaleString()}
                      </div>
                    </div>
                    <div className="neu-inset rounded-xl p-3 text-center">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Hours</div>
                      <div className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {diffResult.totalHours.toLocaleString()}
                      </div>
                    </div>
                    <div className="neu-inset rounded-xl p-3 text-center">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Start Day</div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                        {diffResult.startDayOfWeek}
                      </div>
                    </div>
                    <div className="neu-inset rounded-xl p-3 text-center">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">End Day</div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                        {diffResult.endDayOfWeek}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-red-500">
                  Please ensure Start Date is earlier than or equal to End Date.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODE 3: ADD / SUBTRACT DATE */}
      {subMode === 'modify' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-5">
            <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-orange-500" />
                <span>Add or Subtract Date</span>
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Base Date
                  </label>
                  <input
                    type="date"
                    value={baseDateInput}
                    onChange={(e) => setBaseDateInput(e.target.value)}
                    className="w-full min-h-[48px] px-4 rounded-2xl neu-inset text-sm font-semibold text-slate-900 dark:text-white bg-transparent focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      Operation
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setModOperation('add')}
                        className={`flex-1 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer ${
                          modOperation === 'add'
                            ? 'bg-orange-500 text-white shadow'
                            : 'neu-key text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Add (+)
                      </button>
                      <button
                        type="button"
                        onClick={() => setModOperation('subtract')}
                        className={`flex-1 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer ${
                          modOperation === 'subtract'
                            ? 'bg-orange-500 text-white shadow'
                            : 'neu-key text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Subtract (-)
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      Amount
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={modAmount}
                      onChange={(e) => setModAmount(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl neu-inset text-sm font-mono-tabular font-bold text-slate-900 dark:text-white bg-transparent focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Time Unit
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['days', 'weeks', 'months', 'years'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setModUnit(u)}
                        className={`min-h-[38px] rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                          modUnit === u
                            ? 'bg-orange-500 text-white shadow'
                            : 'neu-key text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Calculated Target Date
              </h3>

              {modResultDate ? (
                <div className="neu-inset rounded-2xl p-6 text-center space-y-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                    Resulting Date ({modOperation.toUpperCase()} {modAmount} {modUnit})
                  </div>
                  <div className="text-3xl sm:text-4xl font-bold font-mono-tabular text-orange-600 dark:text-orange-400">
                    {modResultDate}
                  </div>
                  <div className="pt-2 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText(modResultDate, 'Calculated Date')}
                      className="min-h-[38px] px-4 rounded-full neu-key text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Date</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-red-500">Enter a valid amount and date.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
