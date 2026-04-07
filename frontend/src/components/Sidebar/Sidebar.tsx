import React from 'react';
// @ts-ignore
import logo from '../../assets/images/logo-nba.svg';

interface TopNavProps {
  activeNav: 'workspace' | 'automation';
  onNavChange: (nav: 'workspace' | 'automation') => void;
}

const TopNav: React.FC<TopNavProps> = ({ activeNav, onNavChange }) => {
  return (
    <header className="h-14 flex items-center justify-between px-5 bg-[#0A0A0A] shrink-0 border-b border-white/5">
      {/* Logo */}
      <div className="flex items-center gap-3">
        <img src={logo} alt="NBA Logo" className="h-6 w-auto" />
        <span className="text-sm font-semibold text-white tracking-tight">NBA Content Factory</span>
      </div>

      {/* Navigation */}
      <nav className="flex items-center bg-[#141414] rounded-xl p-1">
        {[
          { id: 'workspace' as const, label: '工作台' },
          { id: 'automation' as const, label: 'NBA Bot' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => onNavChange(item.id)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              activeNav === item.id
                ? 'bg-white text-[#0A0A0A]'
                : 'text-[#666666] hover:text-[#A0A0A0]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Settings */}
      <button className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#141414] text-[#666666] hover:text-[#A0A0A0] transition-colors">
        <i className="ri-settings-line text-lg"></i>
      </button>
    </header>
  );
};

export default TopNav;