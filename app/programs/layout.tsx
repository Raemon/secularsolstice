import type { ReactNode } from 'react';
import { ProgramDataProvider } from './ProgramDataProvider';

const ProgramsLayout = ({ children }: { children: ReactNode }) => (
  <ProgramDataProvider>{children}</ProgramDataProvider>
);

export default ProgramsLayout;
