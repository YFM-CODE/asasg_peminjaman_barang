import React from 'react';
import { NavLink as RouterNavLink } from 'react-router-dom';

interface NavLinkProps {
  to: string;
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
}

export const NavLink: React.FC<NavLinkProps> = ({ to, icon, label, onClick }) => (
  <RouterNavLink
    to={to}
    end={to === '/admin' || to === '/petugas' || to === '/peminjam'}
    onClick={onClick}
    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
  >
    {icon}
    <span>{label}</span>
  </RouterNavLink>
);
