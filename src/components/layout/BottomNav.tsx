import React, { useState } from 'react';
import { useLab } from '../../context/LabContext';
import { APP_THEMES, AppThemeId } from '../../types/theme';
import { 
  LayoutDashboard, 
  Users, 
  FileText, 
  FlaskConical, 
  Menu,
  Stethoscope,
  CreditCard,
  Settings,
  FolderArchive,
  X,
  Headphones
} from 'lucide-react';
import { ContactUsModal } from '../common/ContactUsModal';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, settings, t } = useLab();
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const currentThemeId = (settings.theme || 'emerald-teal') as AppThemeId;
  const currentThemeObj = APP_THEMES[currentThemeId] || APP_THEMES['emerald-teal'];

  const mainTabs = [
    { id: 'dashboard', label: t('dashboard'), icon: LayoutDashboard },
    { id: 'patients', label: t('patients'), icon: Users },
    { id: 'reports', label: t('reports'), icon: FileText },
    { id: 'tests', label: t('tests'), icon: FlaskConical },
  ];

  const moreItems = [
    { id: 'account', label: 'Account / Sessions', icon: FolderArchive, desc: 'Financial year sessions (1 Apr - 31 Mar)' },
    { id: 'doctors', label: t('doctors'), icon: Stethoscope, desc: 'Manage referring doctors' },
    { id: 'billing', label: t('billing'), icon: CreditCard, desc: 'Collections & receipts' },
    { id: 'settings', label: t('settings'), icon: Settings, desc: 'Report, page layout, users & app settings' },
    { id: 'contact-us', label: 'Contact Us', icon: Headphones, desc: 'Official Support: shilusingh987@gmail.com', isAction: true },
  ];

  const handleSelectMore = (tabId: string) => {
    if (tabId === 'contact-us') {
      setIsContactOpen(true);
      setMoreDrawerOpen(false);
      return;
    }
    setActiveTab(tabId);
    setMoreDrawerOpen(false);
  };

  const isMoreActive = moreItems.some((item) => item.id === activeTab) || ['user-settings', 'app-settings'].includes(activeTab);

  return (
    <>
      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-lg pb-safe">
        <div className="grid grid-cols-5 h-14 items-center">
          {mainTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setMoreDrawerOpen(false);
                }}
                style={isActive ? { color: currentThemeObj.primary } : undefined}
                className={`flex flex-col items-center justify-center h-full transition-colors ${
                  isActive ? 'font-semibold' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-2'}`} />
                <span className="text-[10px] mt-0.5 tracking-tight truncate max-w-[64px]">
                  {tab.label}
                </span>
              </button>
            );
          })}

          {/* More trigger */}
          <button
            onClick={() => setMoreDrawerOpen(true)}
            style={isMoreActive ? { color: currentThemeObj.primary } : undefined}
            className={`flex flex-col items-center justify-center h-full transition-colors ${
              isMoreActive ? 'font-semibold' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 tracking-tight">
              {t('more')}
            </span>
          </button>
        </div>
      </nav>

      {/* More Bottom Sheet Drawer */}
      {moreDrawerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40 backdrop-blur-xs">
          <div 
            className="absolute inset-0" 
            onClick={() => setMoreDrawerOpen(false)}
          />
          <div className="relative bg-white rounded-t-2xl p-4 shadow-2xl border-t border-slate-200 z-10 animate-in slide-in-from-bottom duration-200 max-h-[80vh] overflow-y-auto">
            {/* Grab handle */}
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3" />
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-2">
              <h3 className="text-sm font-semibold text-slate-800">
                LabNexus Pro Navigation
              </h3>
              <button 
                onClick={() => setMoreDrawerOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 py-2">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelectMore(item.id)}
                    className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${
                      isActive 
                        ? 'border-teal-600 bg-teal-50/70 text-teal-900' 
                        : 'border-slate-200 hover:border-slate-300 bg-slate-50/50 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className={`p-2 rounded-lg shrink-0 ${isActive ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.label}</div>
                      <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Contact Us Modal */}
      <ContactUsModal 
        isOpen={isContactOpen} 
        onClose={() => setIsContactOpen(false)} 
      />
    </>
  );
};
