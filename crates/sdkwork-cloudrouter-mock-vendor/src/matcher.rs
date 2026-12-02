/// One path segment of a template.
#[derive(Debug, Clone, PartialEq, Eq)]
enum Segment {
    /// A literal segment that must match byte-for-byte.
    Literal(String),
    /// A parameter segment, optionally embedded between literal text
    /// (`{model}:generateContent`).
    Param {
        name: String,
        prefix: String,
        suffix: String,
    },
}

impl Segment {
    fn parse(raw: &str) -> Self {
        let Some(open) = raw.find('{') else {
            return Self::Literal(raw.to_owned());
        };
        let Some(close) = raw[open..].find('}').map(|offset| open + offset) else {
            return Self::Literal(raw.to_owned());
        };
        let name = raw[open + 1..close].trim().to_owned();
        if name.is_empty() {
            return Self::Literal(raw.to_owned());
        }
        Self::Param {
            name,
            prefix: raw[..open].to_owned(),
            suffix: raw[close + 1..].to_owned(),
        }
    }

    fn match_segment(&self, candidate: &str, params: &mut Vec<(String, String)>) -> bool {
        match self {
            Self::Literal(literal) => literal == candidate,
            Self::Param {
                name,
                prefix,
                suffix,
            } => {
                if candidate.len() < prefix.len() + suffix.len() {
                    return false;
                }
                if !candidate.starts_with(prefix.as_str()) || !candidate.ends_with(suffix.as_str())
                {
                    return false;
                }
                let end = candidate.len() - suffix.len();
                let value = &candidate[prefix.len()..end];
                if value.is_empty() {
                    return false;
                }
                params.push((name.clone(), value.to_owned()));
                true
            }
        }
    }
}

/// A compiled contract path template.
#[derive(Debug, Clone)]
pub struct PathTemplate {
    template: String,
    segments: Vec<Segment>,
    segment_count: usize,
}

impl PathTemplate {
    /// Compiles a contract path such as `/v1/videos/{video_id}`.
    #[must_use]
    pub fn new(template: impl Into<String>) -> Self {
        let template = template.into();
        let segments: Vec<Segment> = template
            .split('/')
            .filter(|segment| !segment.is_empty())
            .map(Segment::parse)
            .collect();
        let segment_count = segments.len();
        Self {
            template,
            segments,
            segment_count,
        }
    }

    /// The original template text.
    #[must_use]
    pub fn template(&self) -> &str {
        &self.template
    }

    /// Number of path segments, used to bucket candidates before matching.
    #[must_use]
    pub fn segment_count(&self) -> usize {
        self.segment_count
    }

    /// Matches a concrete request path and returns the captured parameters.
    ///
    /// A trailing slash is ignored; an empty path segment never matches a
    /// parameter.
    #[must_use]
    pub fn matches(&self, path: &str) -> Option<Vec<(String, String)>> {
        let candidates: Vec<&str> = path
            .split('/')
            .filter(|segment| !segment.is_empty())
            .collect();
        if candidates.len() != self.segment_count {
            return None;
        }
        let mut params = Vec::new();
        for (segment, candidate) in self.segments.iter().zip(candidates) {
            if !segment.match_segment(candidate, &mut params) {
                return None;
            }
        }
        Some(params)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn literal_templates_ignore_a_trailing_slash() {
        let template = PathTemplate::new("/v1/models");
        assert_eq!(Some(Vec::new()), template.matches("/v1/models"));
        assert_eq!(Some(Vec::new()), template.matches("/v1/models/"));
        assert_eq!(None, template.matches("/v1/models/gpt"));
    }

    #[test]
    fn parameter_segments_capture_values() {
        let template = PathTemplate::new("/v1/videos/{video_id}");
        let params = template
            .matches("/v1/videos/vid_123")
            .expect("the template must match");
        assert_eq!(vec![("video_id".to_owned(), "vid_123".to_owned())], params);
        assert_eq!(None, template.matches("/v1/videos"));
        assert_eq!(None, template.matches("/v1/videos/"));
    }

    #[test]
    fn embedded_parameters_keep_their_affixes() {
        let template = PathTemplate::new("/google/v1beta/models/{model}:generateContent");
        let params = template
            .matches("/google/v1beta/models/gemini-2.0-flash:generateContent")
            .expect("the embedded template must match");
        assert_eq!(
            vec![("model".to_owned(), "gemini-2.0-flash".to_owned())],
            params
        );
        assert_eq!(
            None,
            template.matches("/google/v1beta/models/gemini-2.0-flash")
        );
    }
}
