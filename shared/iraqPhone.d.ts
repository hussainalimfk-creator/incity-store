export type PhoneErrorReason =
  | 'empty'
  | 'invalid_chars'
  | 'wrong_country_code'
  | 'too_short'
  | 'too_long'
  | 'invalid_prefix'
  | 'fake_pattern';

export type IraqiPhoneValidationResult =
  | {
      valid: true;
      e164: string;
      digitsOnly: string;
      local: string;
      displayInternational: string;
      displayLocal: string;
    }
  | {
      valid: false;
      reason: PhoneErrorReason;
    };

export function toAsciiDigits(input: string): string;
export function validateIraqiMobile(rawInput: string): IraqiPhoneValidationResult;
export function getIraqiPhoneErrorMessage(reason: PhoneErrorReason | string, locale?: 'ar' | 'en'): string;
