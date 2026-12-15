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

// Convert MuseScore (.mscz) to MusicXML
app.post('/convert-mscz', upload.single('file'), async (req, res) => {
  let tempDir = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }
    const originalName = req.file.originalname || 'input.mscz';
    if (!originalName.toLowerCase().endsWith('.mscz')) {
      return res.status(400).json({ error: 'File must be a .mscz file' });
    }

    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'musescore-'));
    const inputPath = path.join(tempDir, 'input.mscz');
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

app.post('/convert', async (req, res) => {
  let tempDir = null;

  try {
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Missing LilyPond content' });
    }

    // Fast pre-validation for known invalid patterns (instant feedback)
    const preErrors = preValidateLilypond(content);
    if (preErrors.length > 0) {
      return res.status(400).json({ error: 'Invalid LilyPond content', details: preErrors.join('\n') });
    }

    // Create a temporary directory
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lilypond-'));
    const inputFile = path.join(tempDir, 'input.ly');
    const outputBasename = 'output';

    // Write the LilyPond content to a temporary file
    await fs.writeFile(inputFile, content, 'utf-8');

    // Run LilyPond to convert to SVG (120s timeout for complex scores)
    try {
      await execAsync(`lilypond -dbackend=svg -o "${path.join(tempDir, outputBasename)}" "${inputFile}"`, {
        cwd: tempDir,
        timeout: 120000,
      });
    } catch (error) {
      console.error('LilyPond conversion error:', error);
      return res.status(500).json({
        error: 'Failed to convert LilyPond to SVG',
        details: error.message || 'Unknown error'
      });
    }

    // Read the generated SVG file(s)
    const files = await fs.readdir(tempDir);
    const svgFiles = files.filter(f => f.endsWith('.svg')).sort();

    if (svgFiles.length === 0) {
      return res.status(500).json({
        error: 'No SVG output generated by LilyPond',
        details: 'LilyPond conversion completed but no SVG files were created'
      });
    }

    // Read all SVG files
    const svgContents = await Promise.all(
      svgFiles.map(file => fs.readFile(path.join(tempDir, file), 'utf-8'))
    );

    res.json({
      success: true,
      svgs: svgContents,
      pageCount: svgContents.length
    });

  } catch (error) {
    console.error('Error converting LilyPond to SVG:', error);
    res.status(500).json({
      error: 'Failed to convert LilyPond to SVG',
      details: error.message || 'Unknown error'
    });
  } finally {
    // Clean up temporary directory
    if (tempDir) {
      try {
        await fs.rm(tempDir, { recursive: true, force: true });
      } catch (error) {
        console.error('Error cleaning up temp directory:', error);
      }
    }
  }
});

// Prepended to a file to make every score also output MIDI (once: scores that already have a \\midi block are left alone)
const MIDI_PRELUDE = `
#(define (solstice-with-midi score)
   (if (and (ly:score? score)
            (not (any (lambda (def) (eq? (ly:output-def-lookup def 'output-def-kind) 'midi))
                      (ly:score-output-defs score))))
       (ly:score-add-output-def! score (ly:output-def-clone $defaultmidi)))
   score)
#(define toplevel-score-handler
   (lambda (score) (collect-scores-for-book (solstice-with-midi score))))
#(define toplevel-music-handler
   (lambda (music) (collect-music-aux toplevel-score-handler music)))
#(define book-score-handler
   (lambda (book score) (ly:book-add-score! book (solstice-with-midi score))))
#(define bookpart-score-handler book-score-handler)
#(define book-music-handler
   (lambda (book music) (collect-music-aux (lambda (score) (book-score-handler book score)) music)))
#(define bookpart-music-handler book-music-handler)
`;

// Converts LilyPond to MIDI: one file per score, in score order, base64-encoded
app.post('/convert-midi', async (req, res) => {
  let tempDir = null;
  try {
    const { content } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'Missing LilyPond content' });
    }
    const preErrors = preValidateLilypond(content);
    if (preErrors.length > 0) {
      return res.status(400).json({ error: 'Invalid LilyPond content', details: preErrors.join('\n') });
    }
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lilypond-midi-'));
    const inputFile = path.join(tempDir, 'input.ly');
    await fs.writeFile(inputFile, MIDI_PRELUDE + content, 'utf-8');
    try {
      await execAsync(`lilypond -dno-print-pages -o "${path.join(tempDir, 'output')}" "${inputFile}"`, { cwd: tempDir, timeout: 120000 });
    } catch (error) {
      console.error('LilyPond MIDI conversion error:', error);
      return res.status(500).json({ error: 'Failed to convert LilyPond to MIDI', details: error.message || 'Unknown error' });
    }
    // output.midi, output-1.midi, output-2.midi, ... (the unnumbered one is the first score)
    const scoreIndex = (file) => Number(file.match(/-(\d+)\.midi?$/)?.[1] ?? 0);
    const midiFiles = (await fs.readdir(tempDir))
      .filter(f => /\.midi?$/.test(f))
      .sort((a, b) => scoreIndex(a) - scoreIndex(b));
    if (midiFiles.length === 0) {
      return res.status(500).json({ error: 'No MIDI output generated by LilyPond' });
    }
    const midis = await Promise.all(midiFiles.map(file => fs.readFile(path.join(tempDir, file), 'base64')));
    res.json({ success: true, midis });
  } catch (error) {
    console.error('Error converting LilyPond to MIDI:', error);
    res.status(500).json({ error: 'Failed to convert LilyPond to MIDI', details: error.message || 'Unknown error' });
  } finally {
    if (tempDir) {
      try { await fs.rm(tempDir, { recursive: true, force: true }); } catch {}
    }
  }
});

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
