use std::fs::File;
use std::io::ErrorKind;
use std::path::Path;

use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::CODEC_TYPE_NULL;
use symphonia::core::errors::Error as DecodeFailure;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;

pub(crate) const TARGET_SAMPLE_RATE: u32 = 16_000;

/// Streaming box-filter resampler that turns mono f32 into 16-bit samples.
pub(crate) struct Resampler {
    ratio: f64,
    consumed: u64,
    produced: u64,
    sum: f64,
    weight: f64,
    pub(crate) output: Vec<i16>,
}

impl Resampler {
    pub(crate) fn new(from_rate: u32, to_rate: u32) -> Self {
        Self {
            ratio: f64::from(from_rate) / f64::from(to_rate),
            consumed: 0,
            produced: 0,
            sum: 0.0,
            weight: 0.0,
            output: Vec::new(),
        }
    }

    pub(crate) fn push(&mut self, sample: f32) {
        let end = (self.consumed + 1) as f64;
        let mut start = self.consumed as f64;

        while start < end {
            let bin_end = (self.produced + 1) as f64 * self.ratio;
            let until = end.min(bin_end);
            let width = until - start;

            self.sum += f64::from(sample) * width;
            self.weight += width;
            start = until;

            if until >= bin_end {
                self.flush_bin();
            }
        }

        self.consumed += 1;
    }

    pub(crate) fn finish(mut self) -> Vec<i16> {
        if self.weight > 0.0 {
            self.flush_bin();
        }

        self.output
    }

    fn flush_bin(&mut self) {
        let value = (self.sum / self.weight).clamp(-1.0, 1.0);

        self.output.push((value * f64::from(i16::MAX)) as i16);
        self.sum = 0.0;
        self.weight = 0.0;
        self.produced += 1;
    }
}

/// Decodes an audio or video file (mp3, m4a/mp4, wav, flac, ogg, ...) into
/// mono 16 kHz samples.
pub(crate) fn decode_mono_16k(path: &Path) -> Result<Vec<i16>, String> {
    let file = File::open(path).map_err(|error| format!("Unable to open the file: {error}"))?;
    let stream = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();

    if let Some(extension) = path.extension().and_then(|value| value.to_str()) {
        hint.with_extension(extension);
    }

    let mut format = symphonia::default::get_probe()
        .format(
            &hint,
            stream,
            &FormatOptions::default(),
            &MetadataOptions::default(),
        )
        .map_err(|_| "This file format is not supported".to_owned())?
        .format;
    let track = format
        .tracks()
        .iter()
        .find(|track| track.codec_params.codec != CODEC_TYPE_NULL)
        .ok_or_else(|| "The file has no audio track".to_owned())?;
    let track_id = track.id;
    let mut decoder = symphonia::default::get_codecs()
        .make(&track.codec_params, &Default::default())
        .map_err(|_| "The audio codec in this file is not supported".to_owned())?;
    let mut resampler: Option<Resampler> = None;
    let mut buffer: Option<SampleBuffer<f32>> = None;

    loop {
        let packet = match format.next_packet() {
            Ok(packet) => packet,
            Err(DecodeFailure::IoError(error)) if error.kind() == ErrorKind::UnexpectedEof => break,
            Err(DecodeFailure::ResetRequired) => break,
            Err(error) => return Err(format!("Unable to read the audio: {error}")),
        };

        if packet.track_id() != track_id {
            continue;
        }

        let decoded = match decoder.decode(&packet) {
            Ok(decoded) => decoded,
            Err(DecodeFailure::DecodeError(_)) => continue,
            Err(error) => return Err(format!("Unable to decode the audio: {error}")),
        };
        let spec = *decoded.spec();
        let channels = spec.channels.count().max(1);
        let needed = decoded.capacity() * channels;

        if buffer
            .as_ref()
            .is_none_or(|existing| existing.capacity() < needed)
        {
            buffer = Some(SampleBuffer::new(decoded.capacity() as u64, spec));
        }

        let Some(samples) = buffer.as_mut() else {
            continue;
        };

        samples.copy_interleaved_ref(decoded);

        let resampler =
            resampler.get_or_insert_with(|| Resampler::new(spec.rate, TARGET_SAMPLE_RATE));

        for frame in samples.samples().chunks(channels) {
            resampler.push(frame.iter().sum::<f32>() / channels as f32);
        }
    }

    match resampler.map(Resampler::finish) {
        Some(samples) if !samples.is_empty() => Ok(samples),
        _ => Err("No audio could be read from this file".to_owned()),
    }
}
