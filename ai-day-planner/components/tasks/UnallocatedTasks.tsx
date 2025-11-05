import React, { useState } from 'react';
import { useActivities } from '../../hooks/useActivities';
import { Activity, Priority } from '../../types';
import { suggestTaskGrouping, suggestSchedule } from '../../services/geminiService';
import { SparklesIcon } from '../ui/icons';
import { Modal } from '../ui/Modal';

const getPriorityStyles = (priority?: Priority) => {
    switch(priority) {
        case 'high': return 'border-red-500 bg-red-500/10 text-red-400';
        case 'medium': return 'border-yellow-500 bg-yellow-500/10 text-yellow-400';
        case 'low': return 'border-blue-500 bg-blue-500/10 text-blue-400';
        default: return 'border-transparent';
    }
}

const TaskCard: React.FC<{ activity: Activity; onEdit: (activity: Activity) => void }> = ({ activity, onEdit }) => {
    const getPriorityHighlightStyles = (priority?: Priority) => {
        switch(priority) {
            case 'high': return 'border-l-red-500 shadow-lg shadow-red-900/40';
            case 'medium': return 'border-l-yellow-500';
            case 'low': return 'border-l-blue-500';
            default: return 'border-l-gray-500';
        }
    };

    return (
        <div className={`bg-accent p-4 rounded-lg border-l-4 transition-transform duration-200 hover:scale-105 ${getPriorityHighlightStyles(activity.priority)}`}>
            <div className="flex justify-between items-start">
                <div>
                    <h3 className="font-bold text-text-main">{activity.title}</h3>
                    <p className="text-sm text-text-secondary mt-1">{activity.description}</p>
                </div>
                <button onClick={() => onEdit(activity)} className="text-sm text-highlight hover:underline flex-shrink-0 ml-2">
                    Schedule
                </button>
            </div>
            <div className="flex items-center flex-wrap gap-2 mt-3 text-xs">
                {activity.duration && <span className="bg-secondary px-2 py-1 rounded-full">{activity.duration} mins</span>}
                {activity.priority && <span className={`px-2 py-1 rounded-full border ${getPriorityStyles(activity.priority)}`}>{activity.priority}</span>}
                {activity.deadline && <span className="text-text-secondary">Due: {new Date(activity.deadline).toLocaleDateString()}</span>}
            </div>
        </div>
    );
};

interface ScheduleSuggestion {
    id: string;
    suggestedStartTime: string;
    rationale: string;
}

