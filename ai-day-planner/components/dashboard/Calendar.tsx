import React, { useState, useMemo } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '../ui/icons';

interface CalendarProps {
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  activityDates: Set<string>;
}

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const Calendar: React.FC<CalendarProps> = ({ selectedDate, onDateChange, activityDates }) => {
  const [displayDate, setDisplayDate] = useState(new Date(selectedDate));
  const today = useMemo(() => new Date(), []);

  const month = displayDate.getMonth();
  const year = displayDate.getFullYear();

  const firstDayOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDayOfWeek = firstDayOfMonth.getDay();

  const calendarDays = useMemo(() => {
    const days = [];
    // Previous month's days
    for (let i = 0; i < startDayOfWeek; i++) {
      days.push(null);
    }
    // Current month's days
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }
    return days;
  }, [year, month, daysInMonth, startDayOfWeek]);

  const handlePrevMonth = () => {
    setDisplayDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setDisplayDate(new Date(year, month + 1, 1));
  };
  
  const handleDateClick = (day: Date | null) => {
    if (day) {
      onDateChange(day);
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <button onClick={handlePrevMonth} className="p-1 rounded-full hover:bg-accent">
          <ChevronLeftIcon className="w-6 h-6" />
        </button>
        <h2 className="font-bold text-lg text-text-main">
          {displayDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
        </h2>
        <button onClick={handleNextMonth} className="p-1 rounded-full hover:bg-accent">
          <ChevronRightIcon className="w-6 h-6" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-y-2 text-center text-sm text-text-secondary">
        {DAYS_OF_WEEK.map(day => <div key={day}>{day}</div>)}
      </div>

      <div className="grid grid-cols-7 flex-1 gap-y-1 mt-2">
        {calendarDays.map((day, index) => {
          if (!day) return <div key={`empty-${index}`}></div>;

          const isToday = isSameDay(day, today);
          const isSelected = isSameDay(day, selectedDate);
          const hasActivity = activityDates.has(day.toISOString().split('T')[0]);

          return (
            <div key={day.toISOString()} className="flex justify-center items-center">
              <button
                onClick={() => handleDateClick(day)}
                className={`
                  w-10 h-10 rounded-full flex flex-col items-center justify-center transition-colors
                  ${isToday ? 'text-highlight font-bold' : ''}
                  ${isSelected ? 'bg-highlight text-white' : 'hover:bg-accent'}
                `}
              >
                <span>{day.getDate()}</span>
                 {hasActivity && !isSelected && <div className="w-1.5 h-1.5 bg-highlight rounded-full mt-0.5"></div>}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
