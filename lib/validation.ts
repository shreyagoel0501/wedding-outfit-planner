import { parseDateString } from "./dates";

const MAX_SHORT_TEXT = 100;
const MAX_NOTES = 1000;

export interface WeddingInputData {
  coupleNames: string;
  city: string;
  circle: string;
  startDate: Date;
  endDate: Date;
  notes?: string | null;
}

export type PartialWeddingInputData = Partial<WeddingInputData>;

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: Record<string, string> };

export interface ValidateWeddingOptions {
  // When true, only the fields present in the body are validated (PATCH).
  partial?: boolean;
  // Existing saved dates, used to check the date order in partial mode.
  current?: { startDate?: Date; endDate?: Date };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// coupleNames, city and circle: a required text field. In partial mode a
// field left out of the body is skipped, but one that IS sent must still be
// a non-empty string after trimming (null is rejected too).
function validateRequiredText(
  body: Record<string, unknown>,
  field: string,
  requiredMessage: string,
  label: string,
  errors: Record<string, string>,
  failWhenMissing: boolean,
): string | undefined {
  const raw = body[field];
  if (raw === undefined) {
    if (failWhenMissing) errors[field] = requiredMessage;
    return undefined;
  }
  if (raw === null) {
    errors[field] = requiredMessage;
    return undefined;
  }
  if (typeof raw !== "string") {
    errors[field] = `${label} must be text`;
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    errors[field] = requiredMessage;
    return undefined;
  }
  if (trimmed.length > MAX_SHORT_TEXT) {
    errors[field] = `${label} must be at most ${MAX_SHORT_TEXT} characters`;
    return undefined;
  }
  return trimmed;
}

// notes: optional and nullable; an empty string is stored as null.
function validateNotes(
  body: Record<string, unknown>,
  errors: Record<string, string>,
): string | null | undefined {
  const raw = body.notes;
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== "string") {
    errors.notes = "Notes must be text";
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_NOTES) {
    errors.notes = `Notes must be at most ${MAX_NOTES} characters`;
    return undefined;
  }
  return trimmed;
}

// startDate / endDate: a required date. In partial mode a field left out is
// skipped, but null or an invalid date is rejected.
function validateDateField(
  body: Record<string, unknown>,
  field: string,
  label: string,
  errors: Record<string, string>,
  failWhenMissing: boolean,
): Date | undefined {
  const raw = body[field];
  if (raw === undefined) {
    if (failWhenMissing) errors[field] = `${label} is required`;
    return undefined;
  }
  if (raw === null) {
    errors[field] = `${label} is required`;
    return undefined;
  }
  if (typeof raw !== "string") {
    errors[field] = `${label} must be a real date in YYYY-MM-DD format`;
    return undefined;
  }
  const parsed = parseDateString(raw);
  if (parsed === null) {
    errors[field] = `${label} must be a real date in YYYY-MM-DD format`;
    return undefined;
  }
  return parsed;
}

export function validateWeddingInput(
  body: unknown,
): ValidationResult<WeddingInputData>;
export function validateWeddingInput(
  body: unknown,
  options: { partial: true } & ValidateWeddingOptions,
): ValidationResult<PartialWeddingInputData>;
export function validateWeddingInput(
  body: unknown,
  options?: ValidateWeddingOptions,
): ValidationResult<WeddingInputData | PartialWeddingInputData> {
  if (!isPlainObject(body)) {
    return { ok: false, errors: { body: "Request body must be a JSON object" } };
  }
  const partial = options?.partial ?? false;
  const errors: Record<string, string> = {};
  const data: Record<string, unknown> = {};

  const failWhenMissing = !partial;
  const coupleNames = validateRequiredText(
    body, "coupleNames", "Couple names are required", "Couple names",
    errors, failWhenMissing,
  );
  if (coupleNames !== undefined) data.coupleNames = coupleNames;
  const city = validateRequiredText(
    body, "city", "City is required", "City",
    errors, failWhenMissing,
  );
  if (city !== undefined) data.city = city;
  const circle = validateRequiredText(
    body, "circle", "Circle is required", "Circle",
    errors, failWhenMissing,
  );
  if (circle !== undefined) data.circle = circle;

  const startDate = validateDateField(
    body, "startDate", "Start date", errors, failWhenMissing,
  );
  if (startDate) data.startDate = startDate;
  const endDate = validateDateField(
    body, "endDate", "End date", errors, failWhenMissing,
  );
  if (endDate) data.endDate = endDate;

  const notes = validateNotes(body, errors);
  if (notes !== undefined) data.notes = notes;

  const effectiveStart =
    (data.startDate as Date | undefined) ?? options?.current?.startDate;
  const effectiveEnd =
    (data.endDate as Date | undefined) ?? options?.current?.endDate;
  if (
    effectiveStart &&
    effectiveEnd &&
    effectiveEnd.getTime() < effectiveStart.getTime()
  ) {
    errors.endDate = "End date can't be before the start date";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: data as WeddingInputData | PartialWeddingInputData };
}
