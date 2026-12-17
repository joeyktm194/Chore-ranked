import {
  Bath, BedDouble, Bike, Book, Brush, Car, CookingPot, Dog, Droplets, Dumbbell, Flower2, Footprints, Monitor,
  Recycle, Shirt, ShoppingBasket, Shovel, Sparkles, SprayCan, Sprout, Timer, Trash2, Utensils, WashingMachine, Wind,
  type LucideIcon,
} from 'lucide-react';

export const ICONS: Record<string, LucideIcon> = {
  shirt: Shirt,
  'bed-double': BedDouble,
  wind: Wind,
  footprints: Footprints,
  utensils: Utensils,
  monitor: Monitor,
  'trash-2': Trash2,
  'washing-machine': WashingMachine,
  droplets: Droplets,
  sprout: Sprout,
  timer: Timer,
  sparkles: Sparkles,
  'spray-can': SprayCan,
  brush: Brush,
  bath: Bath,
  'cooking-pot': CookingPot,
  'shopping-basket': ShoppingBasket,
  recycle: Recycle,
  dog: Dog,
  bike: Bike,
  dumbbell: Dumbbell,
  book: Book,
  car: Car,
  'flower-2': Flower2,
  shovel: Shovel,
};

export function TaskIcon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  const Icon = ICONS[name] ?? Sparkles;
  return <Icon size={size} strokeWidth={1.75} className={className} aria-hidden />;
}
