
import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab }) => {
  return (
    <div className="layout-wrapper min-h-screen flex flex-col pb-24 md:pb-0 md:pr-64">
      {/* Desktop Sidebar */}
      <aside className="fixed top-0 right-0 h-full w-64 bg-slate-900 text-white hidden md:flex flex-col p-6 z-50">
        <h1 className="text-2xl font-bold mb-10 text-emerald-400">WealthManager</h1>
        <nav className="space-y-4">
          <NavItem icon="📊" label="الرئيسية" active={activeTab === 'home'} onClick={() => setActiveTab('home')} />
          <NavItem icon="🛠️" label="الميزانية" active={activeTab === 'budget'} onClick={() => setActiveTab('budget')} />
          <NavItem icon="📝" label="المصروفات" active={activeTab === 'spend'} onClick={() => setActiveTab('spend')} />
          <NavItem icon="🤝" label="الديون" active={activeTab === 'debts'} onClick={() => setActiveTab('debts')} />
          <NavItem icon="🎁" label="المكافآت" active={activeTab === 'bonus'} onClick={() => setActiveTab('bonus')} />
          <NavItem icon="📄" label="التقارير" active={activeTab === 'reports'} onClick={() => setActiveTab('reports')} />
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 max-w-5xl mx-auto w-full">
        {children}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around p-3 md:hidden z-50 pb-6 shadow-lg">
        <MobileNavItem icon="📊" label="الرئيسية" active={activeTab === 'home'} onClick={() => setActiveTab('home')} />
        <MobileNavItem icon="🛠️" label="الميزانية" active={activeTab === 'budget'} onClick={() => setActiveTab('budget')} />
        <MobileNavItem icon="📝" label="صرف" active={activeTab === 'spend'} onClick={() => setActiveTab('spend')} />
        <MobileNavItem icon="🤝" label="ديون" active={activeTab === 'debts'} onClick={() => setActiveTab('debts')} />
        <MobileNavItem icon="🎁" label="مكافآت" active={activeTab === 'bonus'} onClick={() => setActiveTab('bonus')} />
        <MobileNavItem icon="📄" label="تقارير" active={activeTab === 'reports'} onClick={() => setActiveTab('reports')} />
      </nav>
    </div>
  );
};

const NavItem = ({ icon, label, active, onClick }: { icon: string, label: string, active: boolean, onClick: () => void }) => (
  <button onClick={onClick} className={`flex items-center space-x-reverse space-x-3 w-full p-3 rounded-xl transition-all text-right ${active ? 'bg-emerald-500 text-white shadow-lg' : 'hover:bg-slate-800 text-slate-300'}`}>
    <span className="text-xl">{icon}</span>
    <span className="font-bold">{label}</span>
  </button>
);

const MobileNavItem = ({ icon, label, active, onClick }: { icon: string, label: string, active: boolean, onClick: () => void }) => (
  <button onClick={onClick} className={`flex flex-col items-center space-y-1 px-3 py-1 transition-all ${active ? 'text-emerald-600 scale-105' : 'text-slate-400'}`}>
    <span className="text-2xl">{icon}</span>
    <span className="text-[9px] font-bold">{label}</span>
  </button>
);
