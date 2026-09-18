import React from 'react';
import { MathRenderer } from '../MathRenderer';
import { normalizeMathForPdf, formatMathBeforePdfRender } from '../InteractivePDFCard';
import { parseMarkdownToPdfData } from '../../App';

interface PDFProcessingOverlayProps {
  isPrintingText: boolean;
  printingText: string;
  textPrintContainerRef: React.RefObject<HTMLDivElement>;
}

export const PDFProcessingOverlay = React.memo(function PDFProcessingOverlay({
  isPrintingText,
  printingText,
  textPrintContainerRef
}: PDFProcessingOverlayProps) {
  return (
    <>
      {/* Processing PDF overlay modal */}
      {isPrintingText && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-[#03091e] border border-cyan-500/30 p-8 rounded-xl max-w-sm w-full flex flex-col items-center justify-center gap-4 text-center">
            <div className="w-12 h-12 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin will-change-transform" />
            <h3 className="text-cyan-400 font-bold font-mono tracking-widest text-sm uppercase">COMPILING PDF ARCHIVE...</h3>
            <p className="text-slate-400 text-xs font-sans leading-relaxed">
              Synthesizing LaTeX formulas, Bengali fonts, and formatting tables into high-fidelity vector pages.
            </p>
          </div>
        </div>
      )}

      {/* Off-screen container for rendering rich text/math/tables/bullet points to PDF */}
      {isPrintingText && printingText && (() => {
        const parsedData = parseMarkdownToPdfData(printingText);
        return (
          <div className="absolute top-full left-full pointer-events-none" style={{ width: "210mm" }}>
            <div 
              ref={textPrintContainerRef} 
              className="bg-white text-slate-900 px-[20mm] py-[15mm] flex flex-col gap-6"
              style={{ 
                width: "210mm", 
                fontFamily: '"Lora", "Noto Serif Bengali", serif',
                lineHeight: "1.6"
              }}
            >
              {/* Elegant Slate Header Banner */}
              <div 
                className="text-white p-8 rounded-lg border-b-[5px] flex flex-col gap-2 bg-slate-800"
                style={{ 
                  borderColor: "#00f3ff" 
                }}
              >
                <h1 className="text-2xl font-bold tracking-tight text-white">{parsedData.title}</h1>
                <p className="text-sm text-white/90">
                  Subject: {parsedData.subject} | Prepared with care by {parsedData.author}
                </p>
              </div>

              {/* Sections rendering with full MathRenderer support */}
              <div className="flex flex-col gap-6">
                {parsedData.sections.map((sect, sIdx) => {
                  const headingText = sect.heading || `Section ${sIdx + 1}`;
                  const bulletsList = sect.bulletPoints || [];
                  return (
                    <div key={sIdx} className="flex flex-col gap-3 py-2" style={{ pageBreakInside: "avoid" }}>
                      <div className="border-b pb-1 border-slate-200">
                        <h2 className="text-lg font-bold text-slate-800 tracking-tight">{headingText}</h2>
                      </div>

                      {sect.content && (
                        <div className="text-slate-800 leading-relaxed text-[11pt]">
                          <MathRenderer text={formatMathBeforePdfRender(sect.content)} isLight={true} />
                        </div>
                      )}

                      {/* Bullet points rendering with MathRenderer */}
                      {bulletsList.length > 0 && (
                        <ul className="list-disc pl-5 text-slate-700 flex flex-col gap-1.5 text-[10.5pt]">
                          {bulletsList.map((bp, bIdx) => (
                            <li key={bIdx} className="leading-relaxed">
                              <MathRenderer text={formatMathBeforePdfRender(bp)} isLight={true} />
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* Table data rendering styled exactly according to striped/clean style */}
                      {sect.table && sect.table.headers && sect.table.rows && (
                        <div className="overflow-x-auto my-2" style={{ pageBreakInside: "avoid" }}>
                          <table className="w-full border-collapse text-left text-[10pt]">
                            <thead>
                              <tr className="bg-slate-700 text-white">
                                {sect.table.headers.map((hdr, hIdx) => (
                                  <th 
                                    key={hIdx} 
                                    className="py-2.5 px-3 font-bold border-b-2 border-slate-800"
                                    style={{ wordBreak: "break-word", whiteSpace: "normal" }}
                                  >
                                    <MathRenderer text={normalizeMathForPdf(hdr)} isLight={true} />
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {sect.table.rows.map((row, rIdx) => (
                                <tr 
                                  key={rIdx} 
                                  className={rIdx % 2 === 0 ? "bg-slate-50" : "bg-white"}
                                >
                                  {row.map((cell, cIdx) => (
                                    <td 
                                      key={cIdx} 
                                      className="py-2 px-3 text-slate-700 border-b border-slate-100"
                                      style={{
                                        wordBreak: "break-word",
                                        whiteSpace: "normal"
                                      }}
                                    >
                                      <MathRenderer text={formatMathBeforePdfRender(cell)} isLight={true} />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

    </>
  );
});

