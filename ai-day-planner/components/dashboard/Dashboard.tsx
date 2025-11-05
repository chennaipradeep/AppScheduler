import React, { useState, useMemo } from 'react';
import { useActivities } from '../../hooks/useActivities';
import { Activity, ActivityType, RepeatFrequency } from '../../types';
import { BellIcon, RepeatIcon, SparklesIcon } from '../ui/icons';
import { suggestSchedule } from '../../services/geminiService';
import { Calendar } from './Calendar';

const getTypeColor = (type: ActivityType) => {
  switch (type) {
    case ActivityType.Task:
      return 'bg-blue-500 border-blue-400';
    case ActivityType.Reminder:
      return 'bg-yellow-500 border-yellow-400';
    case ActivityType.Activity:
      return 'bg-green-500 border-green-400';
    default:
      return 'bg-gray-500 border-gray-400';
  }
};

type LaidOutActivity = Activity & { 
  start: number; 
  end: number;
  layout: { left: number; width: number }; 
};

const TimelineEvent: React.FC<{ 
  activity: LaidOutActivity; 
  onEdit: (activity: Activity) => void; 
}> = ({ activity, onEdit }) => {
    if (!activity.startTime || !activity.endTime) return null;
    
    // start is already in minutes on the activity object
    const startOffset = activity.start - (6 * 60); // 6 AM is our start
    const top = startOffset;
    const height = activity.end - activity.start;
    
    if (activity.start < 6*60 || activity.end > 22*60) return null;

    let progress = 0;
    if (typeof activity.progress === 'number') {
        progress = activity.progress;
    } else if (activity.type === ActivityType.Task) {
        if (activity.subtasks && activity.subtasks.length > 0) {
            const completedCount = activity.subtasks.filter(st => st.completed).length;
            progress = (completedCount / activity.subtasks.length) * 100;
        } else if (activity.completed) {
            progress = 100;
        }
    }

    const isRecurring = activity.repetition?.frequency && activity.repetition.frequency !== RepeatFrequency.None;

    const colorStyle = activity.completed 
        ? 'bg-gray-700 border-gray-600 opacity-70' 
        : getTypeColor(activity.type);

    return (
        <div 
            data-is-event="true"
            className={`absolute p-2 rounded-lg shadow-md text-white border-l-4 ${colorStyle} overflow-hidden cursor-pointer hover:opacity-90 transition-opacity`}
            style={{ 
                top: `${top}px`, 
                height: `${height}px`, 
                minHeight: '30px',
                left: `${activity.layout.left}%`,
                width: `calc(${activity.layout.width}% - 4px)`, // 4px gap between events
                marginLeft: '2px', // to center it within its column
            }}
            onClick={() => onEdit(activity)}
        >
            {progress > 0 && (
                <div 
                    className="absolute top-0 left-0 h-full bg-black bg-opacity-25 transition-all duration-500"
                    style={{ width: `${progress}%` }}
                ></div>
            )}
            
            <div className="relative z-10 flex flex-col justify-center h-full">
                 <div className="flex items-center gap-2">
                    {activity.type === ActivityType.Reminder && <BellIcon className="w-4 h-4 flex-shrink-0" />}
                    <p className={`font-bold text-sm truncate ${activity.completed && 'line-through'}`} title={activity.title}>{activity.title}</p>
                    {isRecurring && <RepeatIcon className="w-4 h-4 flex-shrink-0 opacity-80" title={`Repeats ${activity.repetition.frequency.toLowerCase()}`} />}
                </div>
                <p className="text-xs opacity-80">{activity.startTime} - {activity.endTime}</p>
            </div>
        </div>
    );
};

