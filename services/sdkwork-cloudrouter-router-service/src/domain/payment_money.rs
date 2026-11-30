//! Exact conversion between the decimal-major money strings the Cloud Router
//! payment API publishes and the integer minor units the federated
//! `sdkwork-payment` tables persist.
//!
//! Money crosses this boundary exactly once per read and per write. No `f64`
//! and no SQL `NUMERIC` cast is involved, so `"9.99"` can never be rounded to
//! `10` and a currency whose minor unit is not one hundredth (JPY, KWD) keeps
//! its own scale.

use std::fmt;

/// ISO 4217 exponents that are not the default two decimal places.
///
/// Mirrors the `sdkwork-payment` money contract so Cloud Router cannot format
/// or validate a currency at a different scale than the module that owns the
/// payment money columns.
const CURRENCY_EXPONENTS: &[(&str, u32)] = &[
    // Zero-decimal
    ("BIF", 0),
    ("CLP", 0),
    ("DJF", 0),
    ("GNF", 0),
    ("ISK", 0),
    ("JPY", 0),
    ("KMF", 0),
    ("KRW", 0),
    ("PYG", 0),
    ("RWF", 0),
    ("UGX", 0),
    ("UYI", 0),
    ("VUV", 0),
    ("VND", 0),
    ("XAF", 0),
    ("XOF", 0),
    ("XPF", 0),
    // Three-decimal
    ("BHD", 3),
    ("IQD", 3),
    ("JOD", 3),
    ("KWD", 3),
    ("LYD", 3),
    ("OMR", 3),
    ("TND", 3),
];

const DEFAULT_CURRENCY_EXPONENT: u32 = 2;
/// Maximum exponent the payment schema stores. Keeps the scale bounded.
pub const MAX_CURRENCY_EXPONENT: u32 = 3;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PaymentMoneyError {
    /// The amount is empty, uses a sign/separator/exponent spelling, or is not
    /// a plain decimal string.
    InvalidDecimal,
    /// The amount carries more fractional digits than the currency's minor unit
    /// supports (for example `9.999` CNY or `100.5` JPY).
    FractionExceedsCurrencyScale {
        currency: String,
        supported: u32,
        actual: usize,
    },
    /// The magnitude does not fit in a signed 64-bit integer.
    Overflow,
    /// A charge/refund amount was zero or negative.
    NotPositive,
}

impl fmt::Display for PaymentMoneyError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidDecimal => write!(
                formatter,
                "payment amount must be a plain decimal string such as 9.99"
            ),
            Self::FractionExceedsCurrencyScale {
                currency,
                supported,
                actual,
            } => write!(
                formatter,
                "payment amount has {actual} fraction digits but currency {currency} supports at most {supported}"
            ),
            Self::Overflow => write!(formatter, "payment amount is out of range"),
            Self::NotPositive => write!(formatter, "payment amount must be greater than zero"),
        }
    }
}

impl std::error::Error for PaymentMoneyError {}

/// Returns the ISO 4217 exponent of a currency (2 for the common case).
#[must_use]
pub fn currency_minor_unit_digits(currency: &str) -> u32 {
    let upper = currency.trim().to_ascii_uppercase();
    CURRENCY_EXPONENTS
        .iter()
        .find(|(code, _)| *code == upper)
        .map(|(_, exponent)| *exponent)
        .unwrap_or(DEFAULT_CURRENCY_EXPONENT)
}

/// Converts a major-unit decimal string (`"9.99"`) to integer minor units
/// (`999`) using the currency's ISO 4217 exponent.
///
/// Signs are accepted so signed differences can be converted; the payment write
/// boundary uses [`positive_major_decimal_to_minor`] to reject non-positive
/// charges. Any spelling other than an optional `-`, digits, and at most the
/// currency's fractional digits is rejected instead of silently rescaled.
pub fn major_decimal_to_minor(amount: &str, currency: &str) -> Result<i64, PaymentMoneyError> {
    let value = amount.trim();
    if value.is_empty() {
        return Err(PaymentMoneyError::InvalidDecimal);
    }
    let (negative, unsigned) = match value.strip_prefix('-') {
        Some(rest) => (true, rest),
        None => (false, value),
    };
    if unsigned.is_empty() {
        return Err(PaymentMoneyError::InvalidDecimal);
    }
    let mut parts = unsigned.split('.');
    let whole = parts.next().unwrap_or_default();
    let fraction = parts.next().unwrap_or("");
    let has_fraction_separator = unsigned.contains('.');
    if parts.next().is_some()
        || (has_fraction_separator && fraction.is_empty())
        || whole.is_empty()
        || !whole.bytes().all(|byte| byte.is_ascii_digit())
        || !fraction.bytes().all(|byte| byte.is_ascii_digit())
    {
        return Err(PaymentMoneyError::InvalidDecimal);
    }

    let exponent = currency_minor_unit_digits(currency);
    if fraction.len() > exponent as usize {
        return Err(PaymentMoneyError::FractionExceedsCurrencyScale {
            currency: currency.trim().to_ascii_uppercase(),
            supported: exponent,
            actual: fraction.len(),
        });
    }

    let whole: i128 = whole.parse().map_err(|_| PaymentMoneyError::Overflow)?;
    let divisor = 10_i128.pow(exponent);
    let fraction: i128 = if exponent == 0 {
        0
    } else if fraction.is_empty() {
        0
    } else {
        // Exact left padding: "9.9" CNY is 9.90 -> 990 minor units.
        let padded = format!("{fraction:0<width$}", width = exponent as usize);
        padded
            .parse()
            .map_err(|_| PaymentMoneyError::InvalidDecimal)?
    };
    let magnitude = whole
        .checked_mul(divisor)
        .and_then(|value| value.checked_add(fraction))
        .ok_or(PaymentMoneyError::Overflow)?;
    let signed = if negative { -magnitude } else { magnitude };
    i64::try_from(signed).map_err(|_| PaymentMoneyError::Overflow)
}

