use std::io::Cursor;

pub(crate) const UPLOAD_SAMPLE_RATE: u32 = 16_000;
/// Window for servers that return timestamps themselves (OpenAI, Groq, ...).
pub(crate) const LONG_WINDOW_SECONDS: usize = 600;
/// Window used when a server only returns plain text, so the transcript still
/// gets a timestamp roughly every half minute.
pub(crate) const FINE_WINDOW_SECONDS: usize = 30;

const CUT_SEARCH_SECONDS: usize = 5;
const CUT_FRAME_SAMPLES: usize = 1_600;

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct AudioChunk {
    pub(crate) offset_seconds: f64,
    pub(crate) duration_seconds: f64,
    pub(crate) wav: Vec<u8>,
}

/// Encodes the next chunk starting at `start` and returns it with the sample
/// index where the following chunk begins. The cut lands in the quietest
/// 100 ms near the window end so words are rarely split.
pub(crate) fn chunk_at(
    samples: &[f32],
    start: usize,
    window_seconds: usize,
) -> Result<(AudioChunk, usize), String> {
    let end = cut_point(samples, start, window_seconds);
    let chunk = AudioChunk {
        offset_seconds: start as f64 / UPLOAD_SAMPLE_RATE as f64,
        duration_seconds: (end - start) as f64 / UPLOAD_SAMPLE_RATE as f64,
        wav: encode_wav(&samples[start..end])?,
    };

    Ok((chunk, end))
}

fn cut_point(samples: &[f32], start: usize, window_seconds: usize) -> usize {
    let target = start + window_seconds * UPLOAD_SAMPLE_RATE as usize;

    if target >= samples.len() {
        return samples.len();
    }

    let search_start = target
        .saturating_sub(CUT_SEARCH_SECONDS * UPLOAD_SAMPLE_RATE as usize)
        .max(start + CUT_FRAME_SAMPLES);
    let mut best = (f32::MAX, target);
    let mut frame_start = search_start;

    while frame_start + CUT_FRAME_SAMPLES <= target {
        let energy: f32 = samples[frame_start..frame_start + CUT_FRAME_SAMPLES]
            .iter()
            .map(|sample| sample.abs())
            .sum();

        if energy <= best.0 {
            best = (energy, frame_start + CUT_FRAME_SAMPLES / 2);
        }
        frame_start += CUT_FRAME_SAMPLES;
    }

    best.1
}

fn encode_wav(samples: &[f32]) -> Result<Vec<u8>, String> {
    let spec = hound::WavSpec {
        channels: 1,
        sample_rate: UPLOAD_SAMPLE_RATE,
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };
    let mut buffer = Cursor::new(Vec::new());
    let mut writer = hound::WavWriter::new(&mut buffer, spec).map_err(|error| error.to_string())?;

    for sample in samples {
        let value = (sample.clamp(-1.0, 1.0) * i16::MAX as f32) as i16;

        writer
            .write_sample(value)
            .map_err(|error| error.to_string())?;
    }
    writer.finalize().map_err(|error| error.to_string())?;

    Ok(buffer.into_inner())
}
