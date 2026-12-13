import ChevronDropdown from '@/app/components/ChevronDropdown';
import type { Program } from '../../types';
import { useUser } from '@/app/contexts/UserContext';
import { useRef, useState } from 'react';
import useSignInPrompt from '@/app/components/useSignInPrompt';
import { handleCreateProgram } from './NewProgramButton';
import ImportProgramModal from '../../assistant/ImportProgramModal';

const CREATE_PROGRAM_VALUE = '__create_program__';
const IMPORT_PROGRAM_VALUE = '__import_program__';

const ProgramSelector = ({programs, selectedProgramId, onSelect, onProgramCreated}: {programs: Array<Program & { isSubprogram: boolean }>, selectedProgramId: string | null, onSelect: (id: string | null) => void, onProgramCreated?: (program: Program) => void}) => {
  const selectedProgram = programs.find(p => p.id === selectedProgramId);
  const availablePrograms = programs.filter((p) => !p.isSubprogram || p.id === selectedProgramId);
  const options = availablePrograms.map(p => ({value: p.id, label: p.title}));
  
  const { userName, canEdit, canUseClaude, loading } = useUser();
  const { needsLogin, requireSignIn, signInModal } = useSignInPrompt();
  const [isImportOpen, setIsImportOpen] = useState(false);
  if (!loading && (canEdit || needsLogin)) {
    options.push({value: CREATE_PROGRAM_VALUE, label: 'Create program...'});
  }
  if (!loading && (canUseClaude || needsLogin)) {
    options.push({value: IMPORT_PROGRAM_VALUE, label: 'Import program...'});
  }

  const handleChoice = async (id: string) => {
    if (id === IMPORT_PROGRAM_VALUE) {
      if (canUseClaude) setIsImportOpen(true);
      return;
    }
    if (id === CREATE_PROGRAM_VALUE) {
      await handleCreateProgram(userName, onProgramCreated, onSelect);
      return;
    }
    onSelect(id);
  };
  const latestHandleChoice = useRef(handleChoice);
  latestHandleChoice.current = handleChoice;

  return (
    <div className="flex items-center gap-1">
      {selectedProgram && (
        <div className="text-4xl mb-1" style={{fontFamily: 'Georgia, serif'}}>
          {selectedProgram.title}
        </div>
      )}
      <ChevronDropdown
        value={selectedProgramId}
        options={options}
        onChange={(id) => {
          if (id === IMPORT_PROGRAM_VALUE || id === CREATE_PROGRAM_VALUE) {
            requireSignIn(() => { void latestHandleChoice.current(id); });
            return;
          }
          onSelect(id);
        }}
        placeholder="Select a program"
      />
      {signInModal}
      {isImportOpen && (
        <ImportProgramModal
          onClose={() => setIsImportOpen(false)}
          onProgramCreated={onProgramCreated}
          onOpen={onSelect}
        />
      )}
    </div>
  );
};

export default ProgramSelector;
