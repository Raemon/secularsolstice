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
  const availablePrograms = programs.filter((p) => (!p.isSubprogram && !p.archived) || p.id === selectedProgramId);
  const options = availablePrograms.map(p => ({value: p.id, label: p.title}));
  
  const { userName, canEdit, canUseClaude } = useUser();
  const createPrompt = useSignInPrompt();
  const importPrompt = useSignInPrompt({ needsPassword: true });
  const { needsSignIn } = createPrompt;
  const userNameAfterSignIn = useRef(userName);
  userNameAfterSignIn.current = userName;
  const [isImportOpen, setIsImportOpen] = useState(false);
  if ((userName && canEdit) || needsSignIn) {
    options.push({value: CREATE_PROGRAM_VALUE, label: 'Create program...'});
  }
  if ((userName && canUseClaude) || needsSignIn) {
    options.push({value: IMPORT_PROGRAM_VALUE, label: 'Import program...'});
  }
  
  return (
    <div className="flex items-center gap-1">
      {selectedProgram && (
        <div className="text-3xl sm:text-4xl leading-tight font-georgia text-balance">
          {selectedProgram.title}
        </div>
      )}
      <ChevronDropdown
        value={selectedProgramId}
        options={options}
        onChange={async (id) => {
          if (id === IMPORT_PROGRAM_VALUE) {
            importPrompt.requireSignIn(() => setIsImportOpen(true));
            return;
          }
          if (id === CREATE_PROGRAM_VALUE) {
            createPrompt.requireSignIn(() => void handleCreateProgram(userNameAfterSignIn.current, onProgramCreated, onSelect));
            return;
          }
          onSelect(id);
        }}
        placeholder="Select a program"
      />
      {createPrompt.signInModal}
      {importPrompt.signInModal}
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
