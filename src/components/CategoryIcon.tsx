import {Activity, Bell, Droplets, Eye, Wind} from 'lucide-react';
import {HabitCategory} from '../types/habit';

interface CategoryIconProps {
  category: HabitCategory;
  className?: string;
}

export function CategoryIcon({category, className = 'w-5 h-5'}: CategoryIconProps) {
  switch (category) {
    case 'eye-care':
      return <Eye className={className} aria-hidden="true" />;
    case 'hydration':
      return <Droplets className={className} aria-hidden="true" />;
    case 'posture':
      return <Activity className={className} aria-hidden="true" />;
    case 'mindfulness':
      return <Wind className={className} aria-hidden="true" />;
    default:
      return <Bell className={className} aria-hidden="true" />;
  }
}
