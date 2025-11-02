import React, { useState, useEffect } from 'react';
import { useLanguage } from './contexts/LanguageContext';
import { useAuth } from './contexts/AuthContext';
import { useApiKey } from './contexts/ApiKeyContext';
import type { Tab } from './types';
import EaStory from './components/CtStory';
import AuthPage from './components/AuthPage';
import { Spinner } from './components/Spinner';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import EaGenerate from './components/CtGenerate';
import TikTokAffiliateGenerator from './components/TikTokAffiliateGenerator';
import VoiceGenerator from './components/VoiceGenerator';
import ProductPhotoshoot from './components/ProductPhotoshoot';
import SettingsModal from './components/SettingsModal';
import UserManagement from './components/UserManagement';


const TAB_TITLES: Record<Tab, string> = {
  dashboard: 'Dashboard',
  videoPrompt: 'EA Story',
  ctGenerate: 'EA Generate',
  tiktokAffiliate: 'EA Image Mixer',
  voiceGenerator: 'EA Voice',
  productPhotoshoot: 'EA Photoshoot',
  userManagement: 'User Management',
};


export default function App() {
  const { t } = useLanguage();
  const { user, loading: authLoading, logout } = useAuth();
  const { isInitializing: apiKeyInitializing } = useApiKey();
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  
  const loading = authLoading || apiKeyInitializing;

  if (loading) {
    return (
        <div className="flex h-screen w-screen items-center justify-center bg-slate-950">
            <Spinner className="h-10 w-10" />
        </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard />;
      case 'ctGenerate':
        return <EaGenerate />;
      case 'videoPrompt':
        return <EaStory />;
      case 'tiktokAffiliate':
        return <TikTokAffiliateGenerator />;
      case 'voiceGenerator':
        return <VoiceGenerator />;
      case 'productPhotoshoot':
        return <ProductPhotoshoot />;
      case 'userManagement':
        return <UserManagement />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <>
      <div className="text-slate-300 font-sans flex h-screen overflow-hidden">
        <Sidebar 
          user={user} 
          logout={logout} 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
          onSettingsClick={() => setIsSettingsModalOpen(true)}
        />
        {/* Overlay for mobile when sidebar is open */}
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/60 z-30 md:hidden"
            onClick={() => setIsSidebarOpen(false)}
            aria-hidden="true"
          ></div>
        )}
        <main className="flex-1 flex flex-col overflow-y-hidden">
          <header className="p-6 border-b border-slate-800 flex-shrink-0 flex items-center gap-4 bg-slate-950/70 backdrop-blur-sm">
            <button
              className="md:hidden text-slate-400 hover:text-white"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
            </button>
            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-yellow-400 to-blue-400">
              {TAB_TITLES[activeTab]}
            </h1>
          </header>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            {renderContent()}
          </div>
        </main>
      </div>
      <SettingsModal 
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
      />
    </>
  );
}
