import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Activity, RepeatFrequency } from '../types';
import { getAllActivities, addActivityDB, updateActivityDB, deleteActivityDB } from '../services/db';

interface ActivityContextType {
  activities: Activity[];
  addActivity: (activity: Omit<Activity, 'id'>) => void;
  updateActivity: (activity: Activity) => void;
  deleteActivity: (id: string) => void;
  getActivitiesForDate: (date: Date) => Activity[];
  formInitialData: Partial<Activity> | null;
  openForm: (initialData?: Partial<Activity>) => void;
  closeForm: () => void;
}

const ActivityContext = createContext<ActivityContextType | undefined>(undefined);

export const ActivityProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [formInitialData, setFormInitialData] = useState<Partial<Activity> | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadActivities = async () => {
      try {
        const storedActivities = await getAllActivities();
        setActivities(storedActivities);
      } catch (error) {
        console.error('Failed to load activities from DB', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadActivities();
  }, []);

  const addActivity = async (activity: Omit<Activity, 'id'>) => {
    const newActivity = { ...activity, id: crypto.randomUUID() };
    try {
      await addActivityDB(newActivity);
      setActivities(prev => [...prev, newActivity]);
    } catch (error) {
      console.error("Failed to add activity to DB", error);
    }
  };

  const updateActivity = async (updatedActivity: Activity) => {
    try {
      await updateActivityDB(updatedActivity);
      setActivities(prev => prev.map(act => (act.id === updatedActivity.id ? updatedActivity : act)));
    } catch (error) {
      console.error("Failed to update activity in DB", error);
    }
  };

  const deleteActivity = async (id: string) => {
    try {
      await deleteActivityDB(id);
      setActivities(prev => prev.filter(act => act.id !== id));
    } catch (error) {
      console.error("Failed to delete activity from DB", error);
    }
  };

  const openForm = (initialData: Partial<Activity> = {}) => {
    setFormInitialData(initialData);
  };

  const closeForm = () => {
    setFormInitialData(null);
  };

  const getActivitiesForDate = (date: Date) => {
    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    const isoDate = targetDate.toISOString().split('T')[0];

    const singleEvents = activities.filter(
      act => act.date === isoDate && (!act.repetition || act.repetition.frequency === RepeatFrequency.None)
    );

    const recurringInstances: Activity[] = [];
    const recurringEvents = activities.filter(
      act => act.repetition && act.repetition.frequency !== RepeatFrequency.None && act.date
    );
    
    recurringEvents.forEach(act => {
      const startDate = new Date(act.date!);
      startDate.setHours(0, 0, 0, 0);

      if (targetDate < startDate || (act.repetition.exceptions || []).includes(isoDate)) {
        return;
      }
      
      if (act.repetition.endDate && isoDate > act.repetition.endDate) {
        return;
      }

      let occurs = false;
      const dayOfWeek = targetDate.getDay(); // Sunday - 0, Monday - 1

      switch (act.repetition.frequency) {
        case RepeatFrequency.Daily:
          occurs = true;
          break;
        case RepeatFrequency.Weekdays:
          occurs = dayOfWeek >= 1 && dayOfWeek <= 5;
          break;
        case RepeatFrequency.Weekly:
          occurs = (act.repetition.daysOfWeek || []).includes(dayOfWeek);
          break;
        case RepeatFrequency.Monthly:
          occurs = targetDate.getDate() === startDate.getDate();
          break;
        case RepeatFrequency.Yearly:
          occurs = targetDate.getDate() === startDate.getDate() && targetDate.getMonth() === startDate.getMonth();
          break;
      }

      if (occurs) {
        // Note: 'count' end condition check is omitted here for client-side performance.
        // The data is stored, but not enforced in this view logic.
        recurringInstances.push({
          ...act,
          id: `${act.id}::${isoDate}`, // Create a unique ID for this instance
          date: isoDate,
        });
      }
    });

    return [...singleEvents, ...recurringInstances]
      .sort((a, b) => (a.startTime || '24:00').localeCompare(b.startTime || '24:00'));
  };

  if (isLoading) {
    // You could return a loading spinner here for a better UX
    return React.createElement('div', { className: "flex items-center justify-center h-screen w-full" }, 'Loading activities...');
  }

  return React.createElement(ActivityContext.Provider, {
    value: { activities, addActivity, updateActivity, deleteActivity, getActivitiesForDate, formInitialData, openForm, closeForm }
  }, children);
};

export const useActivities = (): ActivityContextType => {
  const context = useContext(ActivityContext);
  if (!context) {
    throw new Error('useActivities must be used within an ActivityProvider');
  }
  return context;
};