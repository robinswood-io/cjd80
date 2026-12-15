export interface CategoryFormData {
  name: string;
  description: string;
  icon: string;
  color: string;
  order: number;
  isActive: boolean;
}

export interface ToolFormData {
  name: string;
  description: string;
  categoryId: string | null;
  logoUrl: string;
  price: string;
  link: string;
  tags: string[];
  isFeatured: boolean;
  isActive: boolean;
  order: number;
}

export const defaultCategoryForm: CategoryFormData = {
  name: '',
  description: '',
  icon: 'Wrench',
  color: '#10b981',
  order: 0,
  isActive: true,
};

export const defaultToolForm: ToolFormData = {
  name: '',
  description: '',
  categoryId: null,
  logoUrl: '',
  price: '',
  link: '',
  tags: [],
  isFeatured: false,
  isActive: true,
  order: 0,
};

export const ICON_OPTIONS = [
  'Wrench',
  'Users',
  'Calendar',
  'ChartBar',
  'Lightbulb',
  'Briefcase',
  'Globe',
  'Shield',
  'Zap',
  'Target',
  'TrendingUp',
  'Award',
];