export const UnallocatedTasks: React.FC = () => {
    const { activities, getActivitiesForDate, updateActivity, openForm } = useActivities();
    const [aiSuggestion, setAiSuggestion] = useState<string>('');
    const [scheduleSuggestions, setScheduleSuggestions] = useState<ScheduleSuggestion[]>([]);
    const [isSuggestingGrouping, setIsSuggestingGrouping] = useState(false);
    const [isSuggestingSchedule, setIsSuggestingSchedule] = useState(false);

    const unallocated = activities.filter(a => !a.date);

    const handleEditTask = (task: Activity) => {
        // An unallocated task's ID should be simple, but for robustness and
        // consistency with the dashboard, we explicitly get the root ID.
        const rootId = task.id.split('::')[0];
        const activityToEdit = activities.find(a => a.id === rootId);

        // Always open the form with the definitive version from the main activities list.
        if (activityToEdit) {
          openForm(activityToEdit);
        } else {
          // Fallback in case the activity is somehow not in the main list.
          console.warn("Attempted to edit a task from the backlog that was not found in the main state.", task);
          openForm(task);
        }
    };

    const handleGetGrouping = async () => {
        setIsSuggestingGrouping(true);
        setAiSuggestion('');
        const suggestion = await suggestTaskGrouping(unallocated);
        setAiSuggestion(suggestion);
        setIsSuggestingGrouping(false);
    };
    
    const handleGetSchedule = async () => {
        setIsSuggestingSchedule(true);
        setScheduleSuggestions([]);
        const today = new Date();
        const todaysActivities = getActivitiesForDate(today);
        const busySlots = todaysActivities
            .filter(a => a.startTime && a.endTime)
            .map(a => ({ start: a.startTime!, end: a.endTime! }));

        const suggestions: ScheduleSuggestion[] = await suggestSchedule(unallocated, busySlots);
        setScheduleSuggestions(suggestions);
        setIsSuggestingSchedule(false);
    }

    const applySuggestion = (suggestion: ScheduleSuggestion) => {
        const activityToUpdate = unallocated.find(a => a.id === suggestion.id);
        if (activityToUpdate) {
            const [hours, minutes] = suggestion.suggestedStartTime.split(':').map(Number);
            const startTime = new Date();
            startTime.setHours(hours, minutes, 0, 0);
            const endTime = new Date(startTime.getTime() + (activityToUpdate.duration || 0) * 60000);

            updateActivity({
                ...activityToUpdate,
                date: new Date().toISOString().split('T')[0],
                startTime: suggestion.suggestedStartTime,
                endTime: `${String(endTime.getHours()).padStart(2, '0')}:${String(endTime.getMinutes()).padStart(2, '0')}`,
            });
            setScheduleSuggestions(prev => prev.filter(s => s.id !== suggestion.id));
        }
    }

    return (
        <div className="h-full flex flex-col">
            <h1 className="text-3xl font-bold text-text-main mb-6">Task Backlog</h1>
            <div className="mb-6 flex flex-wrap gap-4 justify-end">
                <button
                    onClick={handleGetGrouping}
                    disabled={isSuggestingGrouping || unallocated.length === 0}
                    className="flex items-center bg-highlight disabled:bg-accent text-white font-bold py-2 px-4 rounded-lg transition-colors"
                >
                    <SparklesIcon className="w-5 h-5 mr-2" />
                    {isSuggestingGrouping ? 'Thinking...' : 'AI Grouping'}
                </button>
                <button
                    onClick={handleGetSchedule}
                    disabled={isSuggestingSchedule || unallocated.length === 0}
                    className="flex items-center bg-highlight disabled:bg-accent text-white font-bold py-2 px-4 rounded-lg transition-colors"
                >
                    <SparklesIcon className="w-5 h-5 mr-2" />
                    {isSuggestingSchedule ? 'Scheduling...' : 'AI Schedule Today'}
                </button>
            </div>
            
            {aiSuggestion && (
                <div className="bg-secondary p-6 rounded-xl mb-6 prose prose-invert max-w-none prose-p:text-text-secondary prose-headings:text-text-main">
                    <h2 className="text-xl font-semibold mb-4">AI Grouping Suggestions</h2>
                    <div dangerouslySetInnerHTML={{ __html: aiSuggestion.replace(/\n/g, '<br />') }} />
                </div>
            )}

            {scheduleSuggestions.length > 0 && (
                <Modal title="AI Schedule Suggestions for Today" onClose={() => setScheduleSuggestions([])}>
                    <div className="space-y-4">
                        {scheduleSuggestions.map(suggestion => {
                             const activity = unallocated.find(a => a.id === suggestion.id);
                             if (!activity) return null;
                             return (
                                 <div key={suggestion.id} className="bg-accent p-4 rounded-lg">
                                     <div className="flex justify-between items-center">
                                         <div>
                                             <h4 className="font-bold text-text-main">{activity.title}</h4>
                                             <p className="text-sm text-highlight font-semibold">{suggestion.suggestedStartTime}</p>
                                             <p className="text-xs text-text-secondary mt-1">{suggestion.rationale}</p>
                                         </div>
                                         <button onClick={() => applySuggestion(suggestion)} className="bg-highlight text-white px-3 py-1 rounded-md hover:bg-blue-500 text-sm">
                                             Apply
                                         </button>
                                     </div>
                                 </div>
                             )
                        })}
                    </div>
                </Modal>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {unallocated.map(activity => (
                    <TaskCard key={activity.id} activity={activity} onEdit={handleEditTask} />
                ))}
            </div>

            {unallocated.length === 0 && (
                <div className="text-center py-10">
                    <p className="text-text-secondary">Your backlog is empty. Great job!</p>
                </div>
            )}
        </div>
    );
};