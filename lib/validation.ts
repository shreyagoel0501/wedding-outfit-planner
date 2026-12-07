import { formatDate, parseDateString } from "./dates";

const MAX_SHORT_TEXT = 100;
const MAX_NOTES = 1000;
const MAX_DRESS_CODE = 200;
const MAX_COLOR = 50;
const MAX_COST = 100000;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const ITEM_CATEGORIES = [
  "OUTFIT",
  "JEWELRY",
  "SHOES",
  "BAG",
  "DUPATTA",
  "OTHER",
] as const;

export type ItemCategoryValue = (typeof ITEM_CATEGORIES)[number];

const CATEGORY_MESSAGE = `Category must be one of ${ITEM_CATEGORIES.join(", ")}`;

export interface WeddingInputData {
  coupleNames: string;
  city: string;
  circle: string;
  startDate: Date;
  endDate: Date;
  notes?: string | null;
}

export type PartialWeddingInputData = Partial<WeddingInputData>;

export interface EventInputData {
  name: string;
  date: Date;
  startTime?: string | null;
  dressCode?: string | null;
}

export type PartialEventInputData = Partial<EventInputData>;

export interface ItemInputData {
  name: string;
  category: ItemCategoryValue;
  color?: string | null;
  cost?: number | null;
  notes?: string | null;
}

export type PartialItemInputData = Partial<ItemInputData>;

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: Record<string, string> };

export interface ValidateWeddingOptions {
  // When true, only the fields present in the body are validated (PATCH).
  partial?: boolean;
  // Existing saved dates, used to check the date order in partial mode.
  current?: { startDate?: Date; endDate?: Date };
}

export interface ValidateEventOptions {
  // When true, only the fields present in the body are validated (PATCH).
  partial?: boolean;
  // The wedding's date range; an event date must fall inside it (inclusive).
  weddingRange?: { startDate: Date; endDate: Date };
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
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    errors[field] = `${label} is required`;
    return undefined;
  }
  const parsed = parseDateString(trimmed);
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

// startTime: optional "HH:MM" in 24-hour time; null or "" clears it (null).
function validateEventTime(
  body: Record<string, unknown>,
  errors: Record<string, string>,
): string | null | undefined {
  const raw = body.startTime;
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== "string") {
    errors.startTime = "Start time must be in HH:MM 24-hour format";
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (!TIME_PATTERN.test(trimmed)) {
    errors.startTime = "Start time must be in HH:MM 24-hour format";
    return undefined;
  }
  return trimmed;
}

// dressCode: optional and nullable; an empty string is stored as null.
function validateDressCode(
  body: Record<string, unknown>,
  errors: Record<string, string>,
): string | null | undefined {
  const raw = body.dressCode;
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== "string") {
    errors.dressCode = "Dress code must be text";
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_DRESS_CODE) {
    errors.dressCode = `Dress code must be at most ${MAX_DRESS_CODE} characters`;
    return undefined;
  }
  return trimmed;
}

export function validateEventInput(
  body: unknown,
  options?: { partial?: false } & ValidateEventOptions,
): ValidationResult<EventInputData>;
export function validateEventInput(
  body: unknown,
  options: { partial: true } & ValidateEventOptions,
): ValidationResult<PartialEventInputData>;
export function validateEventInput(
  body: unknown,
  options?: ValidateEventOptions,
): ValidationResult<EventInputData | PartialEventInputData> {
  if (!isPlainObject(body)) {
    return { ok: false, errors: { body: "Request body must be a JSON object" } };
  }
  const partial = options?.partial ?? false;
  const errors: Record<string, string> = {};
  const data: Record<string, unknown> = {};

  const failWhenMissing = !partial;
  const name = validateRequiredText(
    body, "name", "Name is required", "Name",
    errors, failWhenMissing,
  );
  if (name !== undefined) data.name = name;

  const date = validateDateField(body, "date", "Date", errors, failWhenMissing);
  if (date) data.date = date;

  const startTime = validateEventTime(body, errors);
  if (startTime !== undefined) data.startTime = startTime;

  const dressCode = validateDressCode(body, errors);
  if (dressCode !== undefined) data.dressCode = dressCode;

  const range = options?.weddingRange;
  const newDate = data.date as Date | undefined;
  if (range && newDate) {
    const start = formatDate(range.startDate);
    const end = formatDate(range.endDate);
    if (
      newDate.getTime() < range.startDate.getTime() ||
      newDate.getTime() > range.endDate.getTime()
    ) {
      errors.date = `Date must be between ${start} and ${end}`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: data as EventInputData | PartialEventInputData };
}

// Case-insensitive category lookup ("outfit" -> OUTFIT); null when unknown.
export function parseItemCategory(raw: string): ItemCategoryValue | null {
  const normalized = raw.trim().toUpperCase();
  return (ITEM_CATEGORIES as readonly string[]).includes(normalized)
    ? (normalized as ItemCategoryValue)
    : null;
}

// category: a required enum value, accepted in any letter case.
function validateItemCategory(
  body: Record<string, unknown>,
  errors: Record<string, string>,
  failWhenMissing: boolean,
): ItemCategoryValue | undefined {
  const raw = body.category;
  if (raw === undefined) {
    if (failWhenMissing) errors.category = "Category is required";
    return undefined;
  }
  if (raw === null) {
    errors.category = "Category is required";
    return undefined;
  }
  const category = typeof raw === "string" ? parseItemCategory(raw) : null;
  if (category === null) {
    errors.category = CATEGORY_MESSAGE;
    return undefined;
  }
  return category;
}

// color: optional and nullable; an empty string clears it (null).
function validateItemColor(
  body: Record<string, unknown>,
  errors: Record<string, string>,
): string | null | undefined {
  const raw = body.color;
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== "string") {
    errors.color = "Color must be text";
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_COLOR) {
    errors.color = `Color must be at most ${MAX_COLOR} characters`;
    return undefined;
  }
  return trimmed;
}