/// Converts a non-zero, non-negative charge/refund amount to minor units.
pub fn positive_major_decimal_to_minor(
    amount: &str,
    currency: &str,
) -> Result<i64, PaymentMoneyError> {
    let minor = major_decimal_to_minor(amount, currency)?;
    if minor <= 0 {
        return Err(PaymentMoneyError::NotPositive);
    }
    Ok(minor)
}

/// Formats integer minor units back to the exact major-unit decimal string at
/// the currency's scale (`999` CNY -> `"9.99"`, `100` JPY -> `"100"`).
#[must_use]
pub fn minor_to_major_decimal(amount_minor: i64, currency: &str) -> String {
    let exponent = currency_minor_unit_digits(currency).min(MAX_CURRENCY_EXPONENT);
    let negative = amount_minor < 0;
    let absolute = amount_minor.unsigned_abs();
    let divisor = 10_u64.pow(exponent);
    let whole = absolute / divisor;
    let sign = if negative { "-" } else { "" };
    if exponent == 0 {
        return format!("{sign}{whole}");
    }
    format!(
        "{sign}{whole}.{:0width$}",
        absolute % divisor,
        width = exponent as usize
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_two_decimal_major_amounts_exactly() {
        assert_eq!(999, major_decimal_to_minor("9.99", "CNY").unwrap());
        assert_eq!(1230, major_decimal_to_minor("12.3", "CNY").unwrap());
        assert_eq!(100, major_decimal_to_minor("1", "USD").unwrap());
        assert_eq!(1, major_decimal_to_minor("0.01", "usd").unwrap());
        assert_eq!(0, major_decimal_to_minor("0", "CNY").unwrap());
        assert_eq!(0, major_decimal_to_minor("0.00", "CNY").unwrap());
    }

    #[test]
    fn rejects_more_fraction_digits_than_the_currency_supports() {
        assert_eq!(
            PaymentMoneyError::FractionExceedsCurrencyScale {
                currency: "CNY".to_owned(),
                supported: 2,
                actual: 3,
            },
            major_decimal_to_minor("9.999", "CNY").unwrap_err()
        );
        // Zero-decimal currencies reject any fraction at all.
        assert!(matches!(
            major_decimal_to_minor("100.5", "JPY"),
            Err(PaymentMoneyError::FractionExceedsCurrencyScale { .. })
        ));
        // Three-decimal currencies accept the third digit.
        assert_eq!(1234, major_decimal_to_minor("1.234", "KWD").unwrap());
    }

    #[test]
    fn rejects_malformed_or_overflowing_amounts() {
        for value in ["", " ", ".5", "1.", "1.2.3", "+1.00", "1,000.00", "1e3", "abc", "-"] {
            assert_eq!(
                PaymentMoneyError::InvalidDecimal,
                major_decimal_to_minor(value, "CNY").unwrap_err(),
                "{value} must be rejected"
            );
        }
        assert_eq!(
            PaymentMoneyError::Overflow,
            major_decimal_to_minor("92233720368547758.08", "CNY").unwrap_err()
        );
    }

    #[test]
    fn positive_boundary_rejects_zero_and_negative_charges() {
        assert_eq!(
            999,
            positive_major_decimal_to_minor("9.99", "CNY").unwrap()
        );
        for value in ["0", "0.00", "-0.01", "-9.99"] {
            assert_eq!(
                PaymentMoneyError::NotPositive,
                positive_major_decimal_to_minor(value, "CNY").unwrap_err(),
                "{value} must not be a valid charge"
            );
        }
        // Signed differences remain convertible.
        assert_eq!(-999, major_decimal_to_minor("-9.99", "CNY").unwrap());
    }

    #[test]
    fn formats_minor_units_back_at_the_currency_scale() {
        assert_eq!("9.99", minor_to_major_decimal(999, "CNY"));
        assert_eq!("12.34", minor_to_major_decimal(1234, "USD"));
        assert_eq!("100", minor_to_major_decimal(100, "JPY"));
        assert_eq!("1.234", minor_to_major_decimal(1234, "KWD"));
        assert_eq!("0.00", minor_to_major_decimal(0, "CNY"));
        assert_eq!("-9.99", minor_to_major_decimal(-999, "CNY"));
        assert_eq!("-0.05", minor_to_major_decimal(-5, "CNY"));
    }

    #[test]
    fn currency_exponents_match_the_payment_contract() {
        assert_eq!(2, currency_minor_unit_digits("CNY"));
        assert_eq!(2, currency_minor_unit_digits("usd"));
        assert_eq!(0, currency_minor_unit_digits("jpy"));
        assert_eq!(3, currency_minor_unit_digits("kwd"));
        assert_eq!(2, currency_minor_unit_digits("XYZ"));
        assert_eq!(2, currency_minor_unit_digits(""));
    }
}
