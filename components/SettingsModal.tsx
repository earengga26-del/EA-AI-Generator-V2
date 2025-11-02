import React, { useState, useEffect } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useApiKey } from '../contexts/ApiKeyContext';
import { SettingsIcon, CheckCircleIcon, ExclamationCircleIcon, EyeIcon, EyeOffIcon, XIcon } from './icons';
import Button from './Button';
import { validateApiKey } from '../services/geminiService';
import { Spinner } from './Spinner';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ValidationStatus = 'idle' | 'testing' | 'valid' | 'invalid';

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const { apiKey, setApiKey, deleteApiKey, isApiKeySet } = useApiKey();
  const [localApiKey, setLocalApiKey] = useState(apiKey);
  const [validationStatus, setValidationStatus] = useState<ValidationStatus>('idle');
  const [isKeyVisible, setIsKeyVisible] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setLocalApiKey(apiKey);
    setValidationStatus('idle');
  }, [apiKey, isOpen]);
  
  useEffect(() => {
    if (saveSuccess) {
      const timer = setTimeout(() => setSaveSuccess(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [saveSuccess]);

  const handleTestKey = async () => {
    if (!localApiKey.trim()) {
        setValidationStatus('invalid');
        return;
    }
    setValidationStatus('testing');
    const isValid = await validateApiKey(localApiKey);
    setValidationStatus(isValid ? 'valid' : 'invalid');
  };

  const handleSave = () => {
    setApiKey(localApiKey);
    setValidationStatus('idle');
    setSaveSuccess(true);
  };
  
  const handleDelete = () => {
      if (window.confirm('Are you sure you want to delete your API Key?')) {
        deleteApiKey();
        setLocalApiKey('');
        setValidationStatus('idle');
      }
  };

  const renderValidationStatus = () => {
      switch (validationStatus) {
        case 'testing':
          return <div className="flex items-center gap-2 text-sm text-yellow-400"><Spinner className="w-4 h-4" /><span>{t('apiKeyTesting')}</span></div>;
        case 'valid':
          return <div className="flex items-center gap-2 text-sm text-green-400"><CheckCircleIcon className="w-5 h-5" /><span>{t('apiKeyValid')}</span></div>;
        case 'invalid':
          return <div className="flex items-center gap-2 text-sm text-red-400"><ExclamationCircleIcon className="w-5 h-5" /><span>{t('apiKeyInvalid')}</span></div>;
        default:
          return isApiKeySet ? 
            <div className="flex items-center gap-2 text-sm text-green-400">
                <CheckCircleIcon className="w-5 h-5" />
                <span>API Key Active (****{apiKey.slice(-4)})</span>
            </div>
            : 
            <div className="flex items-center gap-2 text-sm text-yellow-400">
                <ExclamationCircleIcon className="w-5 h-5" />
                <span>No API Key set.</span>
            </div>;
      }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in-fast" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bg-slate-800 rounded-lg shadow-xl w-full max-w-md m-4 p-6 border border-slate-700 text-slate-200" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-3"><SettingsIcon className="w-6 h-6" />API Key Management</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><XIcon className="w-6 h-6" /></button>
        </div>
        <div className="space-y-4">
            <div>
              <label htmlFor="api-key-input" className="block text-sm font-medium text-slate-300 mb-2">{t('apiKeyLabel')}</label>
              <div className="relative">
                <input 
                  type={isKeyVisible ? 'text' : 'password'}
                  id="api-key-input"
                  value={localApiKey}
                  onChange={(e) => { setLocalApiKey(e.target.value); setValidationStatus('idle'); }}
                  placeholder={t('apiKeyPlaceholder')}
                  className="w-full bg-slate-900/80 border border-slate-700 text-white rounded-lg py-2.5 pl-3 pr-10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button type="button" onClick={() => setIsKeyVisible(!isKeyVisible)} className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-white">
                    {isKeyVisible ? <EyeOffIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                </button>
              </div>
               <p className="text-xs text-slate-500 mt-2">Your API key is stored securely in your browser's local storage and is never sent anywhere except to the Google AI API.</p>
            </div>
            <div className="h-6 flex items-center">{renderValidationStatus()}</div>
            <div className="pt-4 grid grid-cols-2 gap-3">
              <Button onClick={handleSave} disabled={!localApiKey.trim() || localApiKey === apiKey}>
                {saveSuccess ? 'Saved!' : 'Save API Key'}
              </Button>
              <Button onClick={handleTestKey} variant="secondary" disabled={!localApiKey.trim() || validationStatus === 'testing'}>
                {t('testApiKeyButton')}
              </Button>
            </div>
            {isApiKeySet && (
                 <div className="pt-4 border-t border-slate-700">
                    <Button onClick={handleDelete} className="w-full !bg-red-600/20 !border-red-500/30 !text-red-400 hover:!bg-red-500/30 hover:!border-red-500/50">
                        Delete API Key
                    </Button>
                 </div>
            )}
        </div>
      </div>
      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .animate-fade-in-fast { animation: fadeIn 0.2s ease-out; }
      `}</style>
    </div>
  );
};
   
export default SettingsModal;