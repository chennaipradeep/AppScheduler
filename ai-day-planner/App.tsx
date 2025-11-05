
import React, { useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Dashboard } from './components/dashboard/Dashboard';
import { UnallocatedTasks } from './components/tasks/UnallocatedTasks';
import { Chatbot } from './components/chatbot/Chatbot';
import { ActivityProvider, useActivities } from './hooks/useActivities';
import { AddIcon } from './components/ui/icons';
import { ActivityForm } from './components/tasks/ActivityForm';

type View = 'dashboard' | 'unallocated' | 'chat';

const AppContent: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const { formInitialData, openForm, closeForm } = useActivities();

  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard />;
      case 'unallocated':
        return <UnallocatedTasks />;
      case 'chat':
        return <Chatbot />;
      default:
        return <Dashboard />;
    }
  };

  return (
      <div className="flex h-screen w-full bg-primary font-sans">
        <Sidebar currentView={currentView} setCurrentView={setCurrentView} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
          {renderView()}
        </main>
        <div className="fixed bottom-8 right-8 z-50">
          <button
            onClick={() => openForm()}
            className="bg-highlight hover:bg-blue-500 text-white rounded-full p-4 shadow-lg transform hover:scale-110 transition-transform duration-200"
            aria-label="Add Activity"
          >
            <AddIcon className="w-8 h-8" />
          </button>
        </div>
        {formInitialData && <ActivityForm initialData={formInitialData} onClose={closeForm} />}
      </div>
  );
}

const App: React.FC = () => {
  return (
    <ActivityProvider>
      <AppContent />
    </ActivityProvider>
  );
};

export default App;
