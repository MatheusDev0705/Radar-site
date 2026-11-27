import {
  Activity, AirVent, Anvil, Apple, Baby, Bath, Beef, Beer, BookOpen, Brain, BrickWall,
  Calculator, Camera, CarFront, CircleDot, Cog, Croissant, Dog, Droplets, Dumbbell, Eye,
  FileText, Flower, Flower2, Gauge, Glasses, Hammer, Hand, House, IceCreamCone, KeyRound,
  Languages, Laptop, MessageCircle, Music, PaintRoller, PanelTop, PawPrint, PenTool, Pill,
  Pipette, Pizza, Plug, Printer, Sandwich, Scale, Scissors, Shirt, Smartphone, Smile, Soup,
  Sparkles, SprayCan, Stethoscope, Syringe, UtensilsCrossed, Wrench, Zap, type LucideIcon,
} from "lucide-react";

export const NICHE_ICONS: Record<string, LucideIcon> = {
  Activity, AirVent, Anvil, Apple, Baby, Bath, Beef, Beer, BookOpen, Brain, BrickWall,
  Calculator, Camera, CarFront, CircleDot, Cog, Croissant, Dog, Droplets, Dumbbell, Eye,
  FileText, Flower, Flower2, Gauge, Glasses, Hammer, Hand, House, IceCreamCone, KeyRound,
  Languages, Laptop, MessageCircle, Music, PaintRoller, PanelTop, PawPrint, PenTool, Pill,
  Pipette, Pizza, Plug, Printer, Sandwich, Scale, Scissors, Shirt, Smartphone, Smile, Soup,
  Sparkles, SprayCan, Stethoscope, Syringe, UtensilsCrossed, Wrench, Zap,
};

export function NicheIcon({ name, className }: { name: string; className?: string }) {
  const Icon = NICHE_ICONS[name] ?? CircleDot;
  return <Icon aria-hidden className={className} />;
}
