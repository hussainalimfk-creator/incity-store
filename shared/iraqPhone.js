const ARABIC_INDIC_MAP = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

// Valid Iraqi mobile carrier 2-digit prefixes after +964:
// 77 Asiacell, 78/79 Zain Iraq, 75 Korek, 74 Itisaluna/Omnnea, 76 Mobitel, 73 SanaTel/Korek
const VALID_IRAQI_NSN_RE = /^7[3-9]\d{8}$/;

// Reject obvious fake subscriber tails (8 identical digits or sequential runs)
const REPEATED_TAIL_RE = /^(\d)\1{7}$/;
const SEQUENTIAL_TAILS = new Set([
  '01234567',
  '12345678',
  '23456789',
  '98765432',
  '87654321',
  '76543210',
]);

export function toAsciiDigits(input) {
  return String(input || '').replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/**
 * Validates and normalizes an Iraqi mobile phone number to canonical ITU-T E.164 (+9647XXXXXXXXX).
 *
 * Accepted user formats (spaces, hyphens, parentheses, and Arabic-Indic numerals allowed):
 * - +9647733396587
 * - 009647733396587
 * - 9647733396587
 * - 07733396587
 * - 7733396587
 */
export function validateIraqiMobile(rawInput) {
  const ascii = toAsciiDigits(rawInput).trim();
  if (!ascii) {
    return { valid: false, reason: 'empty' };
  }

  // Reject any unexpected characters (only digits, whitespace, hyphens, parentheses, dots, and optional leading +)
  if (!/^\+?[\d\s\-().]+$/.test(ascii)) {
    return { valid: false, reason: 'invalid_chars' };
  }

  const hasLeadingPlus = ascii.startsWith('+');
  const digits = ascii.replace(/[^\d]/g, '');

  let nsn = ''; // 10-digit National Significant Number (7XXXXXXXXX)

  if (hasLeadingPlus) {
    if (!digits.startsWith('964')) {
      return { valid: false, reason: 'wrong_country_code' };
    }
    nsn = digits.slice(3);
  } else if (digits.startsWith('00964')) {
    nsn = digits.slice(5);
  } else if (digits.startsWith('964')) {
    nsn = digits.slice(3);
  } else if (digits.startsWith('0')) {
    nsn = digits.slice(1);
  } else {
    nsn = digits;
  }

  if (nsn.length < 10) {
    return { valid: false, reason: 'too_short' };
  }
  if (nsn.length > 10) {
    return { valid: false, reason: 'too_long' };
  }
  if (!VALID_IRAQI_NSN_RE.test(nsn)) {
    return { valid: false, reason: 'invalid_prefix' };
  }

  const subscriberTail = nsn.slice(2);
  if (REPEATED_TAIL_RE.test(subscriberTail) || SEQUENTIAL_TAILS.has(subscriberTail)) {
    return { valid: false, reason: 'fake_pattern' };
  }

  const e164 = `+964${nsn}`;
  const digitsOnly = `964${nsn}`;
  const local = `0${nsn}`;
  const displayInternational = `+964 ${nsn.slice(0, 3)} ${nsn.slice(3, 6)} ${nsn.slice(6)}`;
  const displayLocal = `0${nsn.slice(0, 3)} ${nsn.slice(3, 6)} ${nsn.slice(6)}`;

  return {
    valid: true,
    e164,
    digitsOnly,
    local,
    displayInternational,
    displayLocal,
  };
}

export function getIraqiPhoneErrorMessage(reason, locale = 'ar') {
  if (locale === 'en') {
    switch (reason) {
      case 'empty':
        return 'Please enter your Iraqi mobile number.';
      case 'invalid_chars':
        return 'Phone number must contain digits only.';
      case 'wrong_country_code':
        return 'Please enter an Iraqi mobile number (+964 or 07...).';
      case 'too_short':
        return 'Phone number is incomplete — Iraqi mobile numbers are 11 digits starting with 07 (or +9647...).';
      case 'too_long':
        return 'Phone number has extra digits — Iraqi mobile numbers must be exactly 11 digits (07XXXXXXXXX) or +964 followed by 10 digits.';
      case 'invalid_prefix':
        return 'Invalid Iraqi mobile prefix — must start with 077, 078, 075, 079, or another valid 07x operator.';
      case 'fake_pattern':
        return 'Please enter a real active mobile number so the courier can reach you.';
      default:
        return 'Please enter a valid Iraqi mobile number (e.g. 0773 339 6587 or +9647733396587).';
    }
  }

  switch (reason) {
    case 'empty':
      return 'يرجى إدخال رقم الموبايل العراقي.';
    case 'invalid_chars':
      return 'رقم الهاتف يجب أن يحتوي على أرقام فقط دون حروف أو رموز غريبة.';
    case 'wrong_country_code':
      return 'يرجى إدخال رقم موبايل عراقي يبدأ بـ 07 أو +964.';
    case 'too_short':
      return 'رقم الهاتف ناقص — رقم الموبايل العراقي يجب أن يكون 11 رقماً يبدأ بـ 07 (أو +964 متبوعاً بـ 10 أرقام).';
    case 'too_long':
      return 'رقم الهاتف يحتوي أرقاماً زائدة — الرقم العراقي الصحيح 11 رقماً فقط (مثل 07733396587) أو +9647733396587.';
    case 'invalid_prefix':
      return 'مفتاح الشبكة غير صحيح — يجب أن يبدأ الرقم بشبكة عراقية صالحة مثل 077 أو 078 أو 075 أو 079.';
    case 'fake_pattern':
      return 'يرجى إدخال رقم موبايل حقيقي وفعّال ليتمكن المندوب من التواصل معك.';
    default:
      return 'يرجى إدخال رقم موبايل عراقي صحيح (مثال: 07733396587 أو +9647733396587).';
  }
}
