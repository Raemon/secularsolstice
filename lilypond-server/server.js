const express = require('express');
const crypto = require('crypto');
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

app.use(express.json({ limit: '10mb' }));

// Only the site's own server calls this (the browser goes through its /api/lilypond proxy), proving it with a secret.
// LilyPond files can run arbitrary Scheme, so this server must not be open to the world.
const SECRET = process.env.LILYPOND_SERVER_SECRET;
if (!SECRET) console.warn('LILYPOND_SERVER_SECRET is not set: accepting requests from anyone');
const secretMatches = (given) => {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(SECRET);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
app.use((req, res, next) => {
  if (!SECRET || req.path === '/health' || secretMatches(req.get('x-lilypond-secret'))) return next();
  res.status(401).json({ error: 'Unauthorized' });
});

// LilyPond and MuseScore each want a CPU and a few hundred MB; more at once only makes every request slower
// (and lets one caller starve the machine), so the rest wait their turn.
const MAX_CONCURRENT = Number(process.env.MAX_CONCURRENT_CONVERSIONS) || 2;
const MAX_QUEUED = 20;
let running = 0;
const waiting = [];
const withSlot = async (task) => {
  if (running >= MAX_CONCURRENT) {
    if (waiting.length >= MAX_QUEUED) throw Object.assign(new Error('Server busy, try again shortly'), { status: 503 });
    await new Promise(resolve => waiting.push(resolve));
  } else {
    running++;
  }
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next(); else running--;
  }
};
const execLimited = (command, options) => withSlot(() => execAsync(command, options));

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
      await execLimited(`xvfb-run -a mscore3 -o "${outputPath}" "${inputPath}"`, {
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
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lilypond-'));
    const inputFile = path.join(tempDir, 'input.ly');
    await fs.writeFile(inputFile, content, 'utf-8');
    // Use -dno-print-pages to skip rendering (faster), still catches syntax errors
    try {
      const { stdout, stderr } = await execLimited(`lilypond -dno-print-pages -dno-point-and-click "${inputFile}" 2>&1`, {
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
    await execLimited(`lilypond ${flags} -o "${path.join(tempDir, 'output')}" "${inputFile}"`, { cwd: tempDir, timeout: 120000 });
    return await readOutputFiles(tempDir, extension, encoding);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

// preludes: each is put before the source in turn until one produces output
const convertRoute = ({ target, flags, preludes = [''], extension, encoding, toResponse }) => async (req, res) => {
  const { content } = req.body;
  if (!content) {
    return res.status(400).json({ error: 'Missing LilyPond content' });
  }
  try {
    let outputs = [];
    for (const prelude of preludes) {
      outputs = await runLilypond(prelude + content, flags, extension, encoding);
      if (outputs.length > 0) break;
    }
    if (outputs.length === 0) {
      return res.status(500).json({ error: `No ${target} output generated by LilyPond` });
    }
    res.json({ success: true, ...toResponse(outputs) });
  } catch (error) {
    console.error(`Error converting LilyPond to ${target}:`, error);
    res.status(500).json({ error: `Failed to convert LilyPond to ${target}`, details: error.message || 'Unknown error' });
  }
};

// Replaces LilyPond's score handlers so that scores output only MIDI, with their repeats played out.
// Music caches its length, which must be forgotten after unfolding or playback stops at the folded length.
// Collapsed to one line so that LilyPond's error messages keep the line numbers of the source.
// Relies on LilyPond internals: tested on 2.24.
const MIDI_PRELUDE = `
#(define (solstice-midi-def? def) (eq? (ly:output-def-lookup def 'output-def-kind) 'midi))
#(define (solstice-forget-length music) (set! (ly:music-property music 'length) '()) music)
#(define (solstice-unfolded music)
   (music-map solstice-forget-length (unfold-repeats '() (ly:music-deep-copy music))))
#(define (solstice-midi-score score midi-defs)
   (let ((midi-score (ly:make-score (solstice-unfolded (ly:score-music score)))))
     (for-each (lambda (def) (ly:score-add-output-def! midi-score def)) midi-defs)
     midi-score))
#(define (solstice-midi-defs score)
   (let ((own-defs (filter solstice-midi-def? (ly:score-output-defs score))))
     (if (and (null? own-defs) solstice-midi-for-every-score) (list (ly:output-def-clone $defaultmidi)) own-defs)))
#(define (solstice-add-midi-only add-to-book score)
   (if (not (ly:score? score))
       (add-to-book score)
       (let ((midi-defs (solstice-midi-defs score)))
         (if (pair? midi-defs) (add-to-book (solstice-midi-score score midi-defs))))))
#(define toplevel-score-handler (lambda (score) (solstice-add-midi-only collect-scores-for-book score)))
#(define toplevel-music-handler (lambda (music) (collect-music-aux toplevel-score-handler music)))
#(define book-score-handler
   (lambda (book score) (solstice-add-midi-only (lambda (s) (ly:book-add-score! book s)) score)))
#(define bookpart-score-handler book-score-handler)
#(define book-music-handler
   (lambda (book music) (collect-music-aux (lambda (score) (book-score-handler book score)) music)))
#(define bookpart-music-handler book-music-handler)
`.replace(/\s+/g, ' ');

// A file's own \\midi blocks say which scores are for listening (often one with the repeats written out, beside
// one for the page), so those are tried first. A file with none has every score played.
const MIDI_PRELUDES = ['#f', '#t'].map(everyScore => `#(define solstice-midi-for-every-score ${everyScore})${MIDI_PRELUDE}`);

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
  preludes: MIDI_PRELUDES,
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
