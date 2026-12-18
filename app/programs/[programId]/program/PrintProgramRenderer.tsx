import { Fragment } from 'react';
import type { Program, VersionOption } from '../../types';
import { walkPrograms } from '../../programTree';

type ProgramRendererProps = {
  program: Program;
  versionMap: Record<string, VersionOption>;
  programMap: Record<string, Program>;
};

// 'path': a subprogram shared by two siblings prints under each.
const PrintProgramRenderer = ({program: root, versionMap, programMap}: ProgramRendererProps) => (
  <>
    {Array.from(walkPrograms(root, programMap, 'path'), ({program, depth}, n) => (
      <Fragment key={n}>
        {depth > 0 && (
          <h2 className="font-georgia mb-1 font-semibold text-[18px] border-b border-gray-300 pb-1">
            {program.title}
          </h2>
        )}

        {program.elementIds.map((versionId, i) => {
          const version = versionMap[versionId];
          if (!version) return null;

          const creditsValue = version.programCredits || '';
          return (
            <div key={`version-${versionId}`} className={i === program.elementIds.length - 1 ? 'mb-4' : 'mb-1'}>
              <span className="font-georgia text-[15px] font-semibold">{version.songTitle}.</span> {creditsValue && (
                <span className={`text-gray-600 text-[10px] ${creditsValue.length > 60 ? 'block' : 'inline-block'}`}>{creditsValue}</span>
              )}
            </div>
          );
        })}
      </Fragment>
    ))}
  </>
);

export default PrintProgramRenderer;
