import React from 'react';
import type { LocalUser } from '../types';
import type { Tab } from '../types';
import { 
    DashboardIcon, 
    GenerationSuiteIcon, 
    SettingsIcon, 
    UserIcon, LogoutIcon, TikTokIcon, VoiceGeneratorIcon,
    CameraIcon, EaStoryIcon,
    UsersIcon
} from './icons';
import { useApiKey } from '../contexts/ApiKeyContext';

interface SidebarProps {
  user: LocalUser;
  logout: () => void;
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  onSettingsClick: () => void;
}

const NavItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  isActive?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}> = ({ icon, label, isActive, onClick, disabled }) => {
  const baseClasses = "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors w-full text-left";
  const activeClasses = "bg-blue-500/10 text-blue-300 font-semibold border-l-2 border-blue-400";
  const inactiveClasses = "text-gray-400 hover:bg-slate-700/60 hover:text-gray-200";
  const disabledClasses = "text-gray-500 cursor-not-allowed";

  const getClasses = () => {
    if (disabled) return `${baseClasses} ${disabledClasses}`;
    if (isActive) return `${baseClasses} ${activeClasses} pl-[10px]`;
    return `${baseClasses} ${inactiveClasses}`;
  };

  return (
    <button onClick={onClick} className={getClasses()} disabled={disabled}>
      <span className="w-5 h-5">{icon}</span>
      <span>{label}</span>
    </button>
  );
};

const SectionHeader: React.FC<{ label: string }> = ({ label }) => (
  <h3 className="px-3 pt-4 pb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
    {label}
  </h3>
);

const Sidebar: React.FC<SidebarProps> = ({ user, logout, activeTab, setActiveTab, isOpen, setIsOpen, onSettingsClick }) => {
  const { isApiKeySet } = useApiKey();
  
  const handleNavItemClick = (tab: Tab) => {
    setActiveTab(tab);
    setIsOpen(false);
  };

  return (
    <aside className={`w-64 bg-slate-900 flex flex-col flex-shrink-0 border-r border-slate-800 
                       transition-transform transform duration-300 ease-in-out
                       fixed md:relative md:translate-x-0 h-full z-40 
                       ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      {/* Header */}
      <div className="flex items-center justify-between h-20 px-4 border-b border-slate-800 flex-shrink-0">
         <div className="flex items-center gap-3">
            <img src="/ea-studio-logo.png" alt="EA Studio Logo" className="w-9 h-9" />
            <div>
                <h1 className="text-md font-bold text-white leading-tight">EA Studio</h1>
                <p className="text-xs text-slate-400 leading-tight">Creative AI Suite</p>
            </div>
        </div>
        <button 
            className="md:hidden text-slate-400 hover:text-white"
            onClick={() => setIsOpen(false)}
            aria-label="Close sidebar"
        >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
      </div>
      
      {/* User Welcome */}
      <div className="px-4 py-4 border-b border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-3">
              <UserIcon className="w-6 h-6 text-slate-400" />
              <div>
                  <p className="text-sm font-medium text-slate-300">Welcome,</p>
                  <p className="text-sm font-semibold text-white truncate">{user.email}</p>
              </div>
          </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        <ul className="space-y-1">
          <li><NavItem icon={<DashboardIcon />} label="Dashboard" isActive={activeTab === 'dashboard'} onClick={() => handleNavItemClick('dashboard')} /></li>
          
          {user.role === 'superadmin' && (
            <>
              <li><SectionHeader label="Admin" /></li>
              <li><NavItem icon={<UsersIcon />} label="User Management" isActive={activeTab === 'userManagement'} onClick={() => handleNavItemClick('userManagement')} /></li>
            </>
          )}

          <li><SectionHeader label="Generation Suite" /></li>
          <li><NavItem icon={<CameraIcon />} label="EA Photoshoot" isActive={activeTab === 'productPhotoshoot'} onClick={() => handleNavItemClick('productPhotoshoot')} /></li>
          <li><NavItem icon={<GenerationSuiteIcon />} label="EA Generate" isActive={activeTab === 'ctGenerate'} onClick={() => handleNavItemClick('ctGenerate')} /></li>
          <li><NavItem icon={<TikTokIcon />} label="EA Image Mixer" isActive={activeTab === 'tiktokAffiliate'} onClick={() => handleNavItemClick('tiktokAffiliate')} /></li>
          <li><NavItem icon={<VoiceGeneratorIcon />} label="EA Voice" isActive={activeTab === 'voiceGenerator'} onClick={() => handleNavItemClick('voiceGenerator')} /></li>
          <li><NavItem icon={<EaStoryIcon />} label="EA Story" isActive={activeTab === 'videoPrompt'} onClick={() => handleNavItemClick('videoPrompt')} /></li>
        </ul>
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t border-slate-800 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
                <button onClick={onSettingsClick} className="relative p-2 rounded-md text-slate-400 hover:bg-slate-700 hover:text-white transition-colors" title="API Key Settings">
                    <SettingsIcon className="w-5 h-5" />
                    <span className={`absolute top-1 right-1 block h-2.5 w-2.5 rounded-full ${isApiKeySet ? 'bg-green-500' : 'bg-red-500'} ring-2 ring-slate-900`}></span>
                </button>
                <button className="p-2 rounded-md text-slate-400 hover:bg-slate-700 hover:text-white transition-colors" title="Profile (Coming Soon)" disabled>
                    <UserIcon className="w-5 h-5" />
                </button>
            </div>
            <button onClick={logout} className="p-2 rounded-md text-slate-400 hover:bg-red-600/80 hover:text-white transition-colors" title="Logout">
                <LogoutIcon className="w-5 h-5" />
            </button>
          </div>
      </div>
    </aside>
  );
};

export default Sidebar;
