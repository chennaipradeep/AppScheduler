import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Activity, ActivityType, RepeatFrequency, Repetition, Priority, Subtask } from '../../types';
import { useActivities } from '../../hooks/useActivities';
import { TrashIcon } from '../ui/icons';

interface ActivityFormProps {
  initialData?: Partial<Activity>;
  onClose: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const ActivityForm: React.FC<ActivityFormProps> = ({ initialData, onClose }) => {
  const { addActivity, updateActivity, deleteActivity } = useActivities();
  const [formData, setFormData] = useState<Partial<Activity>>({});
  const [endCondition, setEndCondition] = useState<'date' | 'count'>('date');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  
  useEffect(() => {
    // This effect ensures that if the form is re-rendered with new initialData,
    // its internal state is reset to reflect the new data. This prevents stale state.
    // Fix: Explicitly type `newFormData` to ensure `priority` is correctly typed as `Priority`.
    const newFormData: Partial<Activity> = {
        title: '',
        description: '',
        type: ActivityType.Task,
        date: undefined,
        startTime: '',
        endTime: '',
        duration: 30,
        repetition: { frequency: RepeatFrequency.None, daysOfWeek: [] },
        subtasks: [],
        completed: false,
        priority: 'medium',
        ...initialData,
    };
    setFormData(newFormData);
    setEndCondition(initialData?.repetition?.count ? 'count' : 'date');
  }, [initialData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleRepetitionChange = <K extends keyof Repetition>(key: K, value: Repetition[K]) => {
      setFormData(prev => ({
          ...prev,
          repetition: {
              ...(prev.repetition || { frequency: RepeatFrequency.None }),
              [key]: value
          }
      }));
  };

  const handleDayOfWeekToggle = (dayIndex: number) => {
    const currentDays = formData.repetition?.daysOfWeek || [];
    const newDays = currentDays.includes(dayIndex) 
      ? currentDays.filter(d => d !== dayIndex)
      : [...currentDays, dayIndex];
    handleRepetitionChange('daysOfWeek', newDays.sort());
  }
  
  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    let startTime = formData.startTime;
    let endTime = formData.endTime;
    let duration = formData.duration;

    if (name === 'startTime') {
        startTime = value;
    } else if (name === 'endTime') {
        endTime = value;
    } else if (name === 'duration') {
        const newDuration = parseInt(value, 10);
        duration = isNaN(newDuration) ? undefined : newDuration;
    }

    if (startTime && (name === 'startTime' || name === 'duration') && duration !== undefined) {
        const [startH, startM] = startTime.split(':').map(Number);
        const startDate = new Date();
        startDate.setHours(startH, startM, 0, 0);
        const endDate = new Date(startDate.getTime() + duration * 60000);
        endTime = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
    } else if (startTime && endTime && (name === 'startTime' || name === 'endTime')) {
        const [startH, startM] = startTime.split(':').map(Number);
        const [endH, endM] = endTime.split(':').map(Number);
        const start = startH * 60 + startM;
        const end = endH * 60 + endM;
        duration = end > start ? end - start : 0;
    }
    
    setFormData(prev => ({ ...prev, startTime, endTime, duration }));
  };
  
  const handleAddSubtask = () => {
    if (newSubtaskTitle.trim() === '') return;
    const newSubtask: Subtask = {
      id: crypto.randomUUID(),
      title: newSubtaskTitle.trim(),
      completed: false,
    };
    setFormData(prev => ({
      ...prev,
      subtasks: [...(prev.subtasks || []), newSubtask],
    }));
    setNewSubtaskTitle('');
  };

  const handleSubtaskChange = (id: string, newTitle: string) => {
    setFormData(prev => ({
      ...prev,
      subtasks: (prev.subtasks || []).map(st => st.id === id ? { ...st, title: newTitle } : st),
    }));
  };

  const handleSubtaskToggle = (id: string) => {
    setFormData(prev => {
        const newSubtasks = (prev.subtasks || []).map(st => 
            st.id === id ? { ...st, completed: !st.completed } : st
        );
        const allCompleted = newSubtasks.length > 0 && newSubtasks.every(st => st.completed);
        
        return {
            ...prev,
            subtasks: newSubtasks,
            completed: allCompleted,
        };
    });
  };

  const handleRemoveSubtask = (id: string) => {
    setFormData(prev => ({
      ...prev,
      subtasks: (prev.subtasks || []).filter(st => st.id !== id),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title?.trim()) return;

    // Construct a well-formed payload to prevent saving incomplete objects.
    // This is more robust than relying on the partial `formData` state.
    const activityPayload: Omit<Activity, 'id'> = {
      title: formData.title.trim(),
      description: formData.description || '',
      type: formData.type || ActivityType.Task,
      date: formData.date || undefined,
      startTime: formData.startTime || undefined,
      endTime: formData.endTime || undefined,
      duration: formData.duration,
      subtasks: formData.subtasks || [],
      repetition: {
        frequency: RepeatFrequency.None,
        ...(formData.repetition || {}),
      },
      completed: formData.completed || false,
      deadline: formData.deadline || undefined,
      priority: formData.priority || 'medium',
    };

    // Clean up repetition data based on selections
    if (activityPayload.repetition.frequency !== RepeatFrequency.None) {
      if (endCondition === 'date') {
        activityPayload.repetition.count = undefined;
      } else {
        activityPayload.repetition.endDate = undefined;
      }
    } else {
      // Ensure no dangling repetition data is saved
      activityPayload.repetition = { frequency: RepeatFrequency.None };
    }

    if (formData.id) {
      updateActivity({ ...activityPayload, id: formData.id });
    } else {
      addActivity(activityPayload);
    }
    onClose();
  };

  const handleDelete = async () => {
    if (!formData.id) return;

    const rootId = formData.id.split('::')[0];
    
    const isRecurring = formData.repetition?.frequency && formData.repetition.frequency !== RepeatFrequency.None;

    const confirmationMessage = isRecurring
      ? 'Are you sure you want to delete this activity and all of its future occurrences?'
      : 'Are you sure you want to delete this activity? This action cannot be undone.';

    if (window.confirm(confirmationMessage)) {
        await deleteActivity(rootId);
        onClose();
    }
  };

  const isRecurring = formData.repetition?.frequency !== RepeatFrequency.None;
  const isEditing = !!initialData?.id;

  return (
    <Modal title={isEditing ? 'Edit Activity' : 'Add Activity'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Basic Info */}
        <input type="text" name="title" placeholder="Title" value={formData.title || ''} onChange={handleChange} className="w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight" required />
        <textarea name="description" placeholder="Description" value={formData.description || ''} onChange={handleChange} rows={3} className="w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight"></textarea>
        
        <div className="grid grid-cols-2 gap-4">
            <select name="type" value={formData.type} onChange={handleChange} className="w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight">
                {Object.values(ActivityType).map(type => <option key={type} value={type}>{type}</option>)}
            </select>
            <select name="priority" value={formData.priority} onChange={handleChange} className="w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight">
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
            </select>
        </div>
        
        {/* Scheduling */}
        <div className="border-t border-accent pt-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium text-text-secondary">Date</label>
                    <input type="date" name="date" value={formData.date || ''} onChange={handleChange} className="mt-1 w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight" />
                </div>
                <div>
                    <label className="block text-sm font-medium text-text-secondary">Deadline</label>
                    <input type="date" name="deadline" value={formData.deadline || ''} onChange={handleChange} className="mt-1 w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight" />
                </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
                <div>
                    <label className="block text-sm font-medium text-text-secondary">Start Time</label>
                    <input type="time" name="startTime" value={formData.startTime || ''} onChange={handleTimeChange} className="mt-1 w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight" />
                </div>
                <div>
                    <label className="block text-sm font-medium text-text-secondary">End Time</label>
                    <input type="time" name="endTime" value={formData.endTime || ''} onChange={handleTimeChange} className="mt-1 w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight" />
                </div>
                 <div>
                    <label className="block text-sm font-medium text-text-secondary">Duration (min)</label>
                    <input type="number" name="duration" value={formData.duration || ''} onChange={handleTimeChange} className="mt-1 w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight" />
                </div>
            </div>
        </div>
        
        {/* Subtasks */}
        {formData.type === ActivityType.Task && (
          <div className="border-t border-accent pt-4 space-y-4">
            <label className="block text-sm font-medium text-text-secondary">Subtasks</label>
            <div className="space-y-2">
              {(formData.subtasks || []).map((subtask) => (
                <div key={subtask.id} className={`flex items-center gap-2 transition-opacity ${subtask.completed ? 'opacity-70' : 'opacity-100'}`}>
                  <input
                    type="checkbox"
                    checked={subtask.completed}
                    onChange={() => handleSubtaskToggle(subtask.id)}
                    className="h-5 w-5 rounded bg-accent border-gray-600 text-highlight focus:ring-highlight"
                  />
                  <input
                    type="text"
                    value={subtask.title}
                    onChange={(e) => handleSubtaskChange(subtask.id, e.target.value)}
                    className={`flex-1 bg-transparent border-b border-accent focus:border-highlight focus:outline-none py-1 transition-colors ${subtask.completed ? 'line-through text-text-secondary' : 'text-text-main'}`}
                  />
                  <button type="button" onClick={() => handleRemoveSubtask(subtask.id)} className="text-text-secondary hover:text-red-500">
                    <TrashIcon className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Add a new subtask..."
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyPress={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddSubtask(); }}}
                className="flex-1 bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight px-3 py-2"
              />
              <button type="button" onClick={handleAddSubtask} className="bg-highlight text-white px-4 py-2 rounded-md hover:bg-blue-500">
                Add
              </button>
            </div>
          </div>
        )}

        {/* Recurrence */}
        <div className="border-t border-accent pt-4 space-y-4">
            <div>
                <label className="block text-sm font-medium text-text-secondary">Repeat</label>
                <select name="frequency" value={formData.repetition?.frequency} onChange={e => handleRepetitionChange('frequency', e.target.value as RepeatFrequency)} className="mt-1 w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight">
                    {Object.values(RepeatFrequency).map(freq => <option key={freq} value={freq}>{freq}</option>)}
                </select>
            </div>
            
            {isRecurring && formData.repetition?.frequency === RepeatFrequency.Weekly && (
                <div>
                    <label className="block text-sm font-medium text-text-secondary">On Days</label>
                    <div className="flex justify-center gap-1 mt-2">
                        {WEEKDAYS.map((day, index) => (
                            <button type="button" key={day} onClick={() => handleDayOfWeekToggle(index)} className={`w-10 h-10 rounded-full text-sm font-semibold transition-colors ${formData.repetition?.daysOfWeek?.includes(index) ? 'bg-highlight text-white' : 'bg-accent hover:bg-gray-600'}`}>{day}</button>
                        ))}
                    </div>
                </div>
            )}

            {isRecurring && (
                <div className="space-y-2">
                    <label className="block text-sm font-medium text-text-secondary">Ends</label>
                    <div className="flex gap-4">
                       <label className="flex items-center"><input type="radio" name="endCondition" value="date" checked={endCondition === 'date'} onChange={() => setEndCondition('date')} className="mr-2" /> On a date</label>
                       <label className="flex items-center"><input type="radio" name="endCondition" value="count" checked={endCondition === 'count'} onChange={() => setEndCondition('count')} className="mr-2" /> After</label>
                    </div>
                    {endCondition === 'date' ? (
                        <input type="date" value={formData.repetition?.endDate || ''} onChange={e => handleRepetitionChange('endDate', e.target.value)} className="w-full bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight" />
                    ) : (
                       <div className="flex items-center gap-2">
                         <input type="number" value={formData.repetition?.count || ''} onChange={e => handleRepetitionChange('count', parseInt(e.target.value, 10))} className="w-24 bg-accent border-gray-600 rounded-md shadow-sm text-text-main focus:ring-highlight focus:border-highlight" />
                         <span>occurrences</span>
                       </div>
                    )}
                </div>
            )}

        </div>

        <div className="flex justify-between items-center pt-4">
          <div>
            {isEditing && (
              <button
                type="button"
                onClick={handleDelete}
                className="flex items-center bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 transition-colors"
                aria-label="Delete activity"
              >
                <TrashIcon className="w-5 h-5 mr-2" />
                Delete
              </button>
            )}
          </div>
          <div className="flex space-x-3">
            <button type="button" onClick={onClose} className="bg-accent text-text-main px-4 py-2 rounded-md hover:bg-gray-600">Cancel</button>
            <button type="submit" className="bg-highlight text-white px-4 py-2 rounded-md hover:bg-blue-500">
              {isEditing ? 'Save Changes' : 'Add Activity'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
