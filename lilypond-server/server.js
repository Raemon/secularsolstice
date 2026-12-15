const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const multer = require('multer');

const execAsync = promisify(exec);
const app = express();

// Configure multer for file uploads (store in memory)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Pre-validation: catch known invalid patterns before invoking LilyPond (instant feedback)
function preValidateLilypond(content) {
  const errors = [];
  const lines = content.split('\n');
  
  // Pattern: trailing dash after numeric chord modifiers like :1.3- or :1.4.6-
  // Valid: :1.3 :1.4.6 :m :dim :5  Invalid: :1.3- :1.4.6- (dash not followed by digit)
  const trailingDashPattern = /:(\d+\.)*\d+-(?!\d)/g;
  lines.forEach((line, idx) => {
    let match;
    while ((match = trailingDashPattern.exec(line)) !== null) {
      const suggestion = match[0].slice(0, -1); // Remove trailing dash
      errors.push(`Line ${idx + 1}: Invalid chord modifier "${match[0]}" - trailing dash is not valid. Did you mean "${suggestion}"?`);
    }
  });
  
  return errors;
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'lilypond-converter' });
});

// Convert a MuseScore (.mscz) or MIDI (.mid, .midi) file to MusicXML. Named for the first format it took.
const MUSICXML_SOURCE_EXTENSIONS = ['.mscz', '.mid', '.midi'];

app.post('/convert-mscz', upload.single('file'), async (req, res) => {
  let tempDir = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }
    const extension = path.extname(req.file.originalname || '').toLowerCase();
    if (!MUSICXML_SOURCE_EXTENSIONS.includes(extension)) {
      return res.status(400).json({ error: 'File must be a .mscz or MIDI file' });
    }

    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'musescore-'));
    const inputPath = path.join(tempDir, `input${extension}`);
    const outputPath = path.join(tempDir, 'output.musicxml');

    await fs.writeFile(inputPath, req.file.buffer);

    // Run MuseScore with xvfb for headless conversion
    try {
      await execAsync(`xvfb-run -a mscore3 -o "${outputPath}" "${inputPath}"`, {
        cwd: tempDir,
        timeout: 60000,
      });
    } catch (execError) {
      console.error('MuseScore conversion error:', execError);
      // MuseScore might output warnings to stderr but still succeed
      try {
        await fs.access(outputPath);
      } catch {
        return res.status(500).json({ error: 'MuseScore conversion failed', details: execError.message || 'Unknown error' });
      }
    }

    const musicxml = await fs.readFile(outputPath, 'utf-8');
    res.type('application/xml').send(musicxml);
  } catch (error) {
    console.error('Error converting MuseScore file:', error);
    res.status(500).json({ error: 'Failed to convert MuseScore file', details: error.message || 'Unknown error' });
  } finally {
    if (tempDir) {
      try { await fs.rm(tempDir, { recursive: true, force: true }); } catch {}
    }
  }
});

// Syntax check endpoint - validates without full rendering (faster than convert)
app.post('/check', async (req, res) => {
  let tempDir = null;
  try {
    const { content } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'Missing LilyPond content' });
    }
    // Fast pre-validation for known patterns
    const preErrors = preValidateLilypond(content);
    if (preErrors.length > 0) {
      return res.status(400).json({ valid: false, errors: preErrors.join('\n') });
    }
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lilypond-'));
    const inputFile = path.join(tempDir, 'input.ly');
    await fs.writeFile(inputFile, content, 'utf-8');
    // Use -dno-print-pages to skip rendering (faster), still catches syntax errors
    try {
      const { stdout, stderr } = await execAsync(`lilypond -dno-print-pages -dno-point-and-click "${inputFile}" 2>&1`, {
        cwd: tempDir,
        timeout: 30000,
      });
      const output = stdout + stderr;
      // Check for error lines
      const errorLines = output.split('\n').filter(l => l.includes('error:'));
      if (errorLines.length > 0) {
        return res.status(400).json({ valid: false, errors: errorLines.join('\n') });
      }
      // Extract warnings
      const warnings = output.split('\n').filter(l => l.includes('warning:')).join('\n');
      res.json({ valid: true, warnings: warnings || null });
    } catch (error) {
      const errorOutput = error.stdout || error.stderr || error.message || 'Unknown error';
      const errorLines = errorOutput.split('\n').filter(l => l.includes('error:'));
      return res.status(400).json({ valid: false, errors: errorLines.join('\n') || errorOutput.substring(0, 500) });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to check LilyPond syntax', details: error.message });
  } finally {
    if (tempDir) {
      try { await fs.rm(tempDir, { recursive: true, force: true }); } catch {}
    }
  }
});

// output.svg, output-1.svg, output-2.svg, ... (the unnumbered one comes first)
const outputIndex = (file) => Number(file.match(/-(\d+)\.\w+$/)?.[1] ?? 0);