// cost: an optional number, 0 up to 100000, whole cents only. null clears it.
function validateItemCost(
  body: Record<string, unknown>,
  errors: Record<string, string>,
): number | null | undefined {
  const raw = body.cost;
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    errors.cost = "Cost must be a number";
    return undefined;
  }
  if (raw < 0) {
    errors.cost = "Cost can't be negative";
    return undefined;
  }
  if (raw > MAX_COST) {
    errors.cost = `Cost must be at most ${MAX_COST}`;
    return undefined;
  }
  // At most 2 decimal places; the epsilon tolerates float rounding (12.34*100).
  if (Math.abs(raw * 100 - Math.round(raw * 100)) > 1e-9) {
    errors.cost = "Cost can have at most 2 decimal places";
    return undefined;
  }
  return raw;
}

export interface EventItemInputData {
  itemId: string;
  confirm?: boolean;
}

// Look builder input: itemId is required text, confirm is an optional
// boolean that must be a real boolean when present (no truthy strings).
export function validateEventItemInput(
  body: unknown,
): ValidationResult<EventItemInputData> {
  if (!isPlainObject(body)) {
    return { ok: false, errors: { body: "Request body must be a JSON object" } };
  }
  const errors: Record<string, string> = {};
  const data: Partial<EventItemInputData> = {};

  const rawItemId = body.itemId;
  if (rawItemId === undefined || rawItemId === null) {
    errors.itemId = "Item is required";
  } else if (typeof rawItemId !== "string") {
    errors.itemId = "Item must be text";
  } else if (rawItemId.trim().length === 0) {
    errors.itemId = "Item is required";
  } else {
    data.itemId = rawItemId.trim();
  }

  const rawConfirm = body.confirm;
  if (rawConfirm !== undefined) {
    if (typeof rawConfirm !== "boolean") {
      errors.confirm = "Confirm must be true or false";
    } else if (rawConfirm) {
      data.confirm = true;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: data as EventItemInputData };
}

export function validateItemInput(
  body: unknown,
): ValidationResult<ItemInputData>;
export function validateItemInput(
  body: unknown,
  options: { partial: true },
): ValidationResult<PartialItemInputData>;
export function validateItemInput(
  body: unknown,
  options?: { partial?: boolean },
): ValidationResult<ItemInputData | PartialItemInputData> {
  if (!isPlainObject(body)) {
    return { ok: false, errors: { body: "Request body must be a JSON object" } };
  }
  const partial = options?.partial ?? false;
  const errors: Record<string, string> = {};
  const data: Record<string, unknown> = {};

  const failWhenMissing = !partial;
  const name = validateRequiredText(
    body, "name", "Name is required", "Name",
    errors, failWhenMissing,
  );
  if (name !== undefined) data.name = name;

  const category = validateItemCategory(body, errors, failWhenMissing);
  if (category !== undefined) data.category = category;

  const color = validateItemColor(body, errors);
  if (color !== undefined) data.color = color;

  const cost = validateItemCost(body, errors);
  if (cost !== undefined) data.cost = cost;

  const notes = validateNotes(body, errors);
  if (notes !== undefined) data.notes = notes;

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: data as ItemInputData | PartialItemInputData };
}
