import { create } from 'zustand';
import { Database } from '../services/supabase';

type Child = Database['children'];

interface ChildState {
  children: Child[];
  loading: boolean;
  setChildren: (children: Child[]) => void;
  setLoading: (loading: boolean) => void;
  updateChild: (id: string, updates: Partial<Child>) => void;
  addChild: (child: Child) => void;
  removeChild: (id: string) => void;
}

export const useChildStore = create<ChildState>((set) => ({
  children: [],
  loading: false,
  setChildren: (children) => set({ children }),
  setLoading: (loading) => set({ loading }),
  updateChild: (id, updates) =>
    set((state) => ({
      children: state.children.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    })),
  addChild: (child) =>
    set((state) => ({ children: [...state.children, child] })),
  removeChild: (id) =>
    set((state) => ({ children: state.children.filter((c) => c.id !== id) })),
}));