async function readOutputFiles(dir, extension, encoding) {
  const files = (await fs.readdir(dir))
    .filter(file => file.endsWith(`.${extension}`))
    .sort((a, b) => outputIndex(a) - outputIndex(b) || a.localeCompare(b));
  return Promise.all(files.map(file => fs.readFile(path.join(dir, file), encoding)));
}

// 120s timeout for complex scores
async function runLilypond(source, flags, extension, encoding) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lilypond-'));
  try {
    const inputFile = path.join(tempDir, 'input.ly');
    await fs.writeFile(inputFile, source, 'utf-8');
    await execAsync(`lilypond ${flags} -o "${path.join(tempDir, 'output')}" "${inputFile}"`, { cwd: tempDir, timeout: 120000 });
    return await readOutputFiles(tempDir, extension, encoding);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

const convertRoute = ({ target, flags, prelude = '', extension, encoding, toResponse }) => async (req, res) => {
  const { content } = req.body;
  if (!content) {
    return res.status(400).json({ error: 'Missing LilyPond content' });
  }
  const preErrors = preValidateLilypond(content);
  if (preErrors.length > 0) {
    return res.status(400).json({ error: 'Invalid LilyPond content', details: preErrors.join('\n') });
  }
  try {
    const outputs = await runLilypond(prelude + content, flags, extension, encoding);
    if (outputs.length === 0) {
      return res.status(500).json({ error: `No ${target} output generated by LilyPond` });
    }
    res.json({ success: true, ...toResponse(outputs) });
  } catch (error) {
    console.error(`Error converting LilyPond to ${target}:`, error);
    res.status(500).json({ error: `Failed to convert LilyPond to ${target}`, details: error.message || 'Unknown error' });
  }
};

// Replaces LilyPond's score handlers so that every score outputs only MIDI, with its repeats played out.
// Music caches its length, which must be forgotten after unfolding or playback stops at the folded length.
// Collapsed to one line so that LilyPond's error messages keep the line numbers of the source.
// Relies on LilyPond internals: tested on 2.24.
const MIDI_PRELUDE = `
#(define (solstice-midi-def? def) (eq? (ly:output-def-lookup def 'output-def-kind) 'midi))
#(define (solstice-forget-length music) (set! (ly:music-property music 'length) '()) music)
#(define (solstice-unfolded music)
   (music-map solstice-forget-length (unfold-repeats '() (ly:music-deep-copy music))))
#(define (solstice-midi-score score)
   (let ((midi-score (ly:make-score (solstice-unfolded (ly:score-music score))))
         (midi-defs (filter solstice-midi-def? (ly:score-output-defs score))))
     (for-each (lambda (def) (ly:score-add-output-def! midi-score def))
               (if (null? midi-defs) (list (ly:output-def-clone $defaultmidi)) midi-defs))
     midi-score))
#(define (solstice-midi-only score) (if (ly:score? score) (solstice-midi-score score) score))
#(define toplevel-score-handler (lambda (score) (collect-scores-for-book (solstice-midi-only score))))
#(define toplevel-music-handler (lambda (music) (collect-music-aux toplevel-score-handler music)))
#(define book-score-handler (lambda (book score) (ly:book-add-score! book (solstice-midi-only score))))
#(define bookpart-score-handler book-score-handler)
#(define book-music-handler
   (lambda (book music) (collect-music-aux (lambda (score) (book-score-handler book score)) music)))
#(define bookpart-music-handler book-music-handler)
`.replace(/\s+/g, ' ');

app.post('/convert', convertRoute({
  target: 'SVG',
  flags: '-dbackend=svg',
  extension: 'svg',
  encoding: 'utf-8',
  toResponse: svgs => ({ svgs, pageCount: svgs.length }),
}));

// One base64 MIDI file per score, in score order
app.post('/convert-midi', convertRoute({
  target: 'MIDI',
  flags: '-dno-print-pages',
  prelude: MIDI_PRELUDE,
  extension: 'midi',
  encoding: 'base64',
  toResponse: midis => ({ midis }),
}));

// Pre-warm MuseScore on startup to avoid cold-start delays
async function warmupMuseScore() {
  let tempDir = null;
  try {
    console.log('Warming up MuseScore...');
    const start = Date.now();
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'warmup-'));
    // Create a minimal valid .mscz file (it's a zip with a .mscx inside)
    // Instead, just run mscore3 --help to load it into memory
    await execAsync('xvfb-run -a mscore3 --help', { timeout: 60000 });
    console.log(`MuseScore warmed up in ${Date.now() - start}ms`);
  } catch (err) {
    console.log('MuseScore warmup completed (with expected exit):', err.message?.slice(0, 100));
  } finally {
    if (tempDir) {
      try { await fs.rm(tempDir, { recursive: true, force: true }); } catch {}
    }
  }
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`LilyPond converter running on port ${PORT}`);
  // Warm up MuseScore in the background after server starts
  warmupMuseScore();
});