export const Dashboard: React.FC = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isScheduling, setIsScheduling] = useState(false);
  const { activities, getActivitiesForDate, updateActivity, openForm } = useActivities();

  const todaysActivities = getActivitiesForDate(currentDate);
  const unallocatedTasks = activities.filter(a => !a.date && a.type === ActivityType.Task);
  const hours = Array.from({ length: 17 }, (_, i) => i + 6); // 6 AM to 10 PM

  const activityDates = useMemo(() => {
    const dates = new Set<string>();
    activities.forEach(act => {
      // This is a simplified check. For a full implementation, you'd need
      // to project recurring events, which can be computationally expensive.
      if (act.date) {
        dates.add(act.date);
      }
    });
    return dates;
  }, [activities]);

  const laidOutActivities = useMemo(() => {
    const timeToMinutes = (time: string) => {
        const [h, m] = time.split(':').map(Number);
        return h * 60 + m;
    };
    
    type EventWithTime = Activity & { start: number; end: number };
    
    const events: EventWithTime[] = todaysActivities
        .filter(a => a.startTime && a.endTime)
        .map(a => ({
            ...a,
            start: timeToMinutes(a.startTime!),
            end: timeToMinutes(a.endTime!),
        }))
        .sort((a, b) => a.start - b.start || b.end - a.end);

    if (!events.length) return [];
    
    // Group overlapping events into "blocks"
    const groups: EventWithTime[][] = [];
    for (const event of events) {
        let placed = false;
        for (const group of groups) {
            const groupEndTime = Math.max(...group.map(e => e.end));
            if (event.start < groupEndTime) {
                group.push(event);
                placed = true;
                break;
            }
        }
        if (!placed) {
            groups.push([event]);
        }
    }
    
    const allLaidOutEvents: LaidOutActivity[] = [];

    // Calculate layout for each group
    for (const group of groups) {
        const columns: EventWithTime[][] = [];
        group.sort((a, b) => a.start - b.start);

        for (const event of group) {
            let placed = false;
            // Find the first column where this event does not conflict with any existing event
            for (const col of columns) {
                const hasConflictInCol = col.some(existingEvent => 
                    event.start < existingEvent.end && event.end > existingEvent.start
                );
                if (!hasConflictInCol) {
                    col.push(event);
                    placed = true;
                    break;
                }
            }
            if (!placed) {
                columns.push([event]);
            }
        }
        
        const numColumns = columns.length;
        columns.forEach((col, colIndex) => {
            col.forEach(event => {
                allLaidOutEvents.push({
                    ...event,
                    layout: {
                        left: (colIndex / numColumns) * 100,
                        width: (1 / numColumns) * 100,
                    },
                });
            });
        });
    }
    return allLaidOutEvents;
}, [todaysActivities]);

  const handleEditActivity = (activity: Activity) => {
    const originalId = activity.id.split('::')[0];
    const activityToEdit = activities.find(a => a.id === originalId);
    openForm(activityToEdit || activity);
  };

  const handleAiSchedule = async () => {
    setIsScheduling(true);
    const busySlots = todaysActivities
        .filter(a => a.startTime && a.endTime)
        .map(a => ({ start: a.startTime!, end: a.endTime! }));

    const suggestions = await suggestSchedule(unallocatedTasks, busySlots);

    if (suggestions && suggestions.length > 0) {
        suggestions.forEach((suggestion: { id: string; suggestedStartTime: string; }) => {
            const activityToUpdate = activities.find(a => a.id === suggestion.id);
            if (activityToUpdate) {
                const [hours, minutes] = suggestion.suggestedStartTime.split(':').map(Number);
                const startTime = new Date(currentDate);
                startTime.setHours(hours, minutes, 0, 0);
                
                const endTime = new Date(startTime.getTime() + (activityToUpdate.duration || 0) * 60000);

                updateActivity({
                    ...activityToUpdate,
                    date: currentDate.toISOString().split('T')[0],
                    startTime: suggestion.suggestedStartTime,
                    endTime: `${String(endTime.getHours()).padStart(2, '0')}:${String(endTime.getMinutes()).padStart(2, '0')}`,
                });
            }
        });
    }
    setIsScheduling(false);
  };
  
  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-is-event="true"]')) {
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;

    const totalMinutesFromStart = offsetY;
    if (totalMinutesFromStart < 0 || totalMinutesFromStart > 16 * 60) return;

    const hour = Math.floor(totalMinutesFromStart / 60) + 6;
    const minute = totalMinutesFromStart % 60;
    
    const snappedMinute = Math.round(minute / 15) * 15;
    
    let startHour = hour;
    let startMinute = snappedMinute;

    if (startMinute >= 60) {
        startHour += 1;
        startMinute = 0;
    }

    if (startHour >= 22) return;

    const startDate = new Date(currentDate);
    startDate.setHours(startHour, startMinute, 0, 0);

    const endDate = new Date(startDate.getTime() + 30 * 60000);

    const newActivityDefaults = {
        date: currentDate.toISOString().split('T')[0],
        startTime: `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`,
        endTime: `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`,
        duration: 30,
    };

    openForm(newActivityDefaults);
  };

  return (
    <div className="h-full flex flex-col">
        <header className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-3xl font-bold text-text-main">Dashboard</h1>
              <p className="text-text-secondary">{currentDate.toDateString()}</p>
            </div>
            <button
                onClick={handleAiSchedule}
                disabled={isScheduling || unallocatedTasks.length === 0}
                className="flex items-center bg-highlight disabled:bg-accent text-white font-bold py-2 px-4 rounded-lg transition-colors"
            >
                <SparklesIcon className="w-5 h-5 mr-2" />
                {isScheduling ? 'Scheduling...' : 'AI Schedule Day'}
            </button>
        </header>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-hidden">
            <div className="lg:col-span-1 bg-secondary p-4 rounded-xl flex flex-col">
                <Calendar 
                  selectedDate={currentDate} 
                  onDateChange={setCurrentDate} 
                  activityDates={activityDates} 
                />
            </div>

            <div className="lg:col-span-2 bg-secondary rounded-xl overflow-y-auto">
                 <div className="relative pl-14 pr-4 py-2 cursor-pointer" onClick={handleTimelineClick}>
                    {hours.map(hour => (
                        <div key={hour} className="relative border-b border-accent" style={{height: '60px'}}>
                            <div className="absolute -left-14 top-[-10px] w-12 text-right text-sm text-text-secondary">
                                {hour % 12 === 0 ? 12 : hour % 12}{hour < 12 || hour === 24 ? ' AM' : ' PM'}
                            </div>
                        </div>
                    ))}

                    {laidOutActivities.map(activity => (
                        <TimelineEvent key={activity.id} activity={activity} onEdit={handleEditActivity} />
                    ))}

                    {todaysActivities.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <p className="text-text-secondary">No activities for {currentDate.toLocaleDateString()}. Click to add one.</p>
                        </div>
                    )}
                 </div>
            </div>
        </div>
    </div>
  );
};