import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Games — Chess, Tetris, Sudoku and more',
  description: 'Free brain, arcade and 3D games you can play in the browser, several with a real AI opponent. No sign-up and no downloads.',
  alternates: { canonical: '/games' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
