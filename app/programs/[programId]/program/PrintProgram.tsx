'use client';

import { useState } from 'react';
import PrintProgramRenderer from './PrintProgramRenderer';
import useSignInPrompt from '@/app/components/useSignInPrompt';
import Tooltip from '@/app/components/Tooltip';
import { PrintProgramEditorWrapper } from './PrintProgramEditor';
import { useProgram, useProgramData } from '../../ProgramDataProvider';
import { ProgramViewActions, ProgramViewActionButton } from '../ProgramViews';
import { EditIcon, PrintIcon } from '@/app/songs/HeaderActionIcons';

type PrintProgramProps = {
  programId: string;
};

const PrintProgram = ({ programId }: PrintProgramProps) => {
  const { programMap, versionMap } = useProgramData();
  const selectedProgram = useProgram(programId);
  const [isEditMode, setIsEditMode] = useState(false);
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();

  if (!selectedProgram) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-gray-600">Program not found</div>
      </div>
    );
  }
  const editButton = (
    <ProgramViewActionButton onClick={() => requireSignIn(() => setIsEditMode(true))} aria-label="Edit">
      <EditIcon />
    </ProgramViewActionButton>
  );

  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        @page {
          size: 11in 8.5in landscape;
          margin: 0;
        }
        p {
          margin-bottom: 0.75em;
          margin-top: 0.75em;
        }
        p:first-child {
          margin-top: 0;
        }
        p:last-child {
          margin-bottom: 0;
        }
        b, strong {
          font-weight: 600;
        }
      `}} />
      
      <div className="bg-white text-black text-[16px] min-h-screen pb-6 overflow-x-auto print:overflow-visible print:p-0 print:m-0 print:min-h-0">
        {isEditMode ? (
          <PrintProgramEditorWrapper
            programId={programId}
            selectedProgram={selectedProgram}
            onExitEditMode={() => setIsEditMode(false)}
          />
        ) : (
          <>
            <ProgramViewActions>
              <Tooltip content={needsSignIn ? 'Log in to edit' : 'Edit'} placement="bottom">{editButton}</Tooltip>
              <Tooltip content="Print" placement="bottom">
                <ProgramViewActionButton onClick={() => window.print()} aria-label="Print">
                  <PrintIcon />
                </ProgramViewActionButton>
              </Tooltip>
            </ProgramViewActions>
            {signInModal}
            
            {/* Sheet 1: Page 4 (left) | Page 1 (right) */}
            <div className="mb-5 w-[11in] h-[8.5in] flex flex-row my-5 mx-auto shadow-[0_0_10px_rgba(0,0,0,0.1)] bg-white print:shadow-none print:my-0 print:mx-0 print:mb-0 print:break-after-page print:w-full print:h-full">
              {/* Page 4: Epitaph Page */}
              <div className="w-[5.5in] h-[8.5in] p-[0.5in] box-border flex flex-col justify-center items-center border-r border-dashed border-gray-300 print:border-0">
                {selectedProgram.printProgramEpitaph && (
                  <div className="text-center whitespace-pre-wrap font-georgia" dangerouslySetInnerHTML={{__html: selectedProgram.printProgramEpitaph}} />
                )}
              </div>
              
              {/* Page 1: Title Page */}
              <div className="w-[5.5in] h-[8.5in] p-[0.75in] box-border flex flex-col justify-center items-center text-center">
                <h1 className="text-6xl font-georgia font-semibold">
                  {selectedProgram.title}
                </h1>
              </div>
            </div>
            
            {/* Sheet 2: Page 2 (left) | Page 3 (right) */}
            <div className="w-[11in] h-[8.5in] my-5 mx-auto shadow-[0_0_10px_rgba(0,0,0,0.1)] bg-white print:shadow-none print:my-0 print:mx-0 print:w-full print:h-full">
              <div className="h-full px-[0.6in] py-[0.4in] box-border" style={{columnCount: 2, columnGap: '0.75in', columnFill: 'auto'}}>
                {selectedProgram.printProgramForeword && (
                  <div className="mb-4 whitespace-pre-wrap font-georgia" style={{fontSize: '16px'}} dangerouslySetInnerHTML={{__html: selectedProgram.printProgramForeword}} />
                )}
                <PrintProgramRenderer
                  program={selectedProgram}
                  level={0}
                  visited={new Set()}
                  versionMap={versionMap}
                  programMap={programMap}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
};

export default PrintProgram;

