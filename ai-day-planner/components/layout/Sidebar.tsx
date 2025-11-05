
import React, { useState } from 'react';
import { DashboardIcon, UnallocatedIcon, ChatIcon } from '../ui/icons';

type View = 'dashboard' | 'unallocated' | 'chat';

interface SidebarProps {
  currentView: View;
  setCurrentView: (view: View) => void;
}

const NavItem: React.FC<{
  icon: React.ElementType;
  label: string;
  isExpanded: boolean;
  isActive: boolean;
  onClick: () => void;
}> = ({ icon: Icon, label, isExpanded, isActive, onClick }) => {
  return (
    <li
      onClick={onClick}
      className={`
        flex items-center cursor-pointer p-3 my-2 rounded-lg transition-colors duration-200
        ${isActive ? 'bg-highlight text-white' : 'text-text-secondary hover:bg-accent hover:text-text-main'}
      `}
    >
      <Icon className="w-6 h-6 flex-shrink-0" />
      <span className={`ml-4 font-medium transition-opacity duration-200 ${isExpanded ? 'opacity-100' : 'opacity-0 h-0'}`}>
        {label}
      </span>
    </li>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({ currentView, setCurrentView }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <nav
      className={`bg-secondary h-screen flex flex-col justify-between p-3 transition-all duration-300 ease-in-out ${isExpanded ? 'w-64' : 'w-20'}`}
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
    >
      <div>
        <div className="flex items-center justify-center p-3 mb-6">
          <svg className="w-8 h-8 text-highlight" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z" />
          </svg>
          <h1 className={`ml-2 text-xl font-bold text-text-main transition-opacity duration-200 ${isExpanded ? 'opacity-100' : 'opacity-0'}`}>
            DayPlan AI
          </h1>
        </div>
        <ul>
          <NavItem
            icon={DashboardIcon}
            label="Dashboard"
            isExpanded={isExpanded}
            isActive={currentView === 'dashboard'}
            onClick={() => setCurrentView('dashboard')}
          />
          <NavItem
            icon={UnallocatedIcon}
            label="Unallocated"
            isExpanded={isExpanded}
            isActive={currentView === 'unallocated'}
            onClick={() => setCurrentView('unallocated')}
          />
          <NavItem
            icon={ChatIcon}
            label="AI Assistant"
            isExpanded={isExpanded}
            isActive={currentView === 'chat'}
            onClick={() => setCurrentView('chat')}
          />
        </ul>
      </div>
    </nav>
  );
};
