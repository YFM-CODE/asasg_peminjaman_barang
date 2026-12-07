import React from 'react';
import { NavLink } from './NavLink';

interface ResponsiveNavLinkProps {
  to: string;
  icon: React.ReactNode;
  label: string;
  onNavigate?: () => void;
}

export const ResponsiveNavLink: React.FC<ResponsiveNavLinkProps> = ({
  to,
  icon,
  label,
  onNavigate,
}) => <NavLink to={to} icon={icon} label={label} onClick={onNavigate} />;
