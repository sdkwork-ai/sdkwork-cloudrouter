/**
 * Save-time validation for the platform CORS editor.
 *
 * The panel no longer disables Save for a failed load or an invalid form: the
 * operator can always click it, and this function decides which precise
 * message to show. Keeping the rules here makes them unit-testable without a
 * DOM harness and keeps the button state down to the in-flight flags.
 */

/** Errors the panel can surface, mapped to `admin.corsPolicy.errors.<key>`. */
export type CorsFormErrorKey =
  | 'invalidOrigins'
  | 'originsRequired'
  | 'productionAllowAll'
  | 'invalidMethods'
  | 'invalidHeaders'
  | 'invalidMaxAge';

export type CorsFormValidationInput = {
  allowAllOrigins: boolean;
  productionLike: boolean;
  origins: readonly string[];
  invalidEntries: number;
  invalidMethods: number;
  invalidHeaders: number;
  /** `undefined` means "leave the edge default"; `NaN` means the input is invalid. */
  maxAgeSeconds: number | undefined;
};

/** Returns the first validation failure, or `null` when the form may be saved. */
export function validateCorsForm(input: CorsFormValidationInput): CorsFormErrorKey | null {
  if (input.invalidEntries > 0) {
    return 'invalidOrigins';
  }
  if (!input.allowAllOrigins && input.origins.length === 0) {
    return 'originsRequired';
  }
  if (input.allowAllOrigins && input.productionLike) {
    return 'productionAllowAll';
  }
  if (input.invalidMethods > 0) {
    return 'invalidMethods';
  }
  if (input.invalidHeaders > 0) {
    return 'invalidHeaders';
  }
  if (input.maxAgeSeconds !== undefined && Number.isNaN(input.maxAgeSeconds)) {
    return 'invalidMaxAge';
  }
  return null;
}
