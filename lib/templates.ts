import { ToneId } from "./types";

export interface Template {
  id: string;
  name: string;
  tag: string;
  emoji: string;
  prompt: string;
  tone: ToneId;
  ratio: "9:16" | "16:9";
  likes: number;
}

export const TEMPLATES: Template[] = [
  {
    id: "coffee-morning",
    name: "Coffee Morning",
    tag: "Cozy / slow",
    emoji: "☕",
    prompt: "A calm coffee morning, steam rising from a warm cup, soft window light, slow cinematic push-in, ASMR style",
    tone: "sand",
    ratio: "9:16",
    likes: 12400,
  },
  {
    id: "gym-hustle",
    name: "Gym Hustle",
    tag: "Energy / hype",
    emoji: "💪",
    prompt: "Gym workout montage, dumbbell drops, fast cuts, dramatic rim light, high energy",
    tone: "sunset",
    ratio: "9:16",
    likes: 9800,
  },
  {
    id: "puppy-day",
    name: "Puppy Day",
    tag: "Cute / wholesome",
    emoji: "🐶",
    prompt: "A puppy chasing a ball in a sunny park, slow motion, shallow depth of field, heartwarming",
    tone: "mint",
    ratio: "9:16",
    likes: 21300,
  },
  {
    id: "city-night",
    name: "City Night",
    tag: "Cinematic / neon",
    emoji: "🌃",
    prompt: "Night city street, wet roads, neon reflections, slow drone shot, cinematic grade",
    tone: "night",
    ratio: "16:9",
    likes: 8700,
  },
  {
    id: "ramen-30s",
    name: "Ramun in 30s",
    tag: "Food / fast",
    emoji: "🍜",
    prompt: "Quick ramen recipe, noodles being pulled, steam, close up slurp shot, crisp food photography",
    tone: "ocean",
    ratio: "9:16",
    likes: 15600,
  },
  {
    id: "forest-relax",
    name: "Forest Relax",
    tag: "Nature / calm",
    emoji: "🌿",
    prompt: "Misty forest, sun rays through leaves, slow pan, ambient sound feel, peaceful",
    tone: "mint",
    ratio: "16:9",
    likes: 6400,
  },
  {
    id: "quote-card",
    name: "Quote Drop",
    tag: "Text / motivational",
    emoji: "✨",
    prompt: "Bold motivational quote on a clean gradient background, subtle particle motion, punchy typography",
    tone: "sunset",
    ratio: "9:16",
    likes: 18900,
  },
  {
    id: "travel-reel",
    name: "Travel Reel",
    tag: "Vlog / adventure",
    emoji: "✈️",
    prompt: "Travel montage, ocean waves, mountain roads, golden hour, handheld energy, music driven cuts",
    tone: "ocean",
    ratio: "9:16",
    likes: 11200,
  },
  {
    id: "office-comedy",
    name: "Office Comedy",
    tag: "Fun / relatable",
    emoji: "😅",
    prompt: "Office comedy sketch, person staring at a slow loading screen, deadpan expression, funny timing",
    tone: "rose",
    ratio: "16:9",
    likes: 7300,
  },
];

export function templateById(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export function trendingTemplates(): Template[] {
  return [...TEMPLATES].sort((a, b) => b.likes - a.likes).slice(0, 4);
}
