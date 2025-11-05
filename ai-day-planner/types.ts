export enum ActivityType {
  Task = 'TASK',
  Reminder = 'REMINDER',
  Activity = 'ACTIVITY',
}

export enum RepeatFrequency {
  None = 'NONE',
  Daily = 'DAILY',
  Weekdays = 'WEEKDAYS',
  Weekly = 'WEEKLY',
  Monthly = 'MONTHLY',
  Yearly = 'YEARLY',
}

export type Priority = 'low' | 'medium' | 'high';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Repetition {
  frequency: RepeatFrequency;
  endDate?: string; // ISO date string for end condition
  count?: number; // Number of occurrences for end condition
  daysOfWeek?: number[]; // For weekly repetition, 0 (Sun) to 6 (Sat)
  exceptions?: string[]; // Array of ISO date strings to skip
}

export interface Activity {
  id: string;
  title: string;
  description?: string;
  type: ActivityType;
  date?: string; // Start date for the activity or series
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  duration?: number; // in minutes
  subtasks: Subtask[];
  repetition: Repetition;
  completed: boolean;
  deadline?: string; // ISO date string
  priority?: Priority;
  progress?: number; // 0-100
}